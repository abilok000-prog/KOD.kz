import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { MAX_QTY, PRODUCTS, printSize, type ColorId, type ProductId, type Side } from "../catalog";
import { findProtected } from "../brand-guard";
import { normalizePhone, type OrderInfo } from "../whatsapp";
import { ApiError, db, tx } from "./db";

export const MOCKUP_PX = 1200;
const fileRef = z.object({ id: z.uuid(), kind: z.enum(["mockup", "print"]), side: z.enum(["front", "back"]) });
export const orderSchema = z.object({
  requestId: z.uuid(),
  lang: z.enum(["kk", "ru"]),
  name: z.string().trim().min(2).max(80),
  phone: z.string().max(30),
  comment: z.string().trim().max(500).default(""),
  rights: z.literal(true),
  items: z.array(z.object({
    product: z.enum(["tee", "hoodie", "tote"]), color: z.string().max(20), size: z.string().max(20),
    qty: z.int().min(1).max(MAX_QTY), texts: z.array(z.string().max(500)).max(60), files: z.array(fileRef).max(4),
  })).min(1).max(20),
});

export async function createOrder(o: z.infer<typeof orderSchema>) {
  const phone = normalizePhone(o.phone);
  if (!phone) throw new ApiError(422, "phone");
  for (const it of o.items) {
    const p = PRODUCTS[it.product];
    if (!(p.colors as string[]).includes(it.color) || !p.sizes.includes(it.size)) throw new ApiError(400, "bad_request");
    const bad = it.texts.map(findProtected).find(Boolean);
    if (bad) throw new ApiError(422, "protected", { word: bad });
  }
  return tx(async (c) => {
    const { rows: prices } = await c.query<{ id: ProductId; price: number | null }>("select id, price from products for share");
    const price = new Map(prices.map((r) => [r.id, r.price]));
    let total = 0, unpriced = false;
    for (const it of o.items) { const p = price.get(it.product) ?? null; if (p === null) unpriced = true; else total += p * it.qty; }
    const key = randomBytes(18).toString("base64url");
    // the same requestId (double tap, retry after a lost connection) returns the first order
    const ins = await c.query("insert into orders (request_id, access_key, customer_name, phone, comment, lang, total, has_unpriced) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (request_id) do nothing returning id", [o.requestId, key, o.name, phone, o.comment, o.lang, total, unpriced]);
    if (!ins.rowCount) { const { rows } = await c.query("select id, access_key from orders where request_id=$1", [o.requestId]); return { id: Number(rows[0].id), key: rows[0].access_key as string }; }
    const id = Number(ins.rows[0].id);
    for (const [i, it] of o.items.entries()) {
      const { rows } = await c.query("insert into order_items (order_id, position, product, color, size, qty, unit_price, texts) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id", [id, i, it.product, it.color, it.size, it.qty, price.get(it.product) ?? null, it.texts.filter((t) => t.trim())]);
      for (const f of it.files) {
        const want = f.kind === "print" ? printSize(it.product, f.side) : { width: MOCKUP_PX, height: MOCKUP_PX };
        const u = await c.query("update order_files set item_id=$1 where id=$2 and item_id is null and kind=$3 and side=$4 and width=$5 and height=$6", [rows[0].id, f.id, f.kind, f.side, want.width, want.height]);
        if (!u.rowCount) throw new ApiError(409, "files_expired");
      }
    }
    return { id, key };
  });
}

export type StoredFile = { id: string; kind: "mockup" | "print"; side: Side; width: number; height: number; bytes: number };
export type StoredOrder = Omit<OrderInfo, "url" | "lines"> & { key: string; status: string; createdAt: Date; lines: (OrderInfo["lines"][number] & { files: StoredFile[] })[] };
export async function loadOrders(where: { id: number } | { recent: number }): Promise<StoredOrder[]> {
  const one = "id" in where;
  const { rows } = await db().query(`select * from orders ${one ? "where id=$1" : "order by id desc limit $1"}`, [one ? where.id : where.recent]);
  if (!rows.length) return [];
  const { rows: items } = await db().query(
    `select i.*, coalesce((select json_agg(json_build_object('id',f.id,'kind',f.kind,'side',f.side,'width',f.width,'height',f.height,'bytes',octet_length(f.bytes)) order by f.kind, f.side desc) from order_files f where f.item_id=i.id),'[]') as files
     from order_items i where i.order_id = any($1) order by i.position`, [rows.map((r) => r.id)]);
  return rows.map((r) => ({
    id: Number(r.id), key: r.access_key, status: r.status, createdAt: r.created_at, lang: r.lang, name: r.customer_name, phone: r.phone, comment: r.comment, total: r.total, hasUnpriced: r.has_unpriced,
    lines: items.filter((i) => i.order_id === r.id).map((i) => ({
      product: i.product as ProductId, color: i.color as ColorId, size: i.size, qty: i.qty, unitPrice: i.unit_price, texts: i.texts, files: i.files,
      sides: (["front", "back"] as Side[]).filter((s) => i.files.some((f: StoredFile) => f.kind === "print" && f.side === s)),
    })),
  }));
}

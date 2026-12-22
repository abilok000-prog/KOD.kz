import { ApiError, db, handle } from "@/lib/server/db";
import { isAdmin, safeEqual } from "@/lib/server/session";

export const GET = handle(async (req: Request, ctx: RouteContext<"/api/files/[id]">) => {
  const { id } = await ctx.params, q = new URL(req.url).searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new ApiError(404, "not_found");
  const { rows } = await db().query(
    `select f.kind, f.side, f.bytes, i.product, i.position, o.id as order_id, o.access_key
     from order_files f join order_items i on i.id=f.item_id join orders o on o.id=i.order_id where f.id=$1`, [id]);
  const f = rows[0];
  if (!f || !(safeEqual(q.get("k") ?? "", f.access_key) || (await isAdmin()))) throw new ApiError(404, "not_found");
  const name = `KOD-${f.order_id}-${f.position + 1}-${f.product}-${f.side}-${f.kind}.png`;
  return new Response(new Uint8Array(f.bytes), { headers: { "Content-Type": "image/png", "Content-Disposition": `${q.has("download") ? "attachment" : "inline"}; filename="${name}"`, "Cache-Control": "private, max-age=3600", "X-Robots-Tag": "noindex" } });
});

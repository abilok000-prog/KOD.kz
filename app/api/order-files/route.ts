import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { ApiError, db, handle } from "@/lib/server/db";
import { ipHash, limit } from "@/lib/server/limit";
import { readLimited, sniff } from "@/lib/server/body";

export const POST = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams, kind = q.get("kind"), side = q.get("side");
  if (!(kind === "mockup" || kind === "print") || !(side === "front" || side === "back")) throw new ApiError(400, "bad_request");
  await limit("order-files", ipHash(req.headers), 120, 3600);
  const bytes = await readLimited(req, 45 * 1024 * 1024);
  if (sniff(bytes) !== "png") throw new ApiError(415, "file_type");
  let m;
  try { m = await sharp(bytes, { limitInputPixels: 20_000_000, failOn: "error" }).metadata(); } catch { throw new ApiError(422, "file_broken"); }
  if (kind === "print" && !m.hasAlpha) throw new ApiError(422, "file_broken");
  const id = randomUUID();
  await db().query("delete from order_files where item_id is null and created_at < now() - interval '24 hours'");
  await db().query("insert into order_files (id, kind, side, width, height, bytes) values ($1,$2,$3,$4,$5,$6)", [id, kind, side, m.width, m.height, bytes]);
  return Response.json({ id });
});

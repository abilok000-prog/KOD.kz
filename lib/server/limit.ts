import "server-only";
import { createHash } from "node:crypto";
import { ApiError, db, hasDb } from "./db";

/** Configure CLIENT_IP_HEADER to the header your host overwrites; otherwise the last proxy hop is used, which a client cannot forge. */
export function clientIp(h: Headers) {
  const name = process.env.CLIENT_IP_HEADER;
  const own = name && h.get(name)?.split(",")[0].trim();
  return own || h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}
export const ipHash = (h: Headers) => createHash("sha256").update(`${process.env.SESSION_SECRET ?? "kod"}:${clientIp(h)}`).digest("hex").slice(0, 32);

const mem = new Map<string, { count: number; until: number }>();
/** Fixed-window counter: PostgreSQL when available (shared by every instance), process memory otherwise. */
export async function limit(name: string, who: string, max: number, windowSec: number, cost = 1) {
  const key = `${name}:${who}`;
  let count: number, retryAfter: number;
  if (hasDb()) {
    const { rows } = await db().query(
      `insert into rate_limits (key, count, expires_at) values ($1, $2::int, now() + make_interval(secs => $3))
       on conflict (key) do update set
         count = case when rate_limits.expires_at < now() then $2::int else rate_limits.count + $2::int end,
         expires_at = case when rate_limits.expires_at < now() then now() + make_interval(secs => $3) else rate_limits.expires_at end
       returning count, ceil(extract(epoch from expires_at - now()))::int as left`, [key, cost, windowSec]);
    count = rows[0].count; retryAfter = rows[0].left;
    if (Math.random() < 0.01) db().query("delete from rate_limits where expires_at < now()").catch(() => {});
  } else {
    const now = Date.now(); let e = mem.get(key);
    if (!e || e.until < now) { if (mem.size > 5000) for (const [k, v] of mem) if (v.until < now) mem.delete(k); e = { count: 0, until: now + windowSec * 1000 }; mem.set(key, e); }
    e.count += cost; count = e.count; retryAfter = Math.ceil((e.until - now) / 1000);
  }
  if (count > max) throw new ApiError(429, "rate_limit", { retryAfter });
}

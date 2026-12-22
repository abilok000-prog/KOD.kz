import "server-only";
import { Pool, type PoolClient } from "pg";

const g = globalThis as unknown as { kodPool?: Pool };
export const hasDb = () => Boolean(process.env.DATABASE_URL);
export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new ApiError(503, "db_missing");
  if (!g.kodPool) {
    g.kodPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8, connectionTimeoutMillis: 8000 });
    g.kodPool.on("error", (e) => console.error("[db] idle client error", e.message));
  }
  return g.kodPool;
}
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await db().connect();
  try { await c.query("begin"); const r = await fn(c); await c.query("commit"); return r; }
  catch (e) { await c.query("rollback").catch(() => {}); throw e; }
  finally { c.release(); }
}

/** `code` is a stable key the interface translates; details stay in the server log. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, public extra: Record<string, unknown> = {}) { super(code); }
}
export function handle<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A): Promise<Response> => {
    try { return await fn(...a); }
    catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.code, ...e.extra }, { status: e.status, headers: e.status === 429 && e.extra.retryAfter ? { "Retry-After": String(e.extra.retryAfter) } : {} });
      console.error("[api]", e);
      return Response.json({ error: "server" }, { status: 500 });
    }
  };
}

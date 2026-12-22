import { db, hasDb } from "@/lib/server/db";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!hasDb()) return Response.json({ ok: true, db: "missing" });
  try { await db().query("select 1"); return Response.json({ ok: true, db: "ok" }); }
  catch { return Response.json({ ok: false, db: "down" }, { status: 503 }); }
}

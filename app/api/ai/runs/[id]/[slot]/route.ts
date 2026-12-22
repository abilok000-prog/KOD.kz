import { buildImagePrompt } from "@/lib/ai-prompt";
import { ApiError, db, handle } from "@/lib/server/db";
import { ipHash, limit } from "@/lib/server/limit";
import { aiReady, generateImage } from "@/lib/server/openai";
import { parseBrief } from "@/lib/designs";
import { COLORS, isDark } from "@/lib/catalog";

export const maxDuration = 300;
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/ai/runs/[id]/[slot]">) => {
  const { id, slot: raw } = await ctx.params, slot = Number(raw);
  if (!aiReady()) throw new ApiError(503, "ai_off");
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^\d{1,2}$/.test(raw) || slot > 29) throw new ApiError(404, "not_found");
  const run = (await db().query("select prompt from ai_runs where id=$1 and ip_hash=$2 and created_at > now() - interval '2 hours'", [id, ipHash(req.headers)])).rows[0];
  if (!run) throw new ApiError(404, "ai_expired");
  // one paid picture per slot; a failed or stuck slot may be tried three times in total
  const claim = await db().query(
    `insert into ai_slots (run_id, slot) values ($1,$2) on conflict (run_id, slot) do update set attempts=ai_slots.attempts+1, status='running', updated_at=now()
     where ai_slots.attempts < 3 and (ai_slots.status='failed' or (ai_slots.status='running' and ai_slots.updated_at < now() - interval '10 minutes')) returning slot`, [id, slot]);
  if (!claim.rowCount) throw new ApiError(409, "ai_slot_used");
  const done = (s: string) => db().query("update ai_slots set status=$3, updated_at=now() where run_id=$1 and slot=$2", [id, slot, s]);
  try {
    await limit("ai-day", "all", Number(process.env.AI_DAILY_IMAGE_LIMIT) || 300, 86400).catch((e) => { throw e instanceof ApiError && e.status === 429 ? new ApiError(429, "ai_daily") : e; });
    const brief = parseBrief(run.prompt), dark = isDark(COLORS[brief.garment].hex);
    const img = await generateImage(buildImagePrompt(run.prompt, slot, `It will be printed on ${dark ? "dark" : "light"} fabric, so use ${dark ? "light and vivid" : "dark and vivid"} inks that stand out.`));
    await done("done");
    return new Response(new Uint8Array(img), { headers: { "Content-Type": "image/webp", "Cache-Control": "no-store" } });
  } catch (e) { await done("failed").catch(() => {}); throw e; }
});

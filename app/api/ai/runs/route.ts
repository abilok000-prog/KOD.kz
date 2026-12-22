import { randomUUID } from "node:crypto";
import { z } from "zod";
import { findProtected } from "@/lib/brand-guard";
import { ApiError, db, handle } from "@/lib/server/db";
import { ipHash, limit } from "@/lib/server/limit";
import { readJson } from "@/lib/server/body";
import { aiReady } from "@/lib/server/openai";

const schema = z.object({ prompt: z.string().trim().min(3).max(400) });
/** Opens a run of 30 pictures. Each picture is then requested separately so the page can show them as they arrive. */
export const POST = handle(async (req: Request) => {
  if (!aiReady()) throw new ApiError(503, "ai_off");
  const { prompt } = await readJson(req, schema, 10_000);
  const bad = findProtected(prompt);
  if (bad) throw new ApiError(422, "protected", { word: bad });
  const ip = ipHash(req.headers);
  await limit("ai-run", ip, Number(process.env.AI_RUNS_PER_HOUR) || 3, 3600);
  const id = randomUUID();
  await db().query("insert into ai_runs (id, prompt, ip_hash) values ($1,$2,$3)", [id, prompt, ip]);
  return Response.json({ id });
});

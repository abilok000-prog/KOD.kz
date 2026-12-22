import { handle } from "@/lib/server/db";
import { ipHash, limit } from "@/lib/server/limit";
import { readLimited, sanitizePhoto } from "@/lib/server/body";

/** Checks a customer photo and returns the cleaned copy. Nothing is stored here. */
export const POST = handle(async (req: Request) => {
  await limit("upload", ipHash(req.headers), 40, 3600);
  const out = await sanitizePhoto(await readLimited(req, 15 * 1024 * 1024));
  return new Response(new Uint8Array(out.data), { headers: { "Content-Type": out.type, "Cache-Control": "no-store" } });
});

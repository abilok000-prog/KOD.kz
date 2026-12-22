import "server-only";
import sharp from "sharp";
import type { z } from "zod";
import { ApiError } from "./db";

/** Reads the body but stops as soon as it grows past `max`, whatever Content-Length claims. */
export async function readLimited(req: Request, max: number): Promise<Buffer> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new ApiError(413, "file_too_big");
  if (!req.body) throw new ApiError(400, "bad_request");
  const parts: Uint8Array[] = []; let n = 0;
  for await (const c of req.body as unknown as AsyncIterable<Uint8Array>) { n += c.length; if (n > max) throw new ApiError(413, "file_too_big"); parts.push(c); }
  return Buffer.concat(parts);
}
export async function readJson<S extends z.ZodType>(req: Request, schema: S, max = 200_000): Promise<z.infer<S>> {
  let raw: unknown;
  try { raw = JSON.parse((await readLimited(req, max)).toString("utf8")); } catch (e) { if (e instanceof ApiError) throw e; throw new ApiError(400, "bad_request"); }
  const r = schema.safeParse(raw);
  if (!r.success) throw new ApiError(400, "bad_request", { field: r.error.issues[0]?.path.join(".") });
  return r.data;
}

const MAGIC: [string, (b: Buffer) => boolean][] = [
  ["jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["png", (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ["webp", (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP"],
];
export const sniff = (b: Buffer) => MAGIC.find((m) => m[1](b))?.[0] ?? null;

/** Decodes the customer's photo and writes a brand-new file: metadata (GPS), trailing payloads and odd encodings do not survive. */
export async function sanitizePhoto(input: Buffer) {
  if (!sniff(input)) throw new ApiError(415, "file_type");
  try {
    const img = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" });
    const meta = await img.metadata();
    if (Math.min(meta.width, meta.height) < 50) throw new ApiError(422, "file_small");
    const out = img.rotate().resize({ width: 4000, height: 4000, fit: "inside", withoutEnlargement: true }).toColourspace("srgb");
    return meta.hasAlpha
      ? { type: "image/png", data: await out.png({ compressionLevel: 8 }).toBuffer() }
      : { type: "image/jpeg", data: await out.jpeg({ quality: 93, chromaSubsampling: "4:4:4" }).toBuffer() };
  } catch (e) { if (e instanceof ApiError) throw e; throw new ApiError(422, "file_broken"); }
}

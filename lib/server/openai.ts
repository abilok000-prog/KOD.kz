import "server-only";
import sharp from "sharp";
import { ApiError } from "./db";

export const aiReady = () => Boolean(process.env.OPENAI_API_KEY && process.env.DATABASE_URL);

export async function generateImage(prompt: string): Promise<Buffer> {
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${base}/images/generations`, {
        method: "POST", signal: AbortSignal.timeout(170_000), cache: "no-store",
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare", prompt, n: 1, size: "1024x1536", quality: process.env.OPENAI_IMAGE_QUALITY || "low", background: "transparent", output_format: "png" }),
      });
    } catch (e) { console.error("[ai] network:", (e as Error).message); throw new ApiError(504, "ai_timeout"); }
    if (res.ok) {
      const b64 = (await res.json())?.data?.[0]?.b64_json;
      if (typeof b64 !== "string") throw new ApiError(502, "ai_failed");
      return sharp(Buffer.from(b64, "base64"), { limitInputPixels: 30_000_000 }).webp({ quality: 92, alphaQuality: 100 }).toBuffer();
    }
    const err = (await res.json().catch(() => null))?.error ?? {};
    console.error(`[ai] ${res.status} ${err.code ?? ""} ${err.message ?? ""}`);
    if ((res.status === 429 && err.code !== "insufficient_quota" || res.status >= 500) && attempt < 2) {
      const wait = Math.min(30, Number(res.headers.get("retry-after")) || 6 * (attempt + 1));
      await new Promise((r) => setTimeout(r, wait * 1000)); continue;
    }
    if (/moderation|safety|content_policy/.test(`${err.code} ${err.type}`)) throw new ApiError(422, "ai_blocked");
    if (res.status === 401 || res.status === 403 || res.status === 404 || err.code === "insufficient_quota") throw new ApiError(502, "ai_account");
    throw new ApiError(502, "ai_failed");
  }
}

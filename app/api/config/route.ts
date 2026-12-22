import { getPrices } from "@/lib/server/products";
import { hasDb } from "@/lib/server/db";
import { aiReady } from "@/lib/server/openai";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json({ prices: await getPrices(), ai: aiReady(), orders: hasDb() }, { headers: { "Cache-Control": "no-store" } });
}

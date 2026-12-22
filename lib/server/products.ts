import "server-only";
import { PRODUCTS, PRODUCT_IDS, type ProductId } from "../catalog";
import { db, hasDb } from "./db";

export type Prices = Record<ProductId, number | null>;
export const defaultPrices = () => Object.fromEntries(PRODUCT_IDS.map((p) => [p, PRODUCTS[p].defaultPrice])) as Prices;
/** For display. Orders read prices inside their own transaction instead. */
export async function getPrices(): Promise<Prices> {
  if (!hasDb()) return defaultPrices();
  try {
    const { rows } = await db().query("select id, price from products");
    return { ...defaultPrices(), ...Object.fromEntries(rows.map((r) => [r.id, r.price])) };
  } catch (e) { console.error("[products] falling back to default prices:", (e as Error).message); return defaultPrices(); }
}

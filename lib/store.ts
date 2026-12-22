"use client";
import { get, set, update, del } from "idb-keyval";
import { useSyncExternalStore } from "react";
import { PRODUCTS, isProduct, type ColorId, type ProductId, type Side } from "./catalog";
import type { Sides } from "./fabric-kit";
import type { Spec } from "./designs";

/** Drafts and the cart live in IndexedDB: photos are too large for localStorage. */
export type Choice = { product: ProductId; color: ColorId; size: string; qty: number };
export type Draft = Choice & { sides: Sides; editing?: string };
export type CartItem = Choice & { id: string; sides: Sides; mockups: Record<Side, Blob> };
export type Incoming = { choice?: Partial<Choice>; replace?: boolean } & ({ type: "spec"; spec: Spec } | { type: "image"; blob: Blob } | { type: "none" });
export type AiRun = { prompt: string; id: string; images: (Blob | null)[] };

export const emptySides = (): Sides => ({ front: null, back: null });
export function normalizeChoice(c: Partial<Choice>): Choice {
  const product = isProduct(c.product) ? c.product : "tee", p = PRODUCTS[product];
  return {
    product, color: c.color && p.colors.includes(c.color) ? c.color : p.colors[0],
    size: c.size && p.sizes.includes(c.size) ? c.size : p.sizes[Math.min(2, p.sizes.length - 1)],
    qty: Math.min(100, Math.max(1, Math.floor(c.qty ?? 1) || 1)),
  };
}

export const loadDraft = () => get<Draft>("draft");
export const saveDraft = (d: Draft) => set("draft", d);
export const sendToStudio = (i: Incoming) => set("incoming", i);
export async function takeIncoming() { const i = await get<Incoming>("incoming"); if (i) await del("incoming"); return i; }
export const loadRun = () => get<AiRun>("ai-run");
export const saveRun = (r: AiRun) => set("ai-run", r);

export const loadCart = async () => (await get<CartItem[]>("cart")) ?? [];
async function change(fn: (c: CartItem[]) => CartItem[]) {
  let n = 0;
  await update<CartItem[]>("cart", (c) => { const r = fn(c ?? []); n = r.length; return r; });
  localStorage.setItem("kod-cart-count", String(n));
  window.dispatchEvent(new Event("kod-cart"));
}
export const putCartItem = (i: CartItem) => change((c) => (c.some((x) => x.id === i.id) ? c.map((x) => (x.id === i.id ? i : x)) : [...c, i]));
export const removeCartItem = (id: string) => change((c) => c.filter((x) => x.id !== id));
export const setCartQty = (id: string, qty: number) => change((c) => c.map((x) => (x.id === id ? { ...x, qty } : x)));
export const clearCart = () => change(() => []);
export const useCartCount = () => useSyncExternalStore(
  (cb) => { window.addEventListener("kod-cart", cb); window.addEventListener("storage", cb); return () => { window.removeEventListener("kod-cart", cb); window.removeEventListener("storage", cb); }; },
  () => Number(localStorage.getItem("kod-cart-count")) || 0, () => 0);

export type Config = { prices: Record<ProductId, number | null>; ai: boolean; orders: boolean };
export class RequestError extends Error { constructor(public code: string, public data: Record<string, unknown> = {}) { super(code); } }
export async function api(url: string, init?: RequestInit): Promise<Response> {
  let r: Response;
  try { r = await fetch(url, init); } catch { throw new RequestError("network"); }
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new RequestError(typeof d.error === "string" ? d.error : "server", d); }
  return r;
}

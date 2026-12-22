"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { PRODUCT_IDS } from "@/lib/catalog";
import { ApiError, db } from "@/lib/server/db";
import { clientIp, limit } from "@/lib/server/limit";
import { checkPassword, closeSession, isAdmin, openSession } from "@/lib/server/session";
import { STATUSES } from "./statuses";

export async function login(f: FormData) {
  try { await limit("login", clientIp(await headers()), 8, 900); } catch (e) { if (e instanceof ApiError && e.status === 429) redirect("/admin?e=limit"); throw e; }
  if (!checkPassword(String(f.get("password") ?? ""))) redirect("/admin?e=wrong");
  await openSession(); redirect("/admin");
}
export async function logout() { await closeSession(); redirect("/admin"); }
async function guard() { if (!(await isAdmin())) redirect("/admin"); }
export async function savePrices(f: FormData) {
  await guard();
  for (const id of PRODUCT_IDS) {
    const raw = String(f.get(id) ?? "").replace(/\s/g, "");
    if (!/^\d{0,7}$/.test(raw)) redirect("/admin?e=price");
    await db().query("update products set price=$2, updated_at=now() where id=$1", [id, raw === "" ? null : Number(raw)]);
  }
  revalidatePath("/", "layout"); redirect("/admin?ok=price");
}
export async function setStatus(f: FormData) {
  await guard();
  const id = Number(f.get("id")), s = String(f.get("status"));
  if (Number.isInteger(id) && s in STATUSES) await db().query("update orders set status=$2 where id=$1", [id, s]);
  revalidatePath("/admin");
}

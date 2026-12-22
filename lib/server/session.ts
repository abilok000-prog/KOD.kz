import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "kod_admin", TTL = 12 * 3600;
export const adminReady = () => (process.env.ADMIN_PASSWORD?.length ?? 0) >= 12 && (process.env.SESSION_SECRET?.length ?? 0) >= 32;
const eq = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
export const safeEqual = eq;
const sign = (v: string) => createHmac("sha256", `${process.env.SESSION_SECRET}:${process.env.ADMIN_PASSWORD}`).update(v).digest("base64url");

export const checkPassword = (p: string) => adminReady() && eq(p, process.env.ADMIN_PASSWORD!);
export async function openSession() {
  const exp = String(Math.floor(Date.now() / 1000) + TTL);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: "strict", secure: process.env.SITE_URL?.startsWith("https") ?? false, path: "/", maxAge: TTL });
}
export const closeSession = async () => (await cookies()).delete(COOKIE);
export async function isAdmin() {
  if (!adminReady()) return false;
  const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  return Boolean(exp && sig && eq(sig, sign(exp)) && Number(exp) > Date.now() / 1000);
}

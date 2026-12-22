"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { COLORS, PRODUCTS, SIDES, formatPrice, type Side } from "@/lib/catalog";
import { DICT, errorText, fmt, type Lang } from "@/lib/i18n";
import { api, clearCart, loadCart, removeCartItem, saveDraft, setCartQty, type CartItem, type Config } from "@/lib/store";
import { normalizePhone } from "@/lib/whatsapp";
import { QtyInput } from "./ChoiceFields";
import { Icon } from "./Icon";

function Thumb({ item, alt }: { item: CartItem; alt: string }) {
  const [u, set] = useState<string[]>([]);
  useEffect(() => { const x = SIDES.filter((s, i) => i === 0 || item.sides[s]).map((s) => URL.createObjectURL(item.mockups[s])); set(x); return () => x.forEach((v) => URL.revokeObjectURL(v)); }, [item]);
  // eslint-disable-next-line @next/next/no-img-element
  return <div className="flex flex-none gap-1.5 max-sm:w-full">{u.map((x) => <img key={x} src={x} alt={alt} className="aspect-square min-w-0 rounded-2xl bg-mist max-sm:w-1/2 sm:size-36" />)}</div>;
}
export function CartView({ lang }: { lang: Lang }) {
  const t = DICT[lang], c = t.c, router = useRouter();
  const [items, setItems] = useState<CartItem[] | null>(null), [conf, setConf] = useState<Config | null>(null), [err, setErr] = useState<{ field?: string; text: string } | null>(null), [step, setStep] = useState<{ n: number; m: number } | null>(null);
  const request = useRef(""), sent = useRef(new Map<string, string>());
  const reload = () => loadCart().then(setItems).catch(() => setItems([]));
  useEffect(() => { void reload(); api("/api/config").then((r) => r.json()).then(setConf).catch(() => {}); }, []);
  const edited = () => { request.current = ""; };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!items?.length || step) return;
    const f = new FormData(e.currentTarget), name = String(f.get("name")).trim(), phone = String(f.get("phone"));
    const fail = (field: string, text: string) => { setErr({ field, text }); document.getElementById(`f-${field}`)?.focus(); };
    if (name.length < 2) return fail("name", t.e.name);
    if (!normalizePhone(phone)) return fail("phone", t.e.phone);
    if (!f.get("rights")) return fail("rights", t.e.need_rights);
    setErr(null);
    const jobs = items.flatMap((it) => { const has = SIDES.filter((s) => it.sides[s]); return [...has.map((side) => ({ it, side, kind: "print" as const })), ...(has.length ? has : (["front"] as Side[])).map((side) => ({ it, side, kind: "mockup" as const }))]; });
    setStep({ n: 0, m: jobs.length });
    try {
      const kit = await import("@/lib/fabric-kit"), refs = new Map<string, { id: string; kind: "print" | "mockup"; side: Side }[]>();
      for (const [n, j] of jobs.entries()) { // one at a time: a 300 dpi canvas is ~67 MB of memory
        const key = `${j.it.id}:${j.kind}:${j.side}`;
        if (!sent.current.has(key)) {
          let blob: Blob; try { blob = j.kind === "print" ? await kit.printPng(j.it.sides[j.side], j.it.product, j.side) : j.it.mockups[j.side]; } catch { throw { code: "export" }; }
          const { id } = await (await api(`/api/order-files?kind=${j.kind}&side=${j.side}`, { method: "POST", body: blob, headers: { "Content-Type": "image/png" } })).json(); sent.current.set(key, id);
        }
        refs.set(j.it.id, [...(refs.get(j.it.id) ?? []), { id: sent.current.get(key)!, kind: j.kind, side: j.side }]); setStep({ n: n + 1, m: jobs.length });
      }
      request.current ||= crypto.randomUUID();
      const r = await (await api("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        requestId: request.current, lang, name, phone, comment: String(f.get("comment") ?? ""), rights: true,
        items: items.map((it) => ({ product: it.product, color: it.color, size: it.size, qty: it.qty, texts: SIDES.flatMap((s) => kit.sideTexts(it.sides[s])).slice(0, 60), files: refs.get(it.id) ?? [] })),
      }) })).json();
      await clearCart(); router.push(`/${lang}/order/${r.id}?k=${encodeURIComponent(r.key)}`);
    } catch (x) { const code = (x as { code?: string }).code; if (code === "files_expired") sent.current.clear(); setErr({ field: code === "phone" ? "phone" : undefined, text: errorText(t, x) }); setStep(null); }
  }

  if (!items) return <div className="wrap min-h-[60vh] py-14"><h1 className="text-[clamp(48px,8vw,96px)]">{c.title}</h1></div>;
  if (!items.length) return <div className="wrap grid min-h-[65vh] content-center justify-items-start gap-4 py-14"><h1 className="text-[clamp(48px,9vw,120px)]">{c.empty}</h1><p className="text-[18px] text-smoke">{c.emptySub}</p><Link href={`/${lang}/design`} className="btn btn-violet mt-3">{c.start}</Link></div>;
  const price = (i: CartItem) => conf?.prices[i.product], total = items.reduce((s, i) => s + (price(i) ?? 0) * i.qty, 0), tbd = conf && items.some((i) => price(i) == null);
  const bad = (f: string) => ({ "aria-invalid": err?.field === f || undefined, "aria-describedby": err?.field === f ? "form-error" : undefined });
  return (
    <div className="wrap grid gap-10 py-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 lg:py-16">
      <div>
        <h1 className="text-[clamp(48px,8vw,96px)]">{c.title}</h1>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {items.map((i) => <li key={i.id} className="flex flex-wrap gap-5 py-6 sm:flex-nowrap">
            <Thumb item={i} alt={PRODUCTS[i.product][lang]} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-4"><h2 className="text-[24px] !tracking-[-0.02em]">{PRODUCTS[i.product][lang]}</h2><p className="flex-none text-[18px] font-bold">{!conf ? "" : price(i) == null ? t.p.tbd : formatPrice(price(i)! * i.qty)}</p></div>
              <p className="mt-1.5 text-[15px] text-smoke">{COLORS[i.color][lang]}, {i.size}{SIDES.every((s) => !i.sides[s]) && `, ${t.o.none.toLowerCase()}`}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2"><QtyInput t={t.p} value={i.qty} onChange={async (q) => { edited(); await setCartQty(i.id, q); void reload(); }} />
                <button className="ml-2 flex min-h-11 items-center gap-1.5 px-2 text-[15px] font-medium hover:text-violet" onClick={async () => { await saveDraft({ product: i.product, color: i.color, size: i.size, qty: i.qty, sides: i.sides, editing: i.id }); router.push(`/${lang}/design`); }}><Icon name="pen" size={18} />{c.edit}</button>
                <button className="flex min-h-11 items-center gap-1.5 px-2 text-[15px] font-medium text-[#b01530]" onClick={async () => { edited(); await removeCartItem(i.id); void reload(); }}><Icon name="trash" size={18} />{c.remove}</button></div>
            </div></li>)}
        </ul>
      </div>
      <form noValidate onSubmit={submit} onChange={edited} className="grid content-start gap-5 rounded-[26px] bg-mist p-5 sm:p-8 lg:sticky lg:top-24 lg:self-start">
        <p className="flex items-baseline justify-between gap-4 text-[18px]">{t.p.total}<b className="text-right text-[32px] font-[850] tracking-tight">{conf ? formatPrice(total) : "…"}</b></p>
        {tbd && <p className="note -mt-3">{t.p.tbdLong}</p>}
        <label className="label">{c.name}<input id="f-name" name="name" autoComplete="given-name" maxLength={80} className="field mt-2 !font-normal" {...bad("name")} /></label>
        <label className="label">{c.phone}<input id="f-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="8 707 123 45 67" maxLength={30} className="field mt-2 !font-normal" {...bad("phone")} /></label>
        <label className="label">{c.comment}<textarea name="comment" rows={2} maxLength={500} placeholder={c.commentPh} className="field mt-2 resize-none !font-normal" /></label>
        <label className="flex min-h-12 items-center gap-3 text-[15px] leading-snug"><input id="f-rights" type="checkbox" name="rights" className="size-6 flex-none accent-violet" {...bad("rights")} />{c.rights}</label>
        {err && <p id="form-error" role="alert" className="alert">{err.text}</p>}
        {conf && !conf.orders && <p className="alert">{c.noOrders}</p>}
        <button className="btn btn-violet" disabled={Boolean(step) || conf?.orders === false}>{step ? fmt(c.sending, step) : c.submit}</button>
        <p className="note text-center">{c.then}</p>
      </form>
    </div>
  );
}

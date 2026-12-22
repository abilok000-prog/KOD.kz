import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { COLORS, PRODUCTS, formatPrice } from "@/lib/catalog";
import { DICT, fmt, type Lang } from "@/lib/i18n";
import { hasDb } from "@/lib/server/db";
import { loadOrders } from "@/lib/server/orders";
import { safeEqual } from "@/lib/server/session";
import { orderMessage, whatsappUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "KOD KZ", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function OrderPage({ params, searchParams }: PageProps<"/[lang]/order/[id]">) {
  const p = await params, { k } = await searchParams, lang = p.lang as Lang, t = DICT[lang];
  if (!hasDb() || !/^\d{1,12}$/.test(p.id) || typeof k !== "string") notFound();
  const o = (await loadOrders({ id: Number(p.id) }))[0];
  if (!o || !safeEqual(k, o.key)) notFound();
  const h = await headers(), base = process.env.SITE_URL?.replace(/\/$/, "") || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const text = orderMessage({ ...o, url: `${base}/${o.lang}/order/${o.id}?k=${o.key}` }), number = process.env.WHATSAPP_NUMBER?.replace(/\D/g, "");
  return (
    <div className="wrap grid gap-10 py-10 lg:grid-cols-2 lg:gap-16 lg:py-16">
      <div>
        <h1 className="text-[clamp(42px,6.5vw,88px)]">{fmt(t.o.title, { n: o.id })}</h1>
        <p className="mt-5 max-w-[46ch] text-[18px] leading-relaxed text-smoke">{number ? t.o.sub : t.o.noNumber}</p>
        <div className="mt-7 grid gap-3 sm:max-w-[420px]">
          {number && <a href={whatsappUrl(number, text)} target="_blank" rel="noopener noreferrer" className="btn !min-h-16 bg-[#0b7a43] !text-[18px] text-white hover:bg-[#075e33]">{t.o.send}</a>}
          <CopyButton text={text} label={t.o.copy} done={t.o.copied} className="btn btn-line" />
        </div>
        <h2 className="mt-10 text-[24px] !tracking-[-0.02em]">{t.o.message}</h2>
        <pre className="mt-3 whitespace-pre-wrap break-words rounded-[20px] bg-mist p-5 font-sans text-[15px] leading-relaxed">{text}</pre>
        <Link href={`/${lang}/design`} className="mt-6 inline-flex min-h-11 items-center font-semibold text-violet underline underline-offset-4">{t.o.more}</Link>
      </div>
      <div className="grid content-start gap-8">
        {o.lines.map((l, i) => <section key={i} className="border-t-4 border-violet pt-4">
          <h2 className="flex justify-between gap-4 text-[26px] !tracking-[-0.02em]">{PRODUCTS[l.product][lang]}<span className="text-[18px]">{l.unitPrice === null ? t.p.tbd : formatPrice(l.unitPrice * l.qty)}</span></h2>
          <p className="mt-1 text-[16px] text-smoke">{COLORS[l.color][lang]}, {l.size}, {l.qty} ×</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {l.files.map((f) => { const src = `/api/files/${f.id}?k=${o.key}`, side = f.side === "front" ? t.p.front : t.p.back; return <figure key={f.id} className={`overflow-hidden rounded-[20px] ${f.kind === "print" ? "bg-[repeating-conic-gradient(#8d86a3_0_25%,#7a7390_0_50%)] bg-[length:22px_22px]" : "bg-mist"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`${f.kind === "print" ? t.o.print : t.o.mockup}, ${side}`} loading="lazy" className="aspect-square w-full object-contain" />
              <figcaption><a href={`${src}&download`} className="flex min-h-14 items-center justify-between gap-2 bg-white pt-2 text-[15px] font-semibold hover:text-violet"><span>{f.kind === "print" ? t.o.print : t.o.mockup}<span className="note block font-normal">{side}, {f.width}×{f.height}</span></span><Icon name="save" size={20} /></a></figcaption>
            </figure>; })}
          </div></section>)}
      </div>
    </div>
  );
}

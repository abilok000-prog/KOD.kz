"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRODUCTS, formatPrice, type ProductId, type Side } from "@/lib/catalog";
import { DICT, errorText, type Lang } from "@/lib/i18n";
import { emptySides, normalizeChoice, putCartItem, sendToStudio } from "@/lib/store";
import { ChoiceFields } from "./ChoiceFields";
import { Garment } from "./Garment";
import { Icon } from "./Icon";

export function ProductView({ id, lang, price, desc }: { id: ProductId; lang: Lang; price: number | null; desc: string }) {
  const t = DICT[lang], router = useRouter();
  const [c, setC] = useState(() => normalizeChoice({ product: id })), [side, setSide] = useState<Side>("front"), [added, setAdded] = useState(false), [err, setErr] = useState("");
  const a = PRODUCTS[id].area;
  const face = (s: Side) => (
    <Garment product={id} color={c.color} side={s} eager>
      <div className="grid place-items-center rounded-[3px] border-2 border-dashed text-center text-[clamp(10px,1.1vw,14px)] font-medium leading-snug" style={{ borderColor: c.color === "black" || c.color === "violet" ? "#ffffff80" : "#00000059", color: c.color === "black" || c.color === "violet" ? "#fff" : "#000" }}><span>{t.p.printArea}<br />{a[s].cmW}×{a[s].cmH} см</span></div>
    </Garment>);
  return (
    <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="relative bg-mist px-4 pb-20 pt-6 lg:px-12">
        <div className="flip mx-auto max-w-[760px]"><div data-side={side}><div className="face">{face("front")}</div><div className="face" aria-hidden={side === "front"}>{face("back")}</div></div></div>
        <div className="absolute inset-x-0 bottom-5 flex justify-center gap-2">{(["front", "back"] as Side[]).map((s) => <button key={s} className="chip" aria-pressed={side === s} onClick={() => setSide(s)}>{t.p[s]}</button>)}</div>
      </div>
      <div className="px-[clamp(18px,4vw,56px)] py-9 lg:py-14">
        <h1 className="text-[clamp(48px,6vw,84px)]">{PRODUCTS[id][lang]}</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-smoke">{desc}</p>
        <p className="mt-5 text-[30px] font-bold">{price === null ? t.p.tbd : formatPrice(price)}</p>
        {price === null && <p className="note mt-1">{t.p.tbdLong}</p>}
        <div className="mt-7"><ChoiceFields value={c} onChange={(v) => { setC(v); setAdded(false); }} t={t.p} lang={lang} /></div>
        {price !== null && c.qty > 1 && <p className="mt-5 text-[17px]">{t.p.total}: <b>{formatPrice(price * c.qty)}</b></p>}
        <div className="mt-8 grid gap-3">
          <button className="btn btn-violet" onClick={async () => { await sendToStudio({ type: "none", choice: c }); router.push(`/${lang}/design`); }}><Icon name="pen" />{t.p.design}</button>
          <button className="btn btn-line" onClick={async () => {
            try {
              setErr("");
              const { mockupPng } = await import("@/lib/fabric-kit");
              const [front, back] = await Promise.all((["front", "back"] as Side[]).map((s) => mockupPng(c.product, c.color, s, null)));
              await putCartItem({ ...c, id: crypto.randomUUID(), sides: emptySides(), mockups: { front, back } }); setAdded(true);
            } catch { setErr(errorText(t, { code: "export" })); }
          }}>{t.p.plain}</button>
          <p role="status" className="min-h-6 text-center text-[15px]">{added && <>{t.p.added}. <Link href={`/${lang}/cart`} className="font-semibold text-violet underline underline-offset-4">{t.p.toCart}</Link></>}</p>
          {err && <p role="alert" className="alert">{err}</p>}
        </div>
      </div>
    </div>
  );
}

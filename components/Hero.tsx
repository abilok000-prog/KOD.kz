"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { COLORS, type ColorId } from "@/lib/catalog";
import { heroSpec } from "@/lib/hero-spec";
import type { Dict, Lang } from "@/lib/i18n";
import { ORNAMENTS, ornamentPath, type OrnamentId } from "@/lib/ornaments";
import { sendToStudio } from "@/lib/store";
import { Garment } from "./Garment";
import { SpecArt } from "./Ornament";

const TEES: ColorId[] = ["black", "white", "grey"];
export function Hero({ t, lang }: { t: Dict["hero"]; lang: Lang }) {
  const [text, setText] = useState(t.initial), [motif, setMotif] = useState<OrnamentId | null>("koshkar"), [color, setColor] = useState<ColorId>("black");
  const router = useRouter();
  const ink = color === "black" ? "#ffffff" : "#111014", accent = color === "black" ? "#9b74ff" : "#5b21e6";
  const spec = heroSpec(text, motif, ink, accent);
  return (
    <section className="on-dark relative isolate overflow-hidden bg-violet text-white">
      <div className="wrap grid grid-cols-1 items-center gap-x-6 pb-10 pt-9 lg:min-h-[min(860px,calc(100dvh-65px))] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-6">
        <div className="relative z-10">
          <h1 className="text-[clamp(46px,12.5vw,76px)] lg:text-[clamp(72px,7.2vw,124px)]">{t.title}</h1>
          <p className="mt-5 max-w-[36ch] text-[17px] leading-relaxed text-white/90 lg:text-[19px]">{t.sub}</p>
        </div>
        <div className="relative -mx-5 mt-2 lg:row-span-2 lg:-my-6 lg:-mr-16 lg:ml-0">
          <div className="open-ring absolute inset-[-7%] -z-10 text-deep"><svg viewBox="-120 -120 240 240" className="turn size-full" aria-hidden><path d={ornamentPath("shanyraq")} fill="currentColor" /></svg></div>
          <div className="land"><Garment product="tee" color={color} eager label={`${t.label}: ${text}`}><div className="stamp"><SpecArt spec={spec} /></div></Garment></div>
        </div>
        <form className="relative z-10 max-w-[480px] lg:self-start" onSubmit={async (e) => { e.preventDefault(); await sendToStudio({ type: "spec", spec, replace: true, choice: { product: "tee", color } }); router.push(`/${lang}/design`); }}>
          <label htmlFor="hero-word" className="label">{t.label}</label>
          <input id="hero-word" className="field mt-2 !min-h-[60px] !border-0 !text-[20px] !font-bold" value={text} maxLength={28} onChange={(e) => setText(e.target.value.toLocaleUpperCase(lang))} autoComplete="off" />
          <div className="mt-4 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="label" id="hero-orn">{t.ornament}</p>
              <div role="group" aria-labelledby="hero-orn" className="scroll-x -mx-1 mt-1 flex gap-1 px-1 py-1">
                {ORNAMENTS.filter((o) => !["kerege", "zholaq", "shanyraq", "tumar", "synar"].includes(o.id)).map((o) => (
                  <button type="button" key={o.id} aria-pressed={motif === o.id} aria-label={motif === o.id ? t.none : o[lang]} title={o[lang]} onClick={() => setMotif(motif === o.id ? null : o.id)} className="size-12 flex-none rounded-xl p-1.5 hover:bg-deep aria-pressed:bg-white aria-pressed:text-violet">
                    <svg viewBox="-130 -130 260 260" aria-hidden><path d={ornamentPath(o.id)} fill="currentColor" /></svg>
                  </button>))}
              </div>
            </div>
            <div className="flex-none">
              <p className="label" id="hero-col">{t.color}</p>
              <div role="group" aria-labelledby="hero-col" className="mt-1 flex gap-1 py-1">
                {TEES.map((c) => <button type="button" key={c} aria-pressed={color === c} aria-label={COLORS[c][lang]} onClick={() => setColor(c)} className="group grid size-12 place-items-center"><span className="size-8 rounded-full ring-2 ring-white/40 ring-offset-2 ring-offset-violet group-aria-pressed:ring-4 group-aria-pressed:ring-white" style={{ background: COLORS[c].hex }} /></button>)}
              </div>
            </div>
          </div>
          <button className="btn btn-white mt-4 w-full">{t.go}</button>
        </form>
      </div>
    </section>
  );
}

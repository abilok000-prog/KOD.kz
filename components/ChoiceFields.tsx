"use client";
import { COLORS, MAX_QTY, PRODUCTS, PRODUCT_IDS } from "@/lib/catalog";
import type { Dict, Lang } from "@/lib/i18n";
import { normalizeChoice, type Choice } from "@/lib/store";
import { Garment } from "./Garment";
import { Icon } from "./Icon";

export function QtyInput({ value, onChange, t }: { value: number; onChange: (n: number) => void; t: Dict["p"] }) {
  const put = (n: number) => onChange(Math.min(MAX_QTY, Math.max(1, n || 1)));
  return (
    <div className="inline-flex items-center rounded-xl border-[1.5px] border-line">
      <button type="button" className="icon-btn" aria-label={t.less} disabled={value <= 1} onClick={() => put(value - 1)}><Icon name="minus" size={18} /></button>
      <input aria-label={t.qty} inputMode="numeric" className="h-11 w-11 bg-transparent text-center text-[17px] font-semibold" value={value} onChange={(e) => put(Number(e.target.value.replace(/\D/g, "")))} />
      <button type="button" className="icon-btn" aria-label={t.more} disabled={value >= MAX_QTY} onClick={() => put(value + 1)}><Icon name="plus" size={18} /></button>
    </div>
  );
}
export function ChoiceFields({ value, onChange, t, lang, withProduct }: { value: Choice; onChange: (c: Choice) => void; t: Dict["p"]; lang: Lang; withProduct?: boolean }) {
  const p = PRODUCTS[value.product], set = (c: Partial<Choice>) => onChange(normalizeChoice({ ...value, ...c }));
  return (
    <div className="grid gap-5">
      {withProduct && (
        <div className="soft grid grid-cols-3 gap-2">
          {PRODUCT_IDS.map((id) => (
            <button key={id} type="button" aria-pressed={value.product === id} onClick={() => set({ product: id })} className="rounded-2xl border-[1.5px] border-line bg-white px-2 pb-2.5 pt-2 text-[14px] font-semibold transition-colors hover:border-black aria-pressed:border-violet aria-pressed:bg-mist">
              <Garment product={id} color={PRODUCTS[id].colors.includes(value.color) ? value.color : PRODUCTS[id].colors[0]} />{PRODUCTS[id][lang]}
            </button>))}
        </div>)}
      <fieldset>
        <legend className="label">{t.color}: <span className="font-normal">{COLORS[value.color][lang]}</span></legend>
        <div className="mt-2 flex flex-wrap gap-1">
          {p.colors.map((c) => <button key={c} type="button" aria-pressed={value.color === c} aria-label={COLORS[c][lang]} title={COLORS[c][lang]} onClick={() => set({ color: c })} className="group grid size-12 place-items-center"><span className="size-9 rounded-full border border-black/20 ring-offset-[3px] transition-shadow group-aria-pressed:ring-[3px] group-aria-pressed:ring-violet" style={{ background: COLORS[c].hex }} /></button>)}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">{t.size}</legend>
        <div className="mt-2 flex flex-wrap gap-2">{p.sizes.map((s) => <button key={s} type="button" aria-pressed={value.size === s} onClick={() => set({ size: s })} className="chip">{s}{value.product === "tote" ? " см" : ""}</button>)}</div>
      </fieldset>
      <div><p className="label mb-2">{t.qty}</p><QtyInput value={value.qty} onChange={(qty) => set({ qty })} t={t} /></div>
    </div>
  );
}

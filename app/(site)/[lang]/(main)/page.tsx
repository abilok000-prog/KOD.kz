import Link from "next/link";
import { Garment } from "@/components/Garment";
import { Hero } from "@/components/Hero";
import { OrnamentBand, SpecArt } from "@/components/Ornament";
import { OrnamentWall } from "@/components/OrnamentWall";
import { CATEGORIES, makeDesign, parseBrief, type Measure } from "@/lib/designs";
import { PRODUCTS, formatPrice, type ColorId, type ProductId } from "@/lib/catalog";
import { DICT, type Lang } from "@/lib/i18n";
import { getPrices } from "@/lib/server/products";

export const revalidate = 60;
const guess: Measure = (_, s) => [...s].length * 74;
const SAMPLES: [string, number, number][] = [
  ["қара футболка, алтын", 1, 0], ["ақ худи «АЛМАТЫ» күлгін", 5, 0], ["шоппер қызыл, қара", 12, 2], ["күлгін худи «ӨЗ ЖОЛЫҢ»", 15, 3], ["сұр футболка", 22, 4], ["қара худи, көк", 27, 1], ["ақ футболка, қыран", 0, 2], ["қара футболка, тау, қызыл «ТАУ»", 8, 3], ["шоппер көк", 23, 5], ["қара худи", 3, 1],
];

export default async function Home({ params }: PageProps<"/[lang]">) {
  const lang = (await params).lang as Lang, t = DICT[lang], prices = await getPrices();
  const shop: [ProductId, ColorId, string, string, string][] = [
    ["tee", "violet", "bg-mist text-black", "text-smoke", "күлгін футболка, қыран, ақ"], ["hoodie", "white", "bg-black text-white", "text-lilac", "ақ худи, күлгін"], ["tote", "natural", "bg-lilac text-black", "text-black/75", "шоппер, күлгін"]];
  return (
    <>
      <Hero t={t.hero} lang={lang} />
      <OrnamentBand uid="top" className="bg-black py-5 text-white" />

      <section id="products" className="scroll-mt-24">
        <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-9 pt-16 lg:pt-24">
          <h2 className="text-[clamp(38px,6vw,84px)]">{t.shop.title}</h2>
          <p className="pb-1 text-[18px] text-smoke">{t.shop.sub}</p>
        </div>
        <div className="grid md:grid-cols-3">
          {shop.map(([id, color, cls, sub, brief], i) => (
            <Link key={id} href={`/${lang}/product/${id}`} className={`group flex flex-col overflow-hidden ${cls} ${id === "hoodie" ? "on-dark" : ""}`}>
              <div className="px-[7%] pt-8 transition-transform duration-700 ease-out group-hover:-translate-y-2 group-hover:scale-[1.035]">
                <Garment product={id} color={color} side={id === "hoodie" ? "back" : "front"}><SpecArt spec={makeDesign(parseBrief(brief), [0, 1, 4][i], 2, guess).spec} /></Garment>
              </div>
              <div className="flex flex-1 flex-col px-[clamp(20px,4vw,40px)] pb-9 pt-5">
                <h3 className="text-[clamp(34px,3.6vw,52px)]">{PRODUCTS[id][lang]}</h3>
                <p className={`mt-3 flex-1 text-[16px] leading-relaxed ${sub}`}>{t.shop[id]}</p>
                <p className="mt-5 text-[22px] font-bold">{prices[id] === null ? t.p.tbd : formatPrice(prices[id])}</p>
              </div>
            </Link>))}
        </div>
      </section>

      <section className="overflow-hidden py-16 lg:py-24">
        <div className="wrap grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <h2 className="text-[clamp(36px,5vw,72px)]">{t.aiTeaser.title}</h2>
            <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-smoke">{t.aiTeaser.sub}</p>
          </div>
          <form action={`/${lang}/ai`} className="rounded-[26px] bg-mist p-3">
            <label htmlFor="idea" className="sr-only">{t.ai.label}</label>
            <textarea id="idea" name="prompt" rows={3} maxLength={400} required minLength={3} placeholder={t.aiTeaser.ph} className="field resize-none !border-0 !bg-transparent !text-[18px]" />
            <button className="btn btn-violet w-full">{t.aiTeaser.go}</button>
          </form>
        </div>
        <ul className="wrap mt-7 flex flex-wrap gap-2">{CATEGORIES.map((c) => <li key={c}><Link href={`/${lang}/ai?cat=${c}`} className="chip inline-grid place-items-center">{t.ai.cats[c]}</Link></li>)}</ul>
        <div className="soft mt-8 overflow-hidden" aria-hidden>
          <div className="drift flex w-max">
            {[0, 1].flatMap((k) => SAMPLES.map(([p, slot, seed]) => { const b = parseBrief(p); return <div key={`${k}-${p}`} className="w-[250px] flex-none px-2 lg:w-[330px]"><Garment product={b.product} color={b.garment} side={b.product === "hoodie" ? "back" : "front"}><SpecArt spec={makeDesign(b, slot, seed, guess).spec} /></Garment></div>; }))}
          </div>
        </div>
      </section>

      <section className="on-dark bg-black text-white">
        <div className="wrap pb-16 pt-16 lg:pb-24 lg:pt-24">
          <h2 className="max-w-[14ch] text-[clamp(36px,5.6vw,80px)]">{t.craft.title}</h2>
          <p className="mt-5 max-w-[58ch] text-[17px] leading-relaxed text-lilac">{t.craft.sub}</p>
          <OrnamentWall lang={lang} />
        </div>
      </section>

      <section className="wrap py-16 lg:py-24">
        <h2 className="text-[clamp(36px,5vw,72px)]">{t.how.title}</h2>
        <ol className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {t.how.steps.map(([h, d], i) => (
            <li key={h} className="border-t-4 border-violet pt-4">
              <span className="block text-[64px] font-[900] leading-none tracking-tighter text-violet">{i + 1}</span>
              <h3 className="mt-4 text-[24px] !tracking-[-0.02em]">{h}</h3>
              <p className="mt-2 text-[16px] leading-relaxed text-smoke">{d}</p>
            </li>))}
        </ol>
        <Link href={`/${lang}/design`} className="btn btn-violet mt-12">{t.c.start}</Link>
      </section>
    </>
  );
}

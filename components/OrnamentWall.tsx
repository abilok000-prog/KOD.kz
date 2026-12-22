"use client";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
import { ORNAMENTS, ornamentPath } from "@/lib/ornaments";
import { sendToStudio } from "@/lib/store";

export function OrnamentWall({ lang }: { lang: Lang }) {
  const router = useRouter();
  return (
    <ul className="mt-10 grid grid-cols-2 gap-px bg-violet/60 sm:grid-cols-3 lg:grid-cols-5">
      {ORNAMENTS.map((o) => (
        <li key={o.id} className="bg-black last:max-lg:sm:col-span-3 lg:last:col-span-1">
          <button className="group flex h-full w-full flex-col items-center gap-3 px-4 pb-6 pt-7 transition-colors hover:bg-violet" onClick={async () => { await sendToStudio({ type: "spec", spec: [{ t: "path", d: ornamentPath(o.id), fill: "#ffffff" }], choice: {} }); router.push(`/${lang}/design`); }}>
            <svg viewBox="-160 -135 320 270" className="h-32 w-full transition-transform duration-500 group-hover:scale-110 lg:h-40" aria-hidden><path d={ornamentPath(o.id)} fill="currentColor" /></svg>
            <span className="text-[16px] font-medium">{o[lang]}</span>
          </button>
        </li>))}
    </ul>
  );
}

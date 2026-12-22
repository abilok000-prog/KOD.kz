"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { Dict } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import { useCartCount } from "@/lib/store";
import { Icon } from "./Icon";

export function Logo({ lang, className = "" }: { lang: Lang; className?: string }) {
  return <Link href={`/${lang}`} aria-label="KOD KZ" className={`text-[22px] font-[900] whitespace-nowrap leading-none tracking-[-0.05em] ${className}`}>KOD KZ</Link>;
}
function LangLink({ lang, children }: { lang: Lang; children: string }) {
  const path = usePathname(), q = useSearchParams().toString(), other = lang === "kk" ? "ru" : "kk";
  return <Link href={path.replace(/^\/(kk|ru)/, `/${other}`) + (q ? `?${q}` : "")} hrefLang={other} lang={other} scroll={false} className="grid min-h-11 place-items-center px-2 text-[15px] font-medium hover:text-violet">{children}</Link>;
}
export function Header({ t, lang }: { t: Dict["nav"]; lang: Lang }) {
  const n = useCartCount(), path = usePathname();
  const links = [[`/${lang}/design`, t.studio], [`/${lang}/ai`, t.ai]] as const;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-white focus:px-3 focus:py-2">{t.skip}</a>
      <div className="wrap flex h-16 items-center gap-1 sm:gap-3">
        <Logo lang={lang} className="mr-auto" />
        <nav aria-label={t.menu} className="hidden items-center gap-1 md:flex">
          <Link href={`/${lang}#products`} className="grid min-h-11 place-items-center px-3 text-[15px] font-medium hover:text-violet">{t.products}</Link>
          {links.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className="grid min-h-11 place-items-center px-3 text-[15px] font-medium hover:text-violet aria-[current]:text-violet">{l}</Link>)}
        </nav>
        <Suspense><LangLink lang={lang}>{t.other}</LangLink></Suspense>
        <Link href={`/${lang}/cart`} className="relative -mr-2 grid size-12 place-items-center" aria-label={`${t.cart}: ${n}`}>
          <Icon name="bag" size={25} />
          {n > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-violet px-1 text-[12px] font-bold text-white">{n}</span>}
        </Link>
      </div>
      <nav aria-label={t.menu} className="grid grid-cols-3 border-t border-line md:hidden">
        {[[`/${lang}#products`, t.products] as const, ...links].map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className="grid min-h-11 place-items-center text-[14px] font-medium aria-[current]:text-violet">{l}</Link>)}
      </nav>
    </header>
  );
}

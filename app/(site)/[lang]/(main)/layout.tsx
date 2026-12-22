import Link from "next/link";
import { Header } from "@/components/Header";
import { OrnamentBand } from "@/components/Ornament";
import { DICT, type Lang } from "@/lib/i18n";

export default async function MainLayout({ children, params }: LayoutProps<"/[lang]">) {
  const lang = (await params).lang as Lang, t = DICT[lang];
  return (
    <div className="flex min-h-dvh flex-col">
      <Header t={t.nav} lang={lang} />
      <main id="main" className="flex-1">{children}</main>
      <footer className="on-dark overflow-hidden bg-black text-white">
        <OrnamentBand uid="foot" className="pt-6 text-violet" />
        <div className="wrap grid gap-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-12 md:grid-cols-[1fr_auto_auto] md:gap-20">
          <div>
            <p className="text-[clamp(56px,11vw,150px)] font-[900] leading-[0.8] tracking-[-0.07em]">KOD KZ</p>
            <p className="mt-6 max-w-[42ch] text-[15px] leading-relaxed text-lilac">{t.footer.rights}</p>
          </div>
          <nav aria-label="KOD KZ" className="grid content-start text-[16px]">
            {[["#products", t.nav.products], ["/design", t.nav.studio], ["/ai", t.nav.ai], ["/cart", t.nav.cart]].map(([h, l]) => <Link key={h} href={`/${lang}${h}`} className="flex min-h-11 items-center hover:text-lilac">{l}</Link>)}
          </nav>
          <p className="leading-relaxed">{t.footer.line}<br />{t.footer.city}</p>
        </div>
      </footer>
    </div>
  );
}

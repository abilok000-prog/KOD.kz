import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../../globals.css";
import "../../editor-fonts.css";
import { DICT, LANGS, isLang } from "@/lib/i18n";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };
export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const m = DICT[lang].meta;
  return { metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"), title: { default: m.title, template: "%s | KOD KZ" }, description: m.desc, alternates: { languages: { kk: "/kk", ru: "/ru" } }, openGraph: { title: m.title, description: m.desc, siteName: "KOD KZ", locale: lang === "kk" ? "kk_KZ" : "ru_KZ", type: "website" } };
}
export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <html lang={lang} data-scroll-behavior="smooth"><body>{children}</body></html>;
}

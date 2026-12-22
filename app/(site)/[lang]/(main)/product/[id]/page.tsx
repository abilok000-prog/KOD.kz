import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/ProductView";
import { PRODUCTS, PRODUCT_IDS, isProduct } from "@/lib/catalog";
import { DICT, type Lang } from "@/lib/i18n";
import { getPrices } from "@/lib/server/products";

export const revalidate = 60;
export const dynamicParams = false;
export const generateStaticParams = () => PRODUCT_IDS.map((id) => ({ id }));
export async function generateMetadata({ params }: PageProps<"/[lang]/product/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  return isProduct(id) ? { title: PRODUCTS[id][lang as Lang], description: DICT[lang as Lang].shop[id] } : {};
}
export default async function ProductPage({ params }: PageProps<"/[lang]/product/[id]">) {
  const { lang, id } = await params;
  if (!isProduct(id)) notFound();
  return <ProductView id={id} lang={lang as Lang} price={(await getPrices())[id]} desc={DICT[lang as Lang].shop[id]} />;
}

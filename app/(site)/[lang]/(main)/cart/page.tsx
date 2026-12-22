import type { Metadata } from "next";
import { CartView } from "@/components/CartView";
import { DICT, type Lang } from "@/lib/i18n";
export async function generateMetadata({ params }: PageProps<"/[lang]/cart">): Promise<Metadata> { return { title: DICT[(await params).lang as Lang].c.title, robots: { index: false } }; }
export default async function CartPage({ params }: PageProps<"/[lang]/cart">) { return <CartView lang={(await params).lang as Lang} />; }

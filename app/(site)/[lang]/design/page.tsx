import type { Metadata } from "next";
import { StudioLoader } from "@/components/StudioLoader";
import { DICT, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/design">): Promise<Metadata> { return { title: DICT[(await params).lang as Lang].s.title }; }
export default async function DesignPage({ params }: PageProps<"/[lang]/design">) { return <StudioLoader lang={(await params).lang as Lang} />; }

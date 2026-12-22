import type { Metadata } from "next";
import { Suspense } from "react";
import { AiStudio } from "@/components/AiStudio";
import { DICT, type Lang } from "@/lib/i18n";
export async function generateMetadata({ params }: PageProps<"/[lang]/ai">): Promise<Metadata> { const t = DICT[(await params).lang as Lang]; return { title: t.nav.ai, description: t.aiTeaser.sub }; }
export default async function AiPage({ params }: PageProps<"/[lang]/ai">) { return <Suspense fallback={<div className="h-dvh bg-violet" />}><AiStudio lang={(await params).lang as Lang} /></Suspense>; }

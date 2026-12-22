"use client";
import dynamic from "next/dynamic";
import { DICT, type Lang } from "@/lib/i18n";

const Studio = dynamic(() => import("./Studio"), { ssr: false, loading: () => <div className="grid h-dvh place-items-center bg-mist"><span className="shimmer text-[40px] font-[900] tracking-tighter">KOD KZ</span></div> });
export function StudioLoader({ lang }: { lang: Lang }) { return <Studio lang={lang} t={DICT[lang]} />; }

import type { Metadata } from "next";
import "../globals.css";
export const metadata: Metadata = { title: "KOD KZ: әкімші", robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: React.ReactNode }) { return <html lang="kk"><body className="bg-mist">{children}</body></html>; }

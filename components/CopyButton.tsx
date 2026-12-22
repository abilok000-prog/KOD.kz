"use client";
import { useState } from "react";
import { Icon } from "./Icon";
export function CopyButton({ text, label, done, className }: { text: string; label: string; done: string; className?: string }) {
  const [ok, set] = useState(false);
  return <button className={className} onClick={async () => {
    try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement("textarea"); a.value = text; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); }
    set(true); setTimeout(() => set(false), 2500);
  }}><Icon name={ok ? "check" : "copy"} size={20} /><span role="status">{ok ? done : label}</span></button>;
}

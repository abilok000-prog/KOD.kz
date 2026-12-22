"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

export function Modal({ title, close, onClose, children }: { title: string; close: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="max-h-[94dvh] w-[min(880px,100vw)] overflow-y-auto overscroll-contain rounded-[26px] bg-white p-0 max-sm:mb-0 max-sm:rounded-b-none">
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-8">
        <div className="flex items-start gap-4"><h2 className="flex-1 pt-1 text-[clamp(28px,5vw,42px)]">{title}</h2><button className="icon-btn -mr-2" aria-label={close} onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
    </dialog>
  );
}

"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findProtected } from "@/lib/brand-guard";
import type { Side } from "@/lib/catalog";
import { CATEGORIES, makeDesign, parseBrief, type Brief, type Category, type Spec } from "@/lib/designs";
import { DICT, errorText, fmt, type Lang } from "@/lib/i18n";
import { api, loadRun, saveRun, sendToStudio, RequestError, type AiRun, type Config } from "@/lib/store";
import { Garment } from "./Garment";
import { Icon } from "./Icon";

type Cell = { url?: string; spec?: Spec; blob?: Blob; error?: string; busy?: boolean };
// one of each category first, so every style shows something early
const ORDER = Array.from({ length: 30 }, (_, i) => (i % 6) * 5 + Math.floor(i / 6));
// crop in on the print: the design is what people compare here
const ZOOM = { tee: "origin-[50%_37%] scale-[1.85]", hoodie: "origin-[50%_47%] scale-[1.85]", tote: "origin-[50%_74%] scale-[1.6]" };
const FATAL = new Set(["ai_daily", "ai_account", "ai_off", "ai_expired", "db_missing", "network"]);

const Card = memo(function Card({ cell, brief, label, use, retryText, wait, failed, onUse, onRetry, slot }: { cell: Cell; brief: Brief; label: string; use: string; retryText: string; wait: string; failed: string; onUse: (s: number) => void; onRetry: (s: number) => void; slot: number }) {
  const side: Side = brief.product === "hoodie" ? "back" : "front";
  return (
    <li className="soft relative overflow-hidden rounded-[22px] bg-mist">
      <button disabled={!cell.url} onClick={() => onUse(slot)} className="group block w-full overflow-hidden text-left" aria-label={`${label}. ${use}`}>
        <div className={`${ZOOM[brief.product]} transition-transform duration-500 ease-out group-enabled:group-hover:scale-[2.05]`}><Garment product={brief.product} color={brief.garment} side={side}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cell.url ? <img src={cell.url} alt="" className="pop object-contain" /> : cell.error ? null : <span className={`rounded bg-violet/25 ${cell.busy ? "shimmer" : "opacity-40"}`} />}
        </Garment></div>
        <span className="relative flex min-h-12 items-center justify-between gap-2 bg-mist px-4 pb-3 pt-2 text-[14px] font-medium"><span className="truncate">{label}</span>{cell.url ? <Icon name="pen" size={18} /> : !cell.error && !cell.busy ? <span className="note">{wait}</span> : null}</span>
      </button>
      {cell.error && <div className="absolute inset-0 grid content-center justify-items-center gap-3 bg-mist/92 p-4 text-center text-[14px]"><b>{failed}</b><span>{cell.error}</span><button className="btn btn-line btn-sm" onClick={() => onRetry(slot)}>{retryText}</button></div>}
    </li>);
});

export function AiStudio({ lang }: { lang: Lang }) {
  const t = DICT[lang], a = t.ai, router = useRouter(), q = useSearchParams();
  const [prompt, setPrompt] = useState(q.get("prompt")?.slice(0, 400) ?? ""), [conf, setConf] = useState<Config | null>(null), [mode, setMode] = useState<"ai" | "tpl">("tpl");
  const [cells, setCells] = useState<Cell[]>([]), [brief, setBrief] = useState<Brief | null>(null), [running, setRunning] = useState(false), [err, setErr] = useState("");
  const [cat, setCat] = useState<Category | "all">(() => { const c = q.get("cat"); return CATEGORIES.includes(c as Category) ? (c as Category) : "all"; });
  const token = useRef(0), seed = useRef(0), run = useRef<AiRun | null>(null), urls = useRef<string[]>([]), started = useRef(false), results = useRef<HTMLDivElement>(null);
  const put = useCallback((i: number, c: Cell) => setCells((x) => x.map((o, n) => (n === i ? c : o))), []);
  const link = (b: Blob) => { const u = URL.createObjectURL(b); urls.current.push(u); return u; };
  const reset = (b: Brief) => { urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = []; setBrief(b); setCells(Array.from({ length: 30 }, () => ({}))); };

  const templates = useCallback(async (text: string) => {
    const my = ++token.current; setErr(""); setRunning(true); run.current = null;
    const b = parseBrief(text, seed.current); reset(b);
    try {
      const kit = await import("@/lib/fabric-kit"); await kit.loadTemplateFonts(b.text);
      const measure = kit.canvasMeasure();
      for (const slot of ORDER) {
        const d = makeDesign(b, slot, seed.current, measure), blob = await kit.toBlob(await kit.renderSpec(d.spec, 360));
        if (token.current !== my) return;
        put(slot, { url: link(blob), spec: d.spec });
        await new Promise((r) => setTimeout(r)); // keep the page responsive between drawings
      }
    } catch { setErr(t.e.export); }
    if (token.current === my) setRunning(false);
  }, [put, t]);

  const fetchSlot = useCallback(async (r: AiRun, slot: number) => {
    put(slot, { busy: true });
    try {
      const blob = await (await api(`/api/ai/runs/${r.id}/${slot}`, { method: "POST" })).blob();
      if (run.current !== r) return; r.images[slot] = blob; put(slot, { url: link(blob), blob }); void saveRun(r).catch(() => {});
    } catch (e) { if (run.current !== r) return; put(slot, { error: errorText(t, e) }); if (e instanceof RequestError && FATAL.has(e.code)) throw e; }
  }, [put, t]);
  const generate = useCallback(async (text: string) => {
    const my = ++token.current; setErr(""); setRunning(true);
    try {
      const { id } = await (await api("/api/ai/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: text }) })).json();
      const r: AiRun = { prompt: text, id, images: Array(30).fill(null) }; run.current = r; reset(parseBrief(text));
      const queue = [...ORDER];
      await Promise.all([0, 1, 2].map(async () => { while (queue.length && token.current === my) await fetchSlot(r, queue.shift()!); }).map((p) => p.catch((e) => { queue.length = 0; if (token.current === my) setErr(errorText(t, e)); })));
    } catch (e) { if (token.current === my) setErr(errorText(t, e)); }
    if (token.current === my) setRunning(false);
  }, [fetchSlot, t]);

  const start = useCallback((text: string, m: "ai" | "tpl") => {
    const s = text.trim(); if (s.length < 3) return setErr(a.short);
    const bad = findProtected(s); if (bad) return setErr(errorText(t, { code: "protected", data: { word: bad } }));
    seed.current++; if (m === "ai") void generate(s); else void templates(s);
    results.current?.scrollIntoView({ block: "start" });
  }, [a, t, generate, templates]);

  useEffect(() => {
    if (started.current) return; started.current = true;
    (async () => {
      const c: Config | null = await api("/api/config").then((r) => r.json()).catch(() => null); setConf(c);
      const m = c?.ai ? "ai" : "tpl"; setMode(m);
      const asked = q.get("prompt")?.trim(), old = await loadRun().catch(() => undefined);
      if (old && old.images.some(Boolean) && (!asked || asked === old.prompt)) { // paid pictures survive a reload
        run.current = old; setPrompt(old.prompt); reset(parseBrief(old.prompt)); setCells(old.images.map((b) => (b ? { url: link(b), blob: b } : { error: a.failed })));
      } else if (asked) start(asked, m);
      else void templates(a.ex[0]);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => { token.current++; urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const use = useCallback(async (slot: number) => {
    const c = cells[slot]; if (!c || !brief) return; const choice = { product: brief.product, color: brief.garment };
    if (c.spec) await sendToStudio({ type: "spec", spec: c.spec, choice, replace: true }); else if (c.blob) await sendToStudio({ type: "image", blob: c.blob, choice, replace: true }); else return;
    router.push(`/${lang}/design`);
  }, [cells, brief, lang, router]);
  const retry = useCallback((slot: number) => { if (run.current) fetchSlot(run.current, slot).catch((e) => setErr(errorText(t, e))); }, [fetchSlot, t]);
  const shown = useMemo(() => cells.map((c, i) => [c, i] as const).filter(([, i]) => cat === "all" || CATEGORIES[Math.floor(i / 5)] === cat), [cells, cat]);
  const ready = cells.filter((c) => c.url).length;

  return (
    <>
      <section className="on-dark bg-violet text-white">
        <div className="wrap grid gap-8 py-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)] lg:items-end lg:py-16">
          <h1 className="text-[clamp(42px,6.4vw,92px)]">{a.title}</h1>
          <form onSubmit={(e) => { e.preventDefault(); start(prompt, mode); }}>
            {conf?.ai && <div role="radiogroup" aria-label={t.nav.ai} className="mb-4 inline-flex rounded-2xl bg-deep p-1">{(["ai", "tpl"] as const).map((m) => <button type="button" role="radio" aria-checked={mode === m} key={m} onClick={() => setMode(m)} className="min-h-11 rounded-xl px-4 text-[15px] font-semibold aria-checked:bg-white aria-checked:text-black">{m === "ai" ? a.modeAi : a.modeTpl}</button>)}</div>}
            <label htmlFor="prompt" className="label block">{a.label}</label>
            <textarea id="prompt" className="field mt-2 resize-none !border-0 !text-[18px]" rows={3} maxLength={400} placeholder={a.ph} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            <p className="mt-2 text-[14px] text-white/90">{a.quote}</p>
            <div className="scroll-x -mx-5 mt-3 flex gap-2 px-5 py-1 lg:mx-0 lg:flex-wrap lg:px-0">{a.ex.map((x) => <button type="button" key={x} onClick={() => setPrompt(x)} className="min-h-11 flex-none rounded-xl bg-deep px-4 text-left text-[14px] hover:bg-black">{x}</button>)}</div>
            <div className="mt-4 flex gap-3"><button className="btn btn-white flex-1"><Icon name="spark" />{ready && !running ? a.again : a.go}</button>{running && mode === "ai" && <button type="button" className="btn btn-line" onClick={() => { token.current++; setRunning(false); }}>{a.stop}</button>}</div>
          </form>
        </div>
      </section>
      <section className="wrap scroll-mt-28 py-8 lg:py-12" ref={results}>
        {err && <p role="alert" className="alert mb-5">{err}</p>}
        {conf && <p className="note max-w-[90ch] !text-[15px]">{!conf.ai && <><b className="text-black">{a.off}</b> </>}{run.current ? a.aiNote : a.tplNote}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="scroll-x -mx-5 flex gap-2 px-5 py-1 lg:mx-0 lg:px-0" role="group" aria-label={t.nav.ai}>{(["all", ...CATEGORIES] as const).map((c) => <button key={c} className="chip flex-none" aria-pressed={cat === c} onClick={() => setCat(c)}>{c === "all" ? a.all : a.cats[c]}</button>)}</div>
          <p role="status" className="ml-auto text-[15px] font-medium tabular-nums">{cells.length ? fmt(a.progress, { n: ready }) : ""}</p>
        </div>
        {brief && <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 lg:gap-4">{shown.map(([c, i]) => <Card key={i} slot={i} cell={c} brief={brief} label={a.cats[CATEGORIES[Math.floor(i / 5)]]} use={a.use} retryText={a.retry} wait={a.waiting} failed={a.failed} onUse={use} onRetry={retry} />)}</ul>}
      </section>
    </>
  );
}

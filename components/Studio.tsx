"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { COLORS, PRODUCTS, formatPrice, isDark, shadeUrl, type Side } from "@/lib/catalog";
import { findProtected } from "@/lib/brand-guard";
import { FONTS } from "@/lib/fonts";
import { errorText, fmt, type Dict, type Lang } from "@/lib/i18n";
import { ORNAMENTS, ornamentPath } from "@/lib/ornaments";
import { download, isEmpty, makeImage, makeOrnament, makeText, mockupPng, printPng, sideTexts, specToObjects, type Sides } from "@/lib/fabric-kit";
import { api as call, loadDraft, normalizeChoice, putCartItem, saveDraft, takeIncoming, type Choice, type Config } from "@/lib/store";
import { useStage, type StageApi } from "@/lib/use-stage";
import { ChoiceFields } from "./ChoiceFields";
import { Logo } from "./Header";
import { Icon, type IconName } from "./Icon";
import { Modal } from "./Modal";

type Tab = "product" | "text" | "ornament" | "photo" | "ai" | "layers";
const TABS: [Tab, IconName][] = [["product", "shirt"], ["text", "text"], ["ornament", "ornament"], ["photo", "photo"], ["ai", "spark"], ["layers", "layers"]];
const INKS = ["#ffffff", "#111014", "#5b21e6", "#9b74ff", "#e5202b", "#ff7a1a", "#ffc928", "#12a150", "#1f6bff", "#ff5fa2", "#d5a53a", "#a5a4ac"];
const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });

export default function Studio({ lang, t }: { lang: Lang; t: Dict }) {
  const s = t.s, stage = useRef<HTMLDivElement>(null), holder = useRef<HTMLDivElement>(null);
  const [choice, setChoice] = useState<Choice>(() => normalizeChoice({})), [side, setSide] = useState<Side>("front"), [near, setNear] = useState(false), [tab, setTab] = useState<Tab | null>("text");
  const [loaded, setLoaded] = useState(false), [modal, setModal] = useState<"review" | "png" | "clear" | null>(null), [err, setErr] = useState(""), [conf, setConf] = useState<Config | null>(null);
  const editing = useRef<string | undefined>(undefined), latest = useRef(choice), timer = useRef(0);
  const persist = useCallback((sides: Sides) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => { saveDraft({ ...latest.current, sides, editing: editing.current }).catch(() => {}); }, 400); }, []);
  const { api, view, ready, selected: sel, layers, can } = useStage(stage, holder, choice.product, side, near, persist);
  const kit = useRef(api); useEffect(() => { kit.current = api; });

  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return; opened.current = true;
    (async () => {
      const [d, inc] = await Promise.all([loadDraft().catch(() => undefined), takeIncoming().catch(() => undefined)]);
      const c = normalizeChoice({ ...d, ...inc?.choice }); latest.current = c; setChoice(c); editing.current = d?.editing;
      await kit.current.open(d?.sides ?? { front: null, back: null }, "front");
      try {
        if (inc?.type === "spec") kit.current.add(await specToObjects(inc.spec), inc.replace);
        if (inc?.type === "image") kit.current.add([await makeImage(await dataUrl(inc.blob), "ai")], inc.replace);
      } catch { setErr(t.e.file_broken); }
      persist(kit.current.sides()); setLoaded(true);
    })();
    call("/api/config").then((r) => r.json()).then(setConf).catch(() => {});
  }, [ready, persist, t]);

  const change = (c: Choice) => { latest.current = c; setChoice(c); persist(kit.current.sides()); };
  const turnTo = async (to: Side) => { if (to === side) return; setSide(to); await api.show(to); };
  useEffect(() => { const to: Tab | null = !sel || sel.kind === "many" ? null : sel.kind === "text" ? "text" : sel.kind === "photo" || sel.kind === "ai" ? "photo" : "ornament"; if (to) setTab((x) => (x === null || x === "layers" ? x : to)); }, [sel?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // full garment first; zoom in once there is something to edit, unless the customer already chose a view
  const zoomSet = useRef(false);
  useEffect(() => { if (sel && !zoomSet.current) { zoomSet.current = true; setNear(true); } }, [sel]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,dialog,select")) return;
      const k = kit.current, step = e.shiftKey ? 20 : 4, arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); k.remove(); }
      else if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); void k.step(e.shiftKey ? 1 : -1); }
      else if ((e.ctrlKey || e.metaKey) && e.code === "KeyD") { e.preventDefault(); void k.duplicate(); }
      else if (e.key === "Escape") k.clearSelection();
      else if (arrows[e.key] && !(e.target as HTMLElement).closest("[role=group]")) { e.preventDefault(); k.nudge(...arrows[e.key]); }
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, []);

  const p = PRODUCTS[choice.product], a = p.area[side], dark = isDark(COLORS[choice.color].hex), ink = dark ? "#ffffff" : "#111014", price = conf?.prices[choice.product];
  const cloth = { width: 1200 * view.k, height: 1200 * view.k, left: view.x, top: view.y };
  const tools: [IconName, string, () => void][] = [["minus", s.smaller, () => api.scaleBy(0.92)], ["plus", s.bigger, () => api.scaleBy(1.08)], ["turnL", s.turnL, () => api.turn(-15)], ["turnR", s.turnR, () => api.turn(15)], ["target", s.mid, api.center], ["up", s.up, () => api.order(true)], ["down", s.down, () => api.order(false)], ["copy", s.dup, api.duplicate], ["trash", s.del, api.remove]];

  return (
    <div className="flex h-dvh flex-col overflow-hidden overscroll-none bg-mist">
      <header className="z-20 flex h-14 flex-none items-center gap-1 border-b border-line bg-white pl-4 pr-2 lg:h-16 lg:px-6">
        <Logo lang={lang} className="mr-auto" />
        <h1 className="sr-only">{s.title}</h1>
        <button className="icon-btn" aria-label={s.undo} title={s.undo} disabled={!can.undo} onClick={() => api.step(-1)}><Icon name="undo" /></button>
        <button className="icon-btn" aria-label={s.redo} title={s.redo} disabled={!can.redo} onClick={() => api.step(1)}><Icon name="redo" /></button>
        <button className="icon-btn sm:!w-auto sm:grid-flow-col sm:gap-2 sm:px-4 sm:font-semibold" aria-label={s.png} onClick={() => { api.flush(); setModal("png"); }}><Icon name="save" /><span className="max-sm:hidden">{s.png}</span></button>
        <button className="btn btn-violet btn-sm ml-1" disabled={!loaded} onClick={() => { api.flush(); setModal("review"); }}><span className="sm:hidden">{s.ok}</span><span className="max-sm:hidden">{s.done}</span></button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col-reverse lg:flex-row">
        <div className="z-10 flex flex-none flex-col-reverse bg-white max-lg:shadow-[0_-10px_30px_rgb(40_10_120/0.10)] lg:w-[430px] lg:flex-row lg:border-r lg:border-line">
          <nav aria-label={s.title} className="grid flex-none grid-cols-6 border-t border-line pb-[env(safe-area-inset-bottom)] lg:flex lg:w-[86px] lg:flex-col lg:gap-1 lg:border-r lg:border-t-0 lg:p-2">
            {TABS.map(([id, icon]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(tab === id && window.innerWidth < 1024 ? null : id)} className="grid min-h-[58px] content-center justify-items-center gap-1 px-0.5 text-[12px] font-medium transition-colors hover:text-violet aria-pressed:text-violet lg:min-h-[68px] lg:rounded-2xl lg:text-[13px] lg:aria-pressed:bg-mist"><Icon name={icon} size={23} />{s[id]}</button>)}
          </nav>
          {tab && (
            <section aria-label={s[tab]} className="max-h-[33dvh] overflow-y-auto overscroll-contain p-4 lg:max-h-none lg:flex-1 lg:p-6">
              {tab === "product" && <ChoiceFields value={choice} onChange={change} t={t.p} lang={lang} withProduct />}
              {tab === "text" && <TextPanel api={api} sel={sel} t={t} ink={ink} />}
              {tab === "ornament" && <>
                <p className="note mb-3">{s.pickOrnament}</p>
                <div className="grid grid-cols-5 gap-2 lg:grid-cols-3">{ORNAMENTS.map((o) => <button key={o.id} aria-label={o[lang]} title={o[lang]} onClick={() => api.add([makeOrnament(o.id, ink)])} className="grid justify-items-center gap-1 rounded-2xl bg-mist p-2 text-center text-[13px] font-medium leading-tight transition-colors hover:bg-violet hover:text-white"><svg viewBox="-150 -135 300 270" className="aspect-square w-full" aria-hidden><path d={ornamentPath(o.id)} fill="currentColor" /></svg><span className="max-lg:hidden">{o[lang]}</span></button>)}</div>
                <Props api={api} sel={sel} t={s} kinds={["ornament", "shape"]} />
              </>}
              {tab === "photo" && <PhotoPanel api={api} sel={sel} t={t} />}
              {tab === "ai" && <div className="grid gap-4"><p className="text-[16px] leading-relaxed">{s.aiSub}</p><button className="btn btn-violet" onClick={async () => { api.flush(); await saveDraft({ ...choice, sides: api.sides(), editing: editing.current }); location.assign(`/${lang}/ai`); }}><Icon name="spark" />{s.aiGo}</button></div>}
              {tab === "layers" && <div className="grid gap-2">
                {!layers.length && <p className="note">{s.noLayers}</p>}
                {layers.map((l) => <button key={l.key} aria-pressed={l.active} onClick={() => api.pick(l.key)} className="flex min-h-14 items-center gap-3 rounded-2xl border-[1.5px] border-line px-3 text-left hover:border-black aria-pressed:border-violet aria-pressed:bg-mist">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {l.src ? <img src={l.src} alt="" className="size-10 rounded-lg bg-mist object-contain" /> : <span className="grid size-10 place-items-center rounded-lg" style={{ background: l.color && isDark(l.color) ? "#ece8f6" : "#17161b", color: l.color ?? "#fff" }}><Icon name={l.kind === "text" ? "text" : "ornament"} size={20} /></span>}
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{l.label || (l.kind === "photo" ? s.photo : l.kind === "ai" ? "AI" : l.kind === "ornament" ? s.ornament : s.element)}</span></button>)}
                {layers.length > 0 && <button className="btn btn-line btn-sm mt-2" onClick={() => setModal("clear")}><Icon name="trash" size={18} />{s.clear}</button>}
              </div>}
            </section>)}
        </div>

        <div className="relative min-h-0 min-w-0 flex-1">
          <div ref={stage} className="absolute inset-0 overflow-hidden">
            <svg viewBox="0 0 1200 1200" className="pointer-events-none absolute max-w-none" style={cloth} aria-hidden><path d={p.shape} fill={COLORS[choice.color].hex} className="transition-[fill] duration-300" /></svg>
            <div className="pointer-events-none absolute rounded-[2px] border border-dashed" style={{ left: view.x + a.x * view.k, top: view.y + a.y * view.k, width: a.w * view.k, height: a.h * view.k, borderColor: dark ? "#ffffff8c" : "#0000006b" }} />
            <div ref={holder} className="absolute inset-0" role="application" aria-label={`${s.title}. ${s.hint}`} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shadeUrl(choice.product, side)} alt="" className="pointer-events-none absolute max-w-none" style={cloth} />
          </div>
          <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2 lg:inset-x-5 lg:top-5">
            <div role="group" aria-label={`${s.front} / ${s.back}`} className="pointer-events-auto flex rounded-2xl bg-white p-1 shadow-md">{(["front", "back"] as Side[]).map((x) => <button key={x} aria-pressed={side === x} onClick={() => turnTo(x)} className="min-h-11 rounded-xl px-4 text-[15px] font-semibold aria-pressed:bg-black aria-pressed:text-white">{s[x]}</button>)}</div>
            <button className="pointer-events-auto flex min-h-[52px] items-center gap-2 rounded-2xl bg-white px-4 text-[15px] font-semibold shadow-md" onClick={() => { zoomSet.current = true; setNear(!near); }}><Icon name={near ? "in" : "out"} size={19} />{near ? s.zoomOut : s.zoomIn}</button>
          </div>
          {!loaded && <p className="absolute inset-0 grid place-items-center bg-mist text-[17px]" role="status">{s.loading}</p>}
          <div className="pointer-events-none absolute inset-x-2 bottom-2 grid justify-items-center gap-2 lg:bottom-6">
            {err && <p role="alert" className="alert pointer-events-auto">{err}</p>}
            {sel?.outside && <p role="status" className="rounded-xl bg-black/85 px-4 py-2 text-center text-[14px] text-white">{s.outside}</p>}
            {sel && <div role="toolbar" aria-label={s.element} className="scroll-x pop pointer-events-auto flex max-w-full rounded-2xl bg-white p-1 shadow-lg">{tools.map(([i, l, f]) => <button key={i} className={`icon-btn max-sm:!w-10 ${i === "trash" ? "text-[#c01530]" : ""}`} aria-label={l} title={l} onClick={() => f()}><Icon name={i} size={21} /></button>)}</div>}
          </div>
        </div>
      </div>

      {modal === "review" && <Review {...{ t, lang, choice, price, conf }} sides={api.sides()} editing={editing.current} onClose={() => setModal(null)} onSaved={() => { editing.current = undefined; persist(api.sides()); }} />}
      {modal === "png" && <PngDialog {...{ t, choice }} sides={api.sides()} onClose={() => setModal(null)} />}
      {modal === "clear" && <Modal title={s.clear} close={s.close} onClose={() => setModal(null)}><p className="mt-3 text-[17px]">{s.clearQ}</p><div className="mt-6 flex gap-3"><button className="btn btn-violet flex-1" onClick={() => { api.clear(); setModal(null); }}>{s.yes}</button><button className="btn btn-line flex-1" onClick={() => setModal(null)}>{s.no}</button></div></Modal>}
    </div>
  );
}

type Sel = ReturnType<typeof useStage>["selected"];
function Props({ api, sel, t, kinds }: { api: StageApi; sel: Sel; t: Dict["s"]; kinds: string[] }) {
  if (!sel || !kinds.includes(sel.kind)) return null;
  return (
    <div className="mt-5 grid gap-4">
      {sel.color !== null && <fieldset>
        <legend className="label">{t.color}</legend>
        <div className="mt-1 flex flex-wrap">
          {INKS.map((c) => <button key={c} aria-label={c} aria-pressed={sel.color === c} onClick={() => api.setColor(c)} className="group grid size-11 place-items-center"><span className="size-8 rounded-full border border-black/20 ring-offset-2 group-aria-pressed:ring-[3px] group-aria-pressed:ring-violet" style={{ background: c }} /></button>)}
          <label className="relative grid size-11 place-items-center" title={t.custom}><span className="size-8 rounded-full border border-black/20 bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" /><input type="color" aria-label={t.custom} className="absolute inset-0 size-full cursor-pointer opacity-0" value={sel.color} onChange={(e) => api.setColor(e.target.value)} /></label>
        </div>
      </fieldset>}
      <label className="label">{t.size}<input type="range" className="range" min={12} max={760} value={sel.size} onChange={(e) => api.setSize(+e.target.value)} /></label>
      <label className="label">{t.rotate}: {Math.round(sel.angle)}°<input type="range" className="range" min={-180} max={180} value={sel.angle} onChange={(e) => api.setAngle(+e.target.value)} /></label>
      {sel.kind === "text" && <label className="label">{t.spacing}<input type="range" className="range" min={-100} max={800} step={10} value={sel.spacing} onChange={(e) => api.setSpacing(+e.target.value)} /></label>}
    </div>
  );
}
function TextPanel({ api, sel, t, ink }: { api: StageApi; sel: Sel; t: Dict; ink: string }) {
  const s = t.s, on = sel?.kind === "text", bad = on ? findProtected(sel.text) : null;
  return (
    <div>
      <button className={`btn w-full ${on ? "btn-line btn-sm" : "btn-violet"}`} onClick={async () => api.add([await makeText(s.defaultText, "geologica", 96, ink)])}><Icon name="plus" />{s.addText}</button>
      {!on && <p className="note mt-3 max-lg:hidden">{s.tapHint}</p>}
      {on && <>
        <label className="label mt-4 block">{s.yourText}<textarea className="field mt-2 resize-none !font-normal" rows={2} maxLength={200} value={sel.text === " " ? "" : sel.text} onChange={(e) => void api.setText(e.target.value)} /></label>
        {bad && <p role="alert" className="alert mt-2">{errorText(t, { code: "protected", data: { word: bad } })}</p>}
        <p className="label mt-4" id="font-label">{s.font}</p>
        <div role="group" aria-labelledby="font-label" className="scroll-x -mx-4 mt-2 flex gap-2 px-4 lg:mx-0 lg:grid lg:grid-cols-2 lg:px-0">{FONTS.map((f) => <button key={f.id} aria-pressed={sel.font === f.id} onClick={() => void api.setFont(f.id)} className="chip flex-none !font-normal" style={{ fontFamily: `"${f.family}"`, fontWeight: f.weight }}>Әліпби {f.name}</button>)}</div>
        <div className="mt-4 flex gap-2" role="group" aria-label={s.align}>{(["left", "center", "right"] as const).map((x, i) => <button key={x} className="chip !px-3" aria-label={s[x]} aria-pressed={sel.align === x} onClick={() => api.setAlign(x)}><Icon name={(["alignL", "alignC", "alignR"] as const)[i]} size={20} /></button>)}</div>
        <Props api={api} sel={sel} t={s} kinds={["text"]} />
      </>}
    </div>
  );
}
function PhotoPanel({ api, sel, t }: { api: StageApi; sel: Sel; t: Dict }) {
  const s = t.s, [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const upload = async (f: File | undefined) => {
    if (!f) return; setErr("");
    if (f.size > 15 * 1024 * 1024) return setErr(t.e.file_too_big);
    setBusy(true);
    try { const clean = await (await call("/api/upload", { method: "POST", body: f, headers: { "Content-Type": "application/octet-stream" } })).blob(); api.add([await makeImage(await dataUrl(clean))]); }
    catch (e) { setErr(errorText(t, e)); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-3">
      <label className={`btn btn-violet focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-violet ${busy ? "pointer-events-none opacity-50" : ""}`}><Icon name="photo" />{busy ? s.uploading : s.upload}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {err && <p role="alert" className="alert">{err}</p>}
      {sel?.dpi != null && <p className={sel.dpi < 120 ? "alert" : "rounded-[14px] bg-mist px-4 py-3 text-[15px]"} role="status">{fmt(sel.dpi < 120 ? s.lowDpi : s.okDpi, { n: sel.dpi })}</p>}
      <Props api={api} sel={sel} t={s} kinds={["photo", "ai"]} />
      <p className="note">{s.uploadHint}</p><p className="note">{s.rights}</p>
    </div>
  );
}

function useUrls(blobs: Partial<Record<Side, Blob>>) {
  const [urls, set] = useState<Partial<Record<Side, string>>>({});
  useEffect(() => { const u = Object.fromEntries(Object.entries(blobs).map(([k, b]) => [k, URL.createObjectURL(b)])); set(u); return () => Object.values(u).forEach((x) => URL.revokeObjectURL(x)); }, [blobs]);
  return urls;
}
function Review({ t, lang, choice, sides, price, conf, editing, onClose, onSaved }: { t: Dict; lang: Lang; choice: Choice; sides: Sides; price?: number | null; conf: Config | null; editing?: string; onClose: () => void; onSaved: () => void }) {
  const s = t.s, router = useRouter(), [m, setM] = useState<Partial<Record<Side, Blob>>>({}), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), urls = useUrls(m);
  const bad = [...sideTexts(sides.front), ...sideTexts(sides.back)].map(findProtected).find(Boolean), empty = isEmpty(sides.front) && isEmpty(sides.back);
  useEffect(() => { let live = true; (async () => { const front = await mockupPng(choice.product, choice.color, "front", sides.front), back = await mockupPng(choice.product, choice.color, "back", sides.back); if (live) setM({ front, back }); })().catch(() => live && setErr(t.e.export)); return () => { live = false; }; }, [choice, sides, t]);
  return (
    <Modal title={s.review} close={s.close} onClose={onClose}>
      <p className="mt-2 text-[16px] text-smoke">{empty ? s.empty : s.reviewSub}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">{(["front", "back"] as Side[]).map((x) => <figure key={x} className="overflow-hidden rounded-2xl bg-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {urls[x] ? <img src={urls[x]} alt={`${PRODUCTS[choice.product][lang]}, ${s[x]}`} className="pop aspect-square w-full" /> : <div className="shimmer aspect-square" />}<figcaption className="py-2.5 text-center text-[15px] font-medium">{s[x]}</figcaption></figure>)}</div>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[16px] sm:grid-cols-4">{[[s.product, PRODUCTS[choice.product][lang]], [t.p.color, COLORS[choice.color][lang]], [t.p.size, choice.size], [t.p.qty, choice.qty]].map(([k, v]) => <div key={k}><dt className="note">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
      {conf && <p className="mt-5 text-[24px] font-bold">{price == null ? t.p.tbd : formatPrice(price * choice.qty)}</p>}
      {bad && <p role="alert" className="alert mt-4">{errorText(t, { code: "protected", data: { word: bad } })}</p>}
      {err && <p role="alert" className="alert mt-4">{err}</p>}
      <label className="mt-5 flex min-h-12 items-center gap-3 text-[16px] leading-snug"><input type="checkbox" className="size-6 flex-none accent-violet" checked={ok} onChange={(e) => setOk(e.target.checked)} />{s.approve}</label>
      <button className="btn btn-violet mt-4 w-full" disabled={!ok || !m.front || !m.back || Boolean(bad) || busy} onClick={async () => {
        setBusy(true);
        try { await putCartItem({ ...choice, id: editing ?? crypto.randomUUID(), sides, mockups: { front: m.front!, back: m.back! } }); onSaved(); router.push(`/${lang}/cart`); } catch { setErr(t.e.export); setBusy(false); }
      }}>{editing ? s.update : s.add}</button>
    </Modal>
  );
}
function PngDialog({ t, choice, sides, onClose }: { t: Dict; choice: Choice; sides: Sides; onClose: () => void }) {
  const s = t.s, [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const save = async (kind: "print" | "mockup", side: Side) => {
    setBusy(kind + side); setErr("");
    try { download(kind === "print" ? await printPng(sides[side], choice.product, side) : await mockupPng(choice.product, choice.color, side, sides[side], 1600), `KOD-${choice.product}-${side}-${kind}.png`); } catch { setErr(t.e.export); } finally { setBusy(""); }
  };
  return (
    <Modal title={s.exTitle} close={s.close} onClose={onClose}>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">{(["print", "mockup"] as const).map((k) => <section key={k}>
        <h3 className="text-[22px] !tracking-[-0.02em]">{k === "print" ? s.exPrint : s.exMock}</h3><p className="note mt-1">{k === "print" ? s.exPrintSub : s.exMockSub}</p>
        <div className="mt-3 grid gap-2">{(["front", "back"] as Side[]).map((x) => { const none = k === "print" && isEmpty(sides[x]), a = PRODUCTS[choice.product].area[x]; return <button key={x} className="btn btn-line !justify-between" disabled={none || Boolean(busy)} onClick={() => save(k, x)}><span>{s[x]}</span><span className="text-[14px] font-normal">{busy === k + x ? s.working : none ? s.exEmpty : k === "print" ? `${a.cmW}×${a.cmH} см` : "1600 px"}</span></button>; })}</div></section>)}</div>
      {err && <p role="alert" className="alert mt-4">{err}</p>}<p className="note mt-5">{s.saved}</p>
    </Modal>
  );
}

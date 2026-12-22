"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { ActiveSelection, Canvas, FabricImage, FabricText, Rect, util, type FabricObject, Point } from "fabric";
import { DESIGN_H as H, DESIGN_W as W, PRODUCTS, type ProductId, type Side } from "./catalog";
import { fontByFamily, fontById, type FontId } from "./fonts";
import { loadDesignFonts, loadFont, type Kind, type SideJson, type Sides } from "./fabric-kit";
import { emptySides } from "./store";

export type Selected = { kind: Kind | "many"; text: string; font: FontId; color: string | null; size: number; angle: number; spacing: number; align: string; dpi: number | null; outside: boolean };
export type Layer = { key: number; kind: Kind; label: string; color: string | null; src?: string; active: boolean };
type View = { k: number; x: number; y: number };
type Hist = { list: SideJson[]; at: number };

const norm = (a: number) => Math.round(((((a % 360) + 540) % 360) - 180) * 10) / 10;
const inkOf = (o: FabricObject): string | null => (o.kind === "photo" || o.kind === "ai" ? null : ((o.fill || o.stroke) as string) || null);
const sizeOf = (o: FabricObject) => (o instanceof FabricText ? o.fontSize * o.scaleY : o.getScaledWidth());

/** Owns the Fabric canvas: selection, transforms, per-side history, and the zoom that lines it up with the garment. */
export function useStage(stage: RefObject<HTMLDivElement | null>, holder: RefObject<HTMLDivElement | null>, product: ProductId, side: Side, near: boolean, onSides: (s: Sides) => void) {
  const fc = useRef<Canvas | null>(null), sides = useRef<Sides>(emptySides()), hist = useRef<Record<Side, Hist>>({ front: { list: [null], at: 0 }, back: { list: [null], at: 0 } });
  const cur = useRef(side), busy = useRef(false), timer = useRef(0), save = useRef(onSides);
  const ids = useRef(new WeakMap<FabricObject, number>()), seq = useRef(0);
  const cm = useRef(PRODUCTS[product].area[side]);
  const [ready, setReady] = useState(false), [view, setView] = useState<View>({ k: 0.3, x: 0, y: 0 });
  const [selected, setSelected] = useState<Selected | null>(null), [layers, setLayers] = useState<Layer[]>([]), [can, setCan] = useState({ undo: false, redo: false });
  useEffect(() => { save.current = onSides; });

  const refresh = useCallback(() => {
    const c = fc.current; if (!c) return;
    const act = c.getActiveObject(), actives = c.getActiveObjects();
    const h = hist.current[cur.current]; setCan({ undo: h.at > 0, redo: h.at < h.list.length - 1 });
    setLayers(c.getObjects().map((o) => {
      if (!ids.current.has(o)) ids.current.set(o, ++seq.current);
      return { key: ids.current.get(o)!, kind: o.kind ?? "shape", label: o instanceof FabricText ? o.text : "", color: inkOf(o), src: o instanceof FabricImage ? o.getSrc() : undefined, active: actives.includes(o) };
    }).reverse());
    if (!act) return setSelected(null);
    act.setCoords();
    const xs = act.getCoords().map((p) => p.x), ys = act.getCoords().map((p) => p.y);
    const text = act instanceof FabricText ? act : null;
    setSelected({
      kind: actives.length > 1 ? "many" : act.kind ?? "shape", text: text?.text ?? "", font: text ? fontByFamily(text.fontFamily).id : "geologica", color: actives.length > 1 ? inkOf(actives[0]) : inkOf(act), size: Math.round(sizeOf(act)), angle: norm(act.angle),
      spacing: text?.charSpacing ?? 0, align: text?.textAlign ?? "center", dpi: act instanceof FabricImage ? Math.round((act.width / ((act.getScaledWidth() / W) * cm.current.cmW)) * 2.54) : null,
      outside: Math.min(...xs) < -2 || Math.max(...xs) > W + 2 || Math.min(...ys) < -2 || Math.max(...ys) > H + 2,
    });
  }, []);

  const commit = useCallback(() => {
    clearTimeout(timer.current); timer.current = 0;
    const c = fc.current; if (!c || busy.current) return;
    const objects = c.toObject().objects as Record<string, unknown>[], json: SideJson = objects.length ? { objects } : null, h = hist.current[cur.current];
    h.list = [...h.list.slice(0, h.at + 1), json].slice(-40); h.at = h.list.length - 1;
    sides.current = { ...sides.current, [cur.current]: json };
    save.current(sides.current); refresh();
  }, [refresh]);
  /** Sliders fire dozens of changes a second; one undo step is enough for the whole drag. */
  const commitSoon = useCallback(() => { clearTimeout(timer.current); timer.current = window.setTimeout(commit, 350); refresh(); }, [commit, refresh]);
  const flush = useCallback(() => { if (timer.current) commit(); }, [commit]);

  const dress = useCallback((o: FabricObject) => {
    o.set({ borderColor: "#7c4dff", cornerColor: "#ffffff", cornerStrokeColor: "#5b21e6", cornerStyle: "circle", transparentCorners: false, cornerSize: 14, touchCornerSize: 38, padding: 5, borderScaleFactor: 1.5, centeredRotation: true });
    o.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false });
  }, []);
  const paint = useCallback(async (json: SideJson) => {
    const c = fc.current; if (!c) return;
    busy.current = true;
    try {
      await loadDesignFonts(json);
      const objs = json ? await util.enlivenObjects<FabricObject>(structuredClone(json.objects) as never) : [];
      if (fc.current !== c) return;
      c.discardActiveObject(); c.remove(...c.getObjects()); objs.forEach(dress); if (objs.length) c.add(...objs); c.requestRenderAll();
    } finally { busy.current = false; }
    refresh();
  }, [dress, refresh]);

  useEffect(() => {
    const el = document.createElement("canvas"); holder.current!.append(el);
    const c = new Canvas(el, { controlsAboveOverlay: true, preserveObjectStacking: true, selectionColor: "rgba(124,77,255,.14)", selectionBorderColor: "#7c4dff", uniformScaling: true, uniScaleKey: null, enableRetinaScaling: true });
    c.clipPath = new Rect({ left: W / 2, top: H / 2, width: W, height: H, strokeWidth: 0 });
    fc.current = c;
    const clamp = ({ target: o }: { target: FabricObject }) => { const p = o.getCenterPoint(), x = Math.min(W, Math.max(0, p.x)), y = Math.min(H, Math.max(0, p.y)); if (Math.abs(x - W / 2) < 7) o.setX(o.getX() + W / 2 - p.x); else if (x !== p.x) o.setX(o.getX() + x - p.x); if (y !== p.y) o.setY(o.getY() + y - p.y); };
    c.on("object:moving", (e) => { clamp(e); refresh(); }); c.on("object:scaling", refresh); c.on("object:rotating", ({ target: o }) => { const n = Math.round(o.angle / 45) * 45; if (Math.abs(o.angle - n) < 3) o.rotate(n); refresh(); });
    c.on("object:modified", commit);
    const sel = () => { const a = c.getActiveObject(); if (a) dress(a); refresh(); };
    c.on("selection:created", sel); c.on("selection:updated", sel); c.on("selection:cleared", refresh);

    // two fingers on the canvas scale and rotate the selected element
    let start: { d: number; a: number; s: number; r: number } | null = null, before: { o?: FabricObject; t: number } = { t: 0 };
    const host = holder.current!, info = (e: TouchEvent) => { const [p, q] = [e.touches[0], e.touches[1]]; return { d: Math.hypot(q.clientX - p.clientX, q.clientY - p.clientY), a: (Math.atan2(q.clientY - p.clientY, q.clientX - p.clientX) * 180) / Math.PI }; };
    const ts = (e: TouchEvent) => {
      if (e.touches.length === 1) before = { o: c.getActiveObject(), t: e.timeStamp };
      if (e.touches.length !== 2) return;
      // the first finger may have landed beside the element and dropped the selection: take it back
      if (before.o && e.timeStamp - before.t < 500 && c.getObjects().includes(before.o)) { c.setActiveObject(before.o); (c as unknown as { _groupSelector: null })._groupSelector = null; }
      const o = c.getActiveObject(); if (!o) return;
      e.preventDefault(); e.stopPropagation(); if (c._currentTransform) c.endCurrentTransform(); start = { ...info(e), s: o.scaleX, r: o.angle };
    };
    const tm = (e: TouchEvent) => { const o = c.getActiveObject(); if (!start || e.touches.length !== 2 || !o) return; e.preventDefault(); e.stopPropagation(); const n = info(e), s = Math.min(20, Math.max(0.03, (start.s * n.d) / start.d)); o.set({ scaleX: s, scaleY: s }); o.rotate(start.r + n.a - start.a); o.setCoords(); c.requestRenderAll(); refresh(); };
    const te = (e: TouchEvent) => { if (start && e.touches.length < 2) { start = null; commit(); } };
    host.addEventListener("touchstart", ts, { capture: true, passive: false }); host.addEventListener("touchmove", tm, { capture: true, passive: false }); host.addEventListener("touchend", te, { capture: true }); host.addEventListener("touchcancel", te, { capture: true });
    setReady(true);
    return () => { clearTimeout(timer.current); host.removeEventListener("touchstart", ts, { capture: true }); host.removeEventListener("touchmove", tm, { capture: true }); host.removeEventListener("touchend", te, { capture: true }); host.removeEventListener("touchcancel", te, { capture: true }); fc.current = null; setReady(false); void c.dispose().then(() => host.replaceChildren()); };
  }, [commit, dress, refresh, holder]);

  useEffect(() => {
    const el = stage.current!; cm.current = PRODUCTS[product].area[side];
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight, a = cm.current, c = fc.current; if (!w || !h || !c) return;
      const k = near ? Math.min((w * 0.86) / a.w, (h - 56) / a.h, Math.max(1.25, ((h - 56) / a.h) * 0.8)) : Math.min(w, h) / 1200;
      const x = near ? w / 2 - (a.x + a.w / 2) * k : w / 2 - 600 * k, y = near ? h / 2 - (a.y + a.h / 2) * k : h / 2 - 600 * k;
      if (c.getWidth() !== w || c.getHeight() !== h) c.setDimensions({ width: w, height: h });
      c.setViewportTransform([(a.w * k) / W, 0, 0, (a.h * k) / H, x + a.x * k, y + a.y * k]); c.requestRenderAll(); setView({ k, x, y }); refresh();
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [stage, product, side, near, ready, refresh]);

  const act = () => fc.current?.getActiveObject();
  const after = (soon = false) => { act()?.setCoords(); fc.current?.requestRenderAll(); if (soon) commitSoon(); else commit(); };
  const api = {
    /** Replaces everything (opening a draft). History starts from here. */
    async open(s: Sides, on: Side) { sides.current = s; hist.current = { front: { list: [s.front], at: 0 }, back: { list: [s.back], at: 0 } }; cur.current = on; await paint(s[on]); },
    async show(on: Side) { flush(); cur.current = on; await paint(sides.current[on]); },
    flush, sides: () => sides.current,
    add(objs: FabricObject[], replace = false) {
      const c = fc.current; if (!c) return;
      busy.current = true; c.discardActiveObject(); if (replace) c.remove(...c.getObjects()); objs.forEach(dress); c.add(...objs); if (objs.length === 1) c.setActiveObject(objs[0]); busy.current = false; c.requestRenderAll(); commit();
    },
    pick(key: number) { const c = fc.current, o = c?.getObjects().find((x) => ids.current.get(x) === key); if (c && o) { c.setActiveObject(o); c.requestRenderAll(); refresh(); } },
    clearSelection() { fc.current?.discardActiveObject(); fc.current?.requestRenderAll(); },
    async setText(text: string) { const o = act(); if (!(o instanceof FabricText)) return; o.set({ text: text || " " }); after(true); await loadFont(o.fontFamily, text); o.initDimensions(); after(true); },
    async setFont(id: FontId) { const o = act(); if (!(o instanceof FabricText)) return; const f = fontById(id); await loadFont(f.family, o.text); o.set({ fontFamily: f.family, fontWeight: f.weight }); o.initDimensions(); after(); },
    setColor(color: string) { for (const o of fc.current?.getActiveObjects() ?? []) if (inkOf(o) !== null) { if (o.fill) o.set({ fill: color }); if (o.stroke) o.set({ stroke: color }); } after(true); },
    setSize(v: number) { const o = act(); if (!o) return; const s = Math.max(0.02, (o.scaleX * v) / Math.max(1, sizeOf(o))); o.set({ scaleX: s, scaleY: s }); after(true); },
    scaleBy(k: number) { const o = act(); if (!o) return; o.set({ scaleX: o.scaleX * k, scaleY: o.scaleY * k }); after(true); },
    setAngle(a: number) { act()?.rotate(a); after(true); },
    turn(d: number) { const o = act(); if (o) { o.rotate(norm(o.angle + d)); after(true); } },
    setSpacing(v: number) { const o = act(); if (o instanceof FabricText) { o.set({ charSpacing: v }); o.initDimensions(); after(true); } },
    setAlign(a: string) { const o = act(); if (o instanceof FabricText) { o.set({ textAlign: a }); after(); } },
    center() { const o = act(); if (o) { o.setPositionByOrigin(new Point(W / 2, H / 2), "center", "center"); after(); } },
    nudge(x: number, y: number) { const o = act(); if (o) { o.set({ left: o.left + x, top: o.top + y }); after(true); } },
    order(up: boolean) { const c = fc.current, o = act(); if (c && o && !(o instanceof ActiveSelection)) { if (up) c.bringObjectForward(o); else c.sendObjectBackwards(o); after(); } },
    async duplicate() { const c = fc.current; if (!c) return; const src = c.getActiveObjects(); c.discardActiveObject(); const n = await Promise.all(src.map((o) => o.clone())); n.forEach((o, i) => { o.kind = src[i].kind; o.set({ left: o.left + 28, top: o.top + 28 }); }); api.add(n); },
    remove() { const c = fc.current; if (!c) return; const o = c.getActiveObjects(); if (!o.length) return; c.discardActiveObject(); c.remove(...o); c.requestRenderAll(); commit(); },
    clear() { const c = fc.current; if (!c) return; c.discardActiveObject(); c.remove(...c.getObjects()); commit(); },
    async step(d: 1 | -1) { flush(); const h = hist.current[cur.current], n = h.at + d; if (busy.current || n < 0 || n >= h.list.length) return; h.at = n; sides.current = { ...sides.current, [cur.current]: h.list[n] }; save.current(sides.current); await paint(h.list[n]); },
  };
  return { api, view, ready, selected, layers, can };
}
export type StageApi = ReturnType<typeof useStage>["api"];

import { FabricImage, FabricObject, FabricText, Path, StaticCanvas, cache, util } from "fabric";
import { COLORS, DESIGN_H, DESIGN_W, PRINT_DPI, PRODUCTS, printSize, shadeUrl, type ColorId, type ProductId, type Side } from "./catalog";
import { fontByFamily, fontById, type FontId } from "./fonts";
import { ornamentPath, type OrnamentId } from "./ornaments";
import { withDpi } from "./png";
import type { Measure, Spec } from "./designs";

export type Kind = "text" | "ornament" | "shape" | "photo" | "ai";
declare module "fabric" {
  interface FabricObject { kind?: Kind }
  interface SerializedObjectProps { kind?: Kind }
}
FabricObject.customProperties = ["kind"];

/** Fabric JSON of one side; null or an empty list means nothing to print. */
export type SideJson = { objects: Record<string, unknown>[] } | null;
export type Sides = Record<Side, SideJson>;
export const isEmpty = (s: SideJson) => !s || s.objects.length === 0;
export const sideTexts = (s: SideJson) => (s?.objects ?? []).map((o) => o.text).filter((t): t is string => typeof t === "string" && t.trim() !== "");

const css = (f: { family: string; weight: number }) => `${f.weight} 64px "${f.family}"`;
/** Loads the exact glyph subsets a text needs, then drops widths Fabric measured with the fallback font. */
export async function loadFont(family: string, text: string) {
  const f = fontByFamily(family);
  await document.fonts.load(css(f), text + "Әәқ Aa0").catch(() => {});
  cache.clearFontCache(f.family);
}
export async function loadDesignFonts(json: SideJson) {
  await Promise.all((json?.objects ?? []).filter((o) => typeof o.text === "string").map((o) => loadFont(String(o.fontFamily), String(o.text))));
}

export async function makeText(text: string, font: FontId, size: number, fill: string, extra: Record<string, unknown> = {}) {
  const f = fontById(font);
  await loadFont(f.family, text);
  const t = new FabricText(text, { fontFamily: f.family, fontWeight: f.weight, fontSize: size, fill, left: DESIGN_W / 2, top: DESIGN_H / 2, textAlign: "center", lineHeight: 1.05, ...extra });
  t.kind = "text";
  return t;
}
export function makeOrnament(id: OrnamentId, fill: string, scale = 1.4) {
  const p = new Path(ornamentPath(id), { fill, scaleX: scale, scaleY: scale });
  p.set({ left: DESIGN_W / 2, top: DESIGN_H / 2 });
  p.kind = "ornament";
  return p;
}
export async function makeImage(url: string, kind: Kind = "photo") {
  const img = await FabricImage.fromURL(url);
  const s = Math.min((DESIGN_W * 0.9) / img.width, (DESIGN_H * 0.9) / img.height);
  img.set({ left: DESIGN_W / 2, top: DESIGN_H / 2, scaleX: s, scaleY: s });
  img.kind = kind;
  return img;
}
export async function specToObjects(spec: Spec): Promise<FabricObject[]> {
  return Promise.all(spec.map(async (i) => {
    if (i.t === "text")
      return makeText(i.text, i.font, i.size, i.fill ?? "", { left: i.x, top: i.y, angle: i.rot ?? 0, charSpacing: i.spacing ?? 0, ...(i.stroke ? { stroke: i.stroke, strokeWidth: i.sw ?? 2, strokeLineJoin: "round" } : {}) });
    const p = new Path(i.d, { fill: i.fill ?? "", ...(i.stroke ? { stroke: i.stroke, strokeWidth: i.sw ?? 2, strokeLineJoin: "round", strokeLineCap: "round" } : { strokeWidth: 0 }) });
    p.kind = "shape";
    return p; // Path keeps its own coordinates, so it already sits where the layout drew it
  }));
}

/** Text widths for the template engine; call after `loadTemplateFonts`. */
export const loadTemplateFonts = (text: string) => Promise.all((["geologica", "tektur", "oswald", "montserrat", "golos", "rubik", "yeseva"] as FontId[]).map((f) => loadFont(fontById(f).family, text + " KOD KZ АЛМАТЫ 0123456789°.NE/")));
export function canvasMeasure(): Measure {
  const ctx = document.createElement("canvas").getContext("2d")!;
  return (font, text) => { const f = fontById(font); ctx.font = `${f.weight} 100px "${f.family}"`; return ctx.measureText(text).width; };
}

function noCache(objs: FabricObject[]) {
  for (const o of objs) { o.objectCaching = false; o.set({ visible: true }); if ("getObjects" in o) noCache((o as unknown as { getObjects(): FabricObject[] }).getObjects()); }
}
async function drawObjects(objs: FabricObject[], width: number, height: number): Promise<HTMLCanvasElement> {
  const c = new StaticCanvas(undefined, { width, height, enableRetinaScaling: false, renderOnAddRemove: false, imageSmoothingEnabled: true });
  c.setViewportTransform([width / DESIGN_W, 0, 0, height / DESIGN_H, 0, 0]);
  noCache(objs); // vectors are redrawn at output resolution instead of scaling a cached bitmap
  c.add(...objs);
  c.renderAll();
  const el = c.getElement();
  const out = document.createElement("canvas");
  out.width = width; out.height = height;
  out.getContext("2d")!.drawImage(el, 0, 0);
  await c.dispose();
  el.width = el.height = 0; // give the memory back at once: phones cap total canvas size
  return out;
}
export async function renderSpec(spec: Spec, width: number) { return drawObjects(await specToObjects(spec), width, Math.round((width * DESIGN_H) / DESIGN_W)); }
export async function renderSide(json: SideJson, width: number, height: number) {
  await loadDesignFonts(json);
  return drawObjects(json ? await util.enlivenObjects<FabricObject>(json.objects as never) : [], width, height);
}
export const toBlob = (c: HTMLCanvasElement, type = "image/png", q?: number) =>
  new Promise<Blob>((ok, no) => c.toBlob((b) => { c.width = c.height = 0; if (b) ok(b); else no(new Error("canvas export failed")); }, type, q));

/** Production file: transparent, 300 dpi, exact size of the print area. */
export async function printPng(json: SideJson, product: ProductId, side: Side): Promise<Blob> {
  const { width, height } = printSize(product, side);
  const raw = await toBlob(await renderSide(json, width, height));
  return new Blob(withDpi(new Uint8Array(await raw.arrayBuffer()), PRINT_DPI), { type: "image/png" });
}
const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("image " + src)); i.src = src; });
/** Preview file: garment, colour, folds and the design together. Not for printing. */
export async function mockupPng(product: ProductId, color: ColorId, side: Side, json: SideJson, size = 1200): Promise<Blob> {
  const a = PRODUCTS[product].area[side], k = size / 1200;
  const [shade, art] = await Promise.all([loadImg(shadeUrl(product, side)), isEmpty(json) ? null : renderSide(json, Math.round(a.w * k * 2), Math.round(a.h * k * 2))]);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const x = c.getContext("2d")!;
  x.fillStyle = "#e9e7f0"; x.fillRect(0, 0, size, size);
  x.save(); x.scale(k, k); const shape = new Path2D(PRODUCTS[product].shape);
  x.shadowColor = "rgba(30,16,70,.28)"; x.shadowBlur = 40 * k; x.shadowOffsetY = 18 * k; x.fillStyle = COLORS[color].hex; x.fill(shape); x.restore();
  if (art) { x.imageSmoothingQuality = "high"; x.drawImage(art, a.x * k, a.y * k, a.w * k, a.h * k); art.width = art.height = 0; }
  x.drawImage(shade, 0, 0, size, size);
  return toBlob(c);
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

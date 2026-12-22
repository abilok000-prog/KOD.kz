import { bar, diamond, disc, move, rect, ring, stroke, toPath, wind, type Poly, type Pt } from "./geometry";
import { ornamentPolys, type OrnamentId } from "./ornaments";
import { COLORS, DESIGN_H as H, DESIGN_W as W, isDark, type ColorId, type ProductId } from "./catalog";
import type { FontId } from "./fonts";

/** Rule-based design engine. It is not AI: the UI labels it as templates. All output stays editable vector. */
export type SpecItem =
  | { t: "path"; d: string; fill?: string; stroke?: string; sw?: number }
  | { t: "text"; text: string; font: FontId; size: number; x: number; y: number; fill?: string; stroke?: string; sw?: number; rot?: number; spacing?: number };
export type Spec = SpecItem[];
export const CATEGORIES = ["kazakh", "streetwear", "minimalism", "typography", "geometric", "modern"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Measure = (font: FontId, text: string) => number; // width at 100px

export type Brief = { product: ProductId; garment: ColorId; inks: string[]; text: string; motif: OrnamentId | null; scene: "mountain" | "sun" | "moon" | "steppe" | null; categories: Category[] };

const INKS: [RegExp, string, ColorId?][] = [
  [/қара(?!й|т|м|с|л)|ч[её]рн|black/iu, "#111014", "black"],
  [/(?<!\p{L})ақ(?!\p{L})|бел(?:ая|ый|ое|ую|ой|ом|ым|ые)|white/iu, "#ffffff", "white"],
  [/күлгін|фиолет|purple|violet/iu, "#6d35f5", "violet"],
  [/(?<!\p{L})сұр(?!\p{L})|сер(?:ая|ый|ое|ую|ой|ом|ым)(?!\p{L})|gr[ae]y/iu, "#a5a4ac", "grey"],
  [/қызыл|красн|(?<!\p{L})red(?!\p{L})/iu, "#e5202b"],
  [/көк(?!пар|тем)|син(?:ий|яя|ее|юю|ей|им|ем)|голуб|blue/iu, "#1f6bff"],
  [/жасыл|зел[её]н|green/iu, "#12a150"],
  [/сары(?!арқа)|ж[её]лт|yellow/iu, "#ffc928"],
  [/алтын|золот|gold/iu, "#d5a53a"],
  [/қызғылт сары|оранж|orange/iu, "#ff7a1a"],
  [/қызғылт(?! сары)|розов|pink/iu, "#ff5fa2"],
];
const GARMENT = /футболк|жейде|худи|толстовк|шоппер|сөмке|сумк|t-?shirt|hoodie|tote|bag|киім/iu;
const WORDS = ["КОД", "ДАЛА", "ЕРКІН", "АЛМАТЫ", "ӨЗІҢ БОЛ", "ҰЛЫ ДАЛА", "ҚАЗІР", "АЛҒА", "ТАУ", "ҮН"];

function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; }
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function parseBrief(prompt: string, seed = 0): Brief {
  const p = prompt.normalize("NFC");
  const product: ProductId = /худи|толстовк|hoodie/iu.test(p) ? "hoodie" : /шоппер|сөмке|сумк|tote|bag/iu.test(p) ? "tote" : "tee";
  // the colour written right before the garment word paints the garment; every other colour becomes ink
  const g = GARMENT.exec(p), before = g ? p.slice(0, g.index).trimEnd().split(/[\s,;]+/u).at(-1) ?? "" : "";
  const gc = INKS.find((c) => c[2] && c[0].test(before))?.[2];
  let garment: ColorId = gc ?? "black";
  if (product === "tote" && garment !== "black") garment = "natural";
  if (product === "tote" && !gc) garment = "natural";
  const rest = g && gc ? p.slice(0, g.index).replace(new RegExp(before.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$", "u"), "") + p.slice(g.index) : p;
  const dark = isDark(COLORS[garment].hex), base = dark ? "#ffffff" : "#111014";
  const asked = INKS.filter((c) => c[0].test(rest)).map((c) => c[1]).filter((c) => c !== (dark ? "#111014" : "#ffffff") && !(garment === "violet" && c === "#6d35f5"));
  const inks = asked.length ? [...asked, ...(asked.includes(base) ? [] : [base])] : [base, garment === "violet" ? "#111014" : dark ? "#9b74ff" : "#5b21e6"];
  if (inks.length < 2) inks.push(garment === "violet" ? "#111014" : dark ? "#9b74ff" : "#5b21e6");
  const quoted = /[«"“„]([^»"”“]{1,40})[»"”“]/u.exec(p.replace(/^\s*[«"“](.*)[»"”]\s*$/su, "$1"))?.[1]?.trim();
  const text = quoted || WORDS[(hash(p) + seed) % WORDS.length];
  const motif: OrnamentId | null = /шаңырақ|шанырак/iu.test(p) ? "shanyraq" : /тұмар|тумар/iu.test(p) ? "tumar" : /кереге/iu.test(p) ? "kerege" : /гүл|цвет(?:ок|ы|оч)|flower/iu.test(p) ? "gul" : /қошқар|мүйіз|баран/iu.test(p) ? "koshkar" : /қыран|бүркіт|беркут|орел|орёл|eagle/iu.test(p) ? "qyran" : null;
  const scene = /(?<!\p{L})тау|(?<!\p{L})гор(?:ы|а|ный|ами|ах)(?!\p{L})|mountain/iu.test(p) ? "mountain" : /(?<!\p{L})ай(?!\p{L})|лун|moon/iu.test(p) ? "moon" : /(?<!\p{L})күн(?!\p{L})|солнц|sun/iu.test(p) ? "sun" : /дала|степ|steppe/iu.test(p) ? "steppe" : null;
  const cat: [Category, RegExp][] = [["kazakh", /қазақ|ою|казах|орнамент|ornament/iu], ["streetwear", /street|стрит|көше/iu], ["minimalism", /минимал|minimal/iu], ["typography", /типограф|шрифт|жазу|надпис|typograph/iu], ["geometric", /геометр|geometr/iu], ["modern", /заманауи өнер|модерн|современн\p{L}* искусств|абстракт|modern art|abstract/iu]];
  return { product, garment, inks, text, motif, scene, categories: cat.filter((c) => c[1].test(p)).map((c) => c[0]) };
}

const CX = W / 2;
type Ctx = { r: () => number; b: Brief; A: string; B: string; m: Measure; mo: (i?: number) => Poly[] };
const P = (polys: Poly[], fill: string): SpecItem => ({ t: "path", d: toPath(polys), fill });
/** Text scaled to a target width (capped by height). */
const T = (c: Ctx, text: string, font: FontId, y: number, width: number, maxSize: number, o: Partial<Extract<SpecItem, { t: "text" }>> = {}): SpecItem & { t: "text" } => {
  const size = Math.min(maxSize, (width / Math.max(1, c.m(font, text))) * 100);
  return { t: "text", text, font, size: Math.round(size * 10) / 10, x: CX, y, fill: c.A, ...o };
};
const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 40): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
const wave = (y: number, amp: number, f: number, ph: number, x0 = 40, x1 = W - 40): Pt[] => Array.from({ length: 61 }, (_, i) => { const u = i / 60; return [x0 + (x1 - x0) * u, y + amp * Math.sin(u * Math.PI * f + ph) * Math.sin(Math.PI * u) ** 0.5]; });

function mountains(c: Ctx, base: number, h: number): Poly[] {
  const pk: Pt[] = [[60, base], [165 + c.r() * 30, base - h * 0.6], [225, base - h * 0.42], [310 + c.r() * 40, base - h], [400, base - h * 0.45], [455, base - h * 0.66], [540, base]];
  return [wind(pk)];
}
/** The scene the customer mentioned, else a neutral figure. */
function scene(c: Ctx, y: number, r: number): SpecItem[] {
  const s = c.b.scene;
  if (s === "mountain") return [P([disc(400, y - r * 0.65, r * 0.42)], c.B), P(mountains(c, y + r * 0.8, r * 1.5), c.A)];
  if (s === "moon") return [P([disc(CX, y, r), disc(CX + r * 0.36, y - r * 0.12, r * 0.8, true)], c.A)];
  if (s === "steppe") return [P([disc(CX, y - r * 0.4, r * 0.55)], c.B), P([0, 1, 2, 3].map((i) => stroke(wave(y + r * 0.35 + i * r * 0.22, r * 0.12, 3, i), () => r * 0.09)), c.A)];
  return [P([disc(CX, y, r * 0.55), ...Array.from({ length: 16 }, (_, i) => move([wind([[-r * 0.07, -r * 0.68], [r * 0.07, -r * 0.68], [0, -r]])], CX, y, 1, i * 22.5)).flat()], c.A)];
}

const MOTIFS: OrnamentId[] = ["koshkar", "tortqulaq", "synar", "shanyraq", "tumar", "gul", "tuyetaban", "qyran"];
const COORD = "43.2389° N  76.8897° E"; // Алматы

const LAYOUTS: Record<Category, ((c: Ctx) => Spec)[]> = {
  kazakh: [
    (c) => [P(move(c.mo(0), CX, 320, 2.1), c.A), P(move(ornamentPolys("zholaq"), CX, 672, 1.5), c.B)],
    (c) => [P([...ring(CX, 400, 262, 8), ...Array.from({ length: 12 }, (_, i) => move(ornamentPolys("koshkar"), CX + 212 * Math.sin((i * Math.PI) / 6), 400 - 212 * Math.cos((i * Math.PI) / 6), 0.38, i * 30)).flat()], c.A), P(move(c.mo(1), CX, 400, 1.35), c.B)],
    (c) => [P([140, 660].flatMap((y) => move(ornamentPolys("zholaq"), CX, y, 1.55)), c.A), P([-170, 0, 170].flatMap((x) => move(c.mo(2), CX + x, 400, x ? 0.62 : 0.9)), c.B)],
    (c) => [P(([[100, 170, -45], [500, 170, 45], [500, 630, 135], [100, 630, -135]] as const).flatMap(([x, y, a]) => move(ornamentPolys("koshkar"), x, y, 0.82, a)), c.B), P([rect(190, 116, 220, 6), rect(190, 678, 220, 6), rect(46, 260, 6, 280), rect(548, 260, 6, 280)], c.A), T(c, c.b.text, "yeseva", 400, 400, 130)],
    (c) => [P(move(c.b.motif ? c.mo(0) : ornamentPolys("shanyraq"), CX, 285, 1.95), c.A), T(c, c.b.text, "geologica", 610, 460, 110), P(move(ornamentPolys("kerege"), CX, 712, 0.3).concat(...[-2, -1, 1, 2].map((i) => move(ornamentPolys("kerege"), CX + i * 60, 712, 0.3))), c.B)],
  ],
  streetwear: [
    (c) => { const t = T(c, c.b.text, "geologica", 0, 540, 146), g = t.size * 1.04; return [...[2, 1].map((i) => ({ ...t, y: 400 + i * g, fill: undefined, stroke: c.B, sw: 3 })), ...[-2, -1].map((i) => ({ ...t, y: 400 + i * g, fill: undefined, stroke: c.B, sw: 3 })), { ...t, y: 400 }]; },
    (c) => [T(c, c.b.text, "tektur", 190, 540, 200), P([rect(30, 300, 540, 10)], c.B), P(move(c.mo(1), 165, 490, 1.05), c.A), { t: "text", text: "KOD KZ\nАЛМАТЫ", font: "tektur", size: 44, x: 440, y: 450, fill: c.A }, { t: "text", text: COORD.replace("  ", "\n"), font: "golos", size: 26, x: 440, y: 555, fill: c.B }],
    (c) => { const t = T(c, c.b.text, "oswald", 400, 740, 300, { rot: -90 }); return [{ ...t, x: 220 }, { ...T(c, `KOD KZ / ${COORD}`, "golos", 400, 700, 34, { rot: -90, fill: c.B }), x: 470 }, P([rect(420, 50, 8, 700)], c.B)]; },
    (c) => [P(Array.from({ length: 9 }, (_, i) => { const y = 130 + i * 38, h = 30 - i * 2.7, half = Math.sqrt(Math.max(0, 190 ** 2 - (y + h / 2 - 300) ** 2)); return rect(CX - half, y, half * 2, h); }), c.B), T(c, c.b.text, "rubik", 590, 540, 170), { ...T(c, COORD, "golos", 710, 360, 30), fill: c.A }],
    (c) => { const t = c.b.text; return [P(ring(CX, 400, 285, 10), c.B), ...[0, 1, 2, 3, 4].map((i) => T(c, t, "tektur", 230 + i * 85, [380, 470, 500, 470, 380][i], 82, i === 2 ? { fill: c.B } : {}))]; },
  ],
  minimalism: [
    (c) => [P(move(c.mo(0), CX, 300, 0.7), c.A), { t: "text", text: c.b.text.toLowerCase(), font: "golos", size: 30, x: CX, y: 430, fill: c.A, spacing: 200 }],
    (c) => [P(ring(CX, 330, 130, 4), c.A), P([disc(CX + 130 * Math.cos(-0.8), 330 + 130 * Math.sin(-0.8), 15)], c.B)],
    (c) => [{ t: "text", text: c.b.text, font: "montserrat", size: Math.min(46, 24000 / c.m("montserrat", c.b.text)), x: 440, y: 130, fill: c.A }, P([rect(440 - 16, 172, 32, 5)], c.B)],
    (c) => c.b.scene && c.b.scene !== "mountain" ? scene(c, 330, 110) : [{ t: "path", d: "M110 440L230 270L290 345L360 220L490 440", stroke: c.A, sw: 6 }, P([disc(440, 235, 17)], c.B)],
    (c) => { const k = Math.floor(c.r() * 25), at = (i: number): Pt => [180 + (i % 5) * 60, 260 + Math.floor(i / 5) * 60]; return [P(Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== k).map((i) => disc(...at(i), 8, false, 24)), c.A), P(move(c.mo(1), ...at(k), 0.24), c.B)]; },
  ],
  typography: [
    (c) => { let y = 90; return [1, 0.85, 0.7, 0.56, 0.44, 0.33].map((k, i) => { const t = T(c, c.b.text, "geologica", 0, 550 * k, 165 * k, i % 2 ? { fill: c.B } : {}); y += t.size * 0.5; const o = { ...t, y }; y += t.size * 0.5 + 6; return o; }); },
    (c) => { const w = c.b.text.split(/\s+/), rows = w.length > 1 ? w.slice(0, 4) : (c.b.text.match(/.{1,2}/gu) ?? [c.b.text]).slice(0, 4); const h = 640 / rows.length; return rows.map((s, i) => T(c, s, "rubik", 80 + h * (i + 0.5), 520, h * 1.05, i % 2 ? { fill: c.B } : {})); },
    (c) => { const t = T(c, c.b.text, "montserrat", 400, 530, 230); return [{ ...t, x: CX + 14, y: 414, fill: undefined, stroke: c.B, sw: 4 }, t]; },
    (c) => [{ t: "text", text: [...c.b.text][0], font: "yeseva", size: 620, x: CX, y: 340, fill: c.B }, T(c, c.b.text, "golos", 690, 480, 66)],
    (c) => { const t = T(c, `${c.b.text} ${c.b.text}`, "oswald", 0, 600, 110, { rot: -18 }); return [-2, -1, 0, 1, 2].map((i) => ({ ...t, x: CX + i * 18, y: 400 + i * t.size * 1.12, ...(i % 2 ? { fill: undefined, stroke: c.A, sw: 3 } : i ? {} : { fill: c.B }) })); },
  ],
  geometric: [
    (c) => { const x = CX + (c.r() - 0.5) * 60; return [P([0, 2, 4].flatMap((i) => ring(CX, 400, 260 - i * 45, 26)), c.A), P([1, 3].flatMap((i) => ring(x, 400, 260 - i * 45, 26)).concat([disc(CX, 400, 30)]), c.B)]; },
    (c) => { const a: Poly[] = [], b: Poly[] = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) { const x = 60 + i * 96, y = 112 + j * 96, k = Math.floor(c.r() * 4), q: Pt[] = [[x, y], [x + 96, y], [x + 96, y + 96], [x, y + 96]]; (c.r() < 0.3 ? b : a).push(wind([q[k], q[(k + 1) % 4], q[(k + 2) % 4]])); } return [P(a, c.A), P(b, c.B)]; },
    (c) => { const a: Poly[] = [], b: Poly[] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const s = 120, x = 60 + i * s, y = 100 + j * s, k = Math.floor(c.r() * 4), cx = x + (k % 2) * s, cy = y + (k > 1 ? s : 0), a0 = [0, 90, 270, 180][k]; (c.r() < 0.35 ? b : a).push(wind([[cx, cy], ...arc(cx, cy, s, a0, a0 + 90, 24)])); } return [P(a, c.A), P(b, c.B)]; },
    (c) => { const a: Poly[] = [], b: Poly[] = []; for (let i = -3; i <= 3; i++) for (let j = -4; j <= 4; j++) { if (Math.abs(i) + Math.abs(j) > 5) continue; const x = CX + i * 76, y = 400 + j * 76, d = Math.abs(i) + Math.abs(j); (d % 2 ? b : a).push(diamond(x, y, 40), diamond(x, y, 40 - 8 - d * 3, 40 - 8 - d * 3, true)); } return [P(a, c.A), P(b, c.B)]; },
    (c) => [P(Array.from({ length: 18 }, (_, i) => { const x = 70 + i * 26, half = Math.sqrt(Math.max(0, 235 ** 2 - (x + 7 - CX) ** 2)); return rect(x, 380 - half, 13, Math.max(1, half * 2)); }), c.A), P([wind([[CX, 330], [520, 660], [80, 660]])], c.B)],
  ],
  modern: [
    (c) => { const blob = (x: number, y: number, r: number) => { const ph = [c.r() * 6, c.r() * 6]; return wind(Array.from({ length: 90 }, (_, i) => { const a = (i / 90) * 2 * Math.PI, k = r * (1 + 0.2 * Math.sin(2 * a + ph[0]) + 0.12 * Math.sin(3 * a + ph[1])); return [x + k * Math.cos(a), y + k * Math.sin(a)] as Pt; })); }; return [P([blob(230, 280, 150), blob(400, 560, 120)], c.B), { t: "path", d: "M" + wave(400, 210, 2 + Math.floor(c.r() * 3), c.r() * 6).map((p) => p.map((n) => Math.round(n)).join(" ")).join("L"), stroke: c.A, sw: 9 }, P([disc(430, 210, 42), disc(150, 590, 26)], c.A)]; },
    (c) => { const leaf = (x: number, y: number, s: number, rot: number) => { const stem: Pt[] = Array.from({ length: 20 }, (_, i) => [0, -100 + i * 11]); const p: Poly[] = [stroke(stem, () => 16)]; for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const len = 78 - Math.abs(i - 2) * 14; p.push(...move([wind(Array.from({ length: 30 }, (_, n) => { const a = (n / 30) * 2 * Math.PI; return [len / 2 + (len / 2) * Math.cos(a), 13 * Math.sin(a)] as Pt; }))], 0, -78 + i * 38, 1, k > 0 ? -28 : 208)); } return move(p, x, y, s, rot); }; return [P(leaf(200, 260, 1.5, -18 + c.r() * 12), c.A), P(leaf(420, 520, 1.6, 20 + c.r() * 20), c.B), P([disc(430, 210, 66), disc(170, 580, 46)], c.A)]; },
    (c) => { const ph = c.r() * 6; const l = Array.from({ length: 22 }, (_, i) => stroke(wave(130 + i * 26, 44 * Math.sin((i / 21) * Math.PI), 3, ph + i * 0.12, 50, 550), () => 9)); return [P(l.filter((_, i) => i % 5 !== 2), c.A), P(l.filter((_, i) => i % 5 === 2), c.B)]; },
    (c) => { const s = ornamentPolys("synar"), a: Poly[] = [], b: Poly[] = []; for (let i = 0; i < 7; i++) (i % 3 === 1 ? b : a).push(...move(s, 120 + (i % 3) * 180 + (c.r() - 0.5) * 50, 170 + Math.floor(i / 3) * 215 + (c.r() - 0.5) * 40, 0.5 + c.r() * 0.3, c.r() * 360)); return [P(b, c.B), P(a, c.A)]; },
    (c) => { const q = (n: number) => Array.from({ length: n }, () => move([rect(-(60 + c.r() * 120), -(9 + c.r() * 32), 2 * (60 + c.r() * 110), 2 * (9 + c.r() * 26))], 130 + c.r() * 340, 160 + c.r() * 480, 1, -38 + c.r() * 18)).flat(); return [P(q(4), c.B), P([...q(5), disc(180 + c.r() * 240, 220 + c.r() * 120, 62)], c.A)]; },
  ],
};

export type Design = { slot: number; category: Category; variant: number; spec: Spec };
export function makeDesign(brief: Brief, slot: number, seed: number, measure: Measure): Design {
  const category = CATEGORIES[Math.floor(slot / 5)], variant = slot % 5;
  const r = rng(seed * 7919 + slot * 104729 + hash(brief.text + brief.inks.join()));
  const swap = r() < 0.3, [i0, i1] = brief.inks, off = Math.floor(r() * MOTIFS.length);
  const ctx: Ctx = { r, b: brief, A: swap ? i1 : i0, B: swap ? i0 : i1, m: measure, mo: (i = 0) => ornamentPolys(brief.motif ?? MOTIFS[(off + i) % MOTIFS.length]) };
  let spec = LAYOUTS[category][variant](ctx);
  if (brief.scene && ((category === "streetwear" && variant === 3) || (category === "modern" && variant === 0)))
    spec = [...scene(ctx, 320, 200), T(ctx, brief.text, "rubik", 640, 520, 130)];
  return { slot, category, variant, spec };
}
export const makeDesigns = (brief: Brief, seed: number, m: Measure) => Array.from({ length: 30 }, (_, i) => makeDesign(brief, i, seed, m));

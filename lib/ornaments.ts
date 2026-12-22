import { bar, diamond, disc, move, ring, stroke, toPath, wind, type Poly, type Pt } from "./geometry";

/**
 * Traditional Kazakh motifs constructed from geometry (nothing is copied from existing artwork).
 * Each motif lives in roughly a 200×200 box centred on 0,0.
 */
type Curl = { cx: number; cy: number; R: number; r: number; turns: number; dir: 1 | -1; w0: number; w1: number; from: Pt };
/** One horn: a stem that enters at the left edge of a spiral and rolls inward to a round tip. */
function curl({ cx, cy, R, r, turns, dir, w0, w1, from }: Curl): Poly[] {
  const c: Pt[] = [], n = 96, start: Pt = [cx - R, cy];
  for (let i = 0; i < 12; i++) c.push([from[0] + ((start[0] - from[0]) * i) / 12, from[1] + ((start[1] - from[1]) * i) / 12]);
  for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI + dir * t * turns * 2 * Math.PI, q = R + (r - R) * t; c.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]); }
  return [stroke(c, (t) => w0 + (w1 - w0) * t), disc(...c[c.length - 1], w1 * 0.78, false, 28)];
}
const mirrored = (p: Poly[]) => [...p, ...move(p, 0, 0, 1, 0, true)];
const spin = (p: Poly[], n: number) => Array.from({ length: n }, (_, i) => move(p, 0, 0, 1, (360 / n) * i)).flat();
const tri = (a: Pt, b: Pt, c: Pt, hole = false) => wind([a, b, c], hole);

/** Ram's horns: rise along the axis, roll outward, curl back under themselves. */
const pair = (): Poly[] => mirrored(curl({ cx: 55, cy: -34, R: 50, r: 9, turns: 1.42, dir: 1, w0: 20, w1: 13, from: [5, 88] }));
const koshkar = (): Poly[] => [
  ...pair(),
  ...mirrored(curl({ cx: 42, cy: 46, R: 35, r: 9, turns: 1.05, dir: -1, w0: 14, w1: 11, from: [7, 20] })),
  diamond(0, -76, 11, 17), diamond(0, 100, 24, 18), diamond(0, 100, 9, 7, true),
];
const tortqulaq = (): Poly[] => [
  ...spin(move(pair(), 0, -61, 0.47), 4), diamond(0, 0, 27), diamond(0, 0, 15, 15, true), diamond(0, 0, 7),
  ...spin([tri([-7, -100], [7, -100], [0, -114])], 4),
];
const synar = (): Poly[] => {
  const h = [...curl({ cx: 46, cy: -44, R: 46, r: 9, turns: 1.4, dir: 1, w0: 23, w1: 14, from: [0, 4] }), ...curl({ cx: -30, cy: -18, R: 24, r: 7, turns: 0.95, dir: -1, w0: 12, w1: 9, from: [-54, -40] })];
  return [...h, ...move(h, 0, 0, 1, 180), diamond(0, 0, 21), diamond(0, 0, 8, 8, true)];
};
/** Crown of the yurt seen from inside: rim, crossed bars, and the uyq poles leaving it. */
const shanyraq = (): Poly[] => {
  const p: Poly[] = [...ring(0, 0, 74, 13), ...ring(0, 0, 55, 3)];
  for (const a of [45, 135]) for (const k of [-13, 0, 13]) p.push(...move([bar([k, -Math.sqrt(66 ** 2 - k * k)], [k, Math.sqrt(66 ** 2 - k * k)], 6)], 0, 0, 1, a));
  p.push(...spin([wind([[-3.4, -78], [3.4, -78], [5.4, -104], [-5.4, -104]])], 24), ...ring(0, 0, 114, 5));
  return p;
};
const kerege = (): Poly[] => {
  const p: Poly[] = [];
  for (let x = -80; x <= 80; x += 40) for (let y = -80; y <= 80; y += 40) p.push(diamond(x, y, 23), diamond(x, y, 14, 14, true), diamond(x, y, 6));
  return p;
};
const zholaq = (): Poly[] => {
  const p: Poly[] = [];
  for (const y of [-58, 58]) p.push(bar([-150, y], [150, y], 5));
  for (let x = -142.5; x <= 143; x += 14.25) p.push(tri([x - 5.5, -52], [x + 5.5, -52], [x, -42]), tri([x - 5.5, 52], [x + 5.5, 52], [x, 42]));
  for (let i = -2; i <= 2; i++) p.push(...move(pair(), i * 57, i % 2 ? -6 : 6, 0.34, i % 2 ? 180 : 0));
  return p;
};
const tumar = (): Poly[] => [
  tri([0, -104], [112, 70], [-112, 70]), tri([0, -80], [91, 59], [-91, 59], true),
  tri([0, -68], [80, 53], [-80, 53]), tri([0, -61], [72, 49], [-72, 49], true),
  ...move(pair(), 0, 14, 0.42), diamond(0, -34, 7, 9),
  ...[-84, -56, -28, 0, 28, 56, 84].flatMap((x, i) => { const l = i % 2 ? 98 : 88; return [bar([x, 68], [x, l], 3.6), diamond(x, l + 6, 6, 9)]; }),
];
const petal = (y: number, l: number, w: number): Poly => wind(Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * 2 * Math.PI; return [w * Math.sin(t) * (1 - 0.3 * Math.cos(t)), y - l * Math.cos(t)] as Pt; }));
const gul = (): Poly[] => [
  ...spin([petal(-62, 38, 21), wind([...petal(-60, 24, 9)], true)], 8), ...move(spin([diamond(0, -104, 6, 10)], 8), 0, 0, 1, 22.5),
  ...ring(0, 0, 25, 6), disc(0, 0, 10),
];
const tuyetaban = (): Poly[] => [
  diamond(0, 0, 112), diamond(0, 0, 98, 98, true), diamond(0, 0, 90), diamond(0, 0, 85, 85, true),
  ...spin(move(pair(), 0, -33, 0.33), 4), diamond(0, 0, 12), ...spin([diamond(0, -124, 7, 9)], 4),
];
/** Eagle: feathers fanned from the shoulder, body and tail. */
const qyran = (): Poly[] => {
  const wing: Poly[] = [];
  for (let i = 0; i < 9; i++) {
    const t = i / 8, a = ((-28 + t * 92) * Math.PI) / 180, l = 122 - t * 58, x0 = 9, y0 = -32 + t * 34;
    const c: Pt[] = Array.from({ length: 24 }, (_, k) => { const u = k / 23; return [x0 + Math.cos(a) * l * u, y0 + Math.sin(a) * l * u - Math.sin(Math.PI * u) * (20 - t * 12)]; });
    wing.push(stroke(c, (u) => 2 + 10.5 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)) ** 0.7));
  }
  const tail = [-2, -1, 0, 1, 2].map((k) => stroke([[k * 3, 30], [k * 9, 62], [k * 16, 96 - Math.abs(k) * 7]], (u) => 5 + 8 * u));
  return [...mirrored(wing), ...tail, wind([[0, -66], [13, -46], [16, 4], [0, 46], [-16, 4], [-13, -46]]), disc(0, -64, 13), tri([6, -74], [27, -62], [8, -55])];
};

const build = { koshkar, tortqulaq, synar, shanyraq, kerege, zholaq, tumar, gul, tuyetaban, qyran };
export type OrnamentId = keyof typeof build;
export const ORNAMENTS: { id: OrnamentId; kk: string; ru: string }[] = [
  { id: "koshkar", kk: "Қошқар мүйіз", ru: "Бараний рог" },
  { id: "tortqulaq", kk: "Төрт құлақ", ru: "Четыре уха" },
  { id: "synar", kk: "Сыңар мүйіз", ru: "Один рог" },
  { id: "shanyraq", kk: "Шаңырақ", ru: "Шанырак" },
  { id: "kerege", kk: "Кереге", ru: "Решётка кереге" },
  { id: "zholaq", kk: "Жолақ ою", ru: "Орнамент-лента" },
  { id: "tumar", kk: "Тұмар", ru: "Тумар" },
  { id: "gul", kk: "Гүл", ru: "Цветок" },
  { id: "tuyetaban", kk: "Түйетабан", ru: "Верблюжий след" },
  { id: "qyran", kk: "Қыран", ru: "Беркут" },
];
const cache = new Map<string, Poly[]>();
export const ornamentPolys = (id: OrnamentId) => cache.get(id) ?? (cache.set(id, build[id]()), cache.get(id)!);
export const ornamentPath = (id: OrnamentId) => toPath(ornamentPolys(id));

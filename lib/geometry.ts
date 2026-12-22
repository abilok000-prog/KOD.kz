export type Pt = [number, number];
export type Poly = Pt[];

const area = (p: Poly) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0);
/** Same winding everywhere, so overlapping parts merge under the non-zero fill rule; `hole` flips it to cut out. */
export const wind = (p: Poly, hole = false): Poly => (area(p) > 0 === hole ? [...p].reverse() : p);
export const move = (ps: Poly[], x: number, y: number, s = 1, deg = 0, flipX = false): Poly[] => {
  const c = Math.cos((deg * Math.PI) / 180) * s, n = Math.sin((deg * Math.PI) / 180) * s;
  return ps.map((p) => {
    const holeSign = area(p) < 0;
    return wind(p.map(([a, b]) => { const q = flipX ? -a : a; return [x + q * c - b * n, y + q * n + b * c] as Pt; }), holeSign);
  });
};
const r1 = (n: number) => Math.round(n * 10) / 10;
export const toPath = (ps: Poly[]) => ps.map((p) => "M" + p.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L") + "Z").join("");

export const rect = (x: number, y: number, w: number, h: number): Poly => wind([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
export const disc = (x: number, y: number, r: number, hole = false, n = 144): Poly =>
  wind(Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)] as Pt), hole);
export const ring = (x: number, y: number, r: number, w: number): Poly[] => [disc(x, y, r), disc(x, y, r - w, true)];
export const diamond = (x: number, y: number, rx: number, ry = rx, hole = false): Poly => wind([[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], hole);
/** Thick polyline; `width(t)` gives the stroke width along it. */
export function stroke(c: Poly, width: (t: number) => number): Poly {
  const L: Poly = [], R: Poly = [];
  c.forEach(([x, y], i) => {
    const [ax, ay] = c[Math.max(0, i - 1)], [bx, by] = c[Math.min(c.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, by - ay) || 1, w = width(i / (c.length - 1)) / 2;
    const nx = (-(by - ay) / l) * w, ny = ((bx - ax) / l) * w;
    L.push([x + nx, y + ny]); R.push([x - nx, y - ny]);
  });
  return wind([...L, ...R.reverse()]);
}
export const bar = (a: Pt, b: Pt, w: number): Poly => stroke([a, b], () => w);

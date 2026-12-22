import { DESIGN_W } from "./catalog";
import { move, toPath } from "./geometry";
import { ornamentPolys, type OrnamentId } from "./ornaments";
import type { Spec } from "./designs";

/** The hero preview and the design it hands to the studio come from the same numbers. */
export function heroSpec(raw: string, motif: OrnamentId | null, ink: string, accent: string): Spec {
  const words = raw.trim().split(/\s+/).filter(Boolean), lines: string[] = [];
  for (const w of words) { const l = lines.at(-1); if (l && (l + w).length < 7) lines[lines.length - 1] = `${l} ${w}`; else lines.push(w); }
  const spec: Spec = [];
  let y = 60;
  if (motif) { spec.push({ t: "path", d: toPath(move(ornamentPolys(motif), DESIGN_W / 2, 205, 1.45)), fill: accent }); y = 395; }
  const room = 760 - y;
  const sizes = lines.map((l) => Math.min(190, 760 / Math.max(2.4, [...l].length), room / lines.length / 0.98));
  if (!motif) y = 400 - sizes.reduce((s, n) => s + n * 0.98, 0) / 2;
  lines.forEach((l, i) => { const s = Math.round(sizes[i]); spec.push({ t: "text", text: l, font: "geologica", size: s, x: DESIGN_W / 2, y: Math.round(y + s * 0.49), fill: ink }); y += s * 0.98; });
  return spec;
}

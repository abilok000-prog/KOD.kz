import { ornamentPath, type OrnamentId } from "@/lib/ornaments";
import type { Spec } from "@/lib/designs";
import { fontById } from "@/lib/fonts";

export function Ornament({ id, className, fill = "currentColor" }: { id: OrnamentId; className?: string; fill?: string }) {
  return <svg viewBox="-135 -135 270 270" className={className} aria-hidden><path d={ornamentPath(id)} fill={fill} /></svg>;
}
/** Seamless ornament ribbon that slowly drifts. */
export function OrnamentBand({ className = "", uid }: { className?: string; uid: string }) {
  return (
    <div className={`overflow-hidden ${className}`} aria-hidden>
      <svg className="drift block h-16 w-[4560px] sm:h-20 sm:w-[5700px]" viewBox="0 0 9120 128" preserveAspectRatio="xMinYMid slice">
        <defs><pattern id={uid} width="114" height="128" patternUnits="userSpaceOnUse" viewBox="-57 -64 114 128"><path d={ornamentPath("zholaq")} fill="currentColor" /></pattern></defs>
        <rect width="9120" height="128" fill={`url(#${uid})`} />
      </svg>
    </div>
  );
}
/** Server-renderable picture of a template design. The studio redraws the same spec with Fabric. */
export function SpecArt({ spec }: { spec: Spec }) {
  return (
    <svg viewBox="0 0 600 800" aria-hidden>
      {spec.map((i, n) => i.t === "path"
        ? <path key={n} d={i.d} fill={i.fill ?? "none"} stroke={i.stroke} strokeWidth={i.sw} strokeLinecap="round" strokeLinejoin="round" />
        : <text key={n} transform={`translate(${i.x} ${i.y}) rotate(${i.rot ?? 0})`} textAnchor="middle" fontFamily={`"${fontById(i.font).family}"`} fontWeight={fontById(i.font).weight} fontSize={i.size} fill={i.fill ?? "none"} stroke={i.stroke} strokeWidth={i.sw}>
            {i.text.split("\n").map((l, k, all) => <tspan key={k} x="0" y={i.size * (0.34 + (k - (all.length - 1) / 2) * 1.18)}>{l}</tspan>)}
          </text>)}
    </svg>
  );
}

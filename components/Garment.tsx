import type { CSSProperties, ReactNode } from "react";
import { COLORS, PRODUCTS, shadeUrl, type ColorId, type ProductId, type Side } from "@/lib/catalog";

/** Flat colour, then the design, then the fabric folds on top, so the print sits in the cloth. */
export function Garment({ product, color, side = "front", children, className = "", eager, label }: { product: ProductId; color: ColorId; side?: Side; children?: ReactNode; className?: string; eager?: boolean; label?: string }) {
  const p = PRODUCTS[product], a = p.area[side];
  const box: CSSProperties = { left: `${a.x / 12}%`, top: `${a.y / 12}%`, width: `${a.w / 12}%`, height: `${a.h / 12}%` };
  return (
    <div className={`garment ${className}`} role={label ? "img" : undefined} aria-label={label}>
      <svg className="cloth" viewBox="0 0 1200 1200" aria-hidden><path d={p.shape} fill={COLORS[color].hex} /></svg>
      {children && <div className="art" style={box}>{children}</div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shadeUrl(product, side)} alt="" width={1200} height={1200} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} decoding="async" draggable={false} />
    </div>
  );
}

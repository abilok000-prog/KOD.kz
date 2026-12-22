import shapes from "./garments.json";

export type ProductId = "tee" | "hoodie" | "tote";
export type Side = "front" | "back";
export type ColorId = "black" | "white" | "violet" | "grey" | "natural";
export const SIDES: Side[] = ["front", "back"];
export const PRODUCT_IDS: ProductId[] = ["tee", "hoodie", "tote"];

export const COLORS: Record<ColorId, { hex: string; kk: string; ru: string }> = {
  black: { hex: "#17161b", kk: "Қара", ru: "Чёрный" },
  white: { hex: "#f4f4f6", kk: "Ақ", ru: "Белый" },
  violet: { hex: "#5b21e6", kk: "Күлгін", ru: "Фиолетовый" },
  grey: { hex: "#a5a4ac", kk: "Сұр", ru: "Серый" },
  natural: { hex: "#e9e2d0", kk: "Табиғи", ru: "Натуральный" },
};

/** Print area on the 1200×1200 mockup (always 3:4) and its real size in centimetres. */
export type PrintArea = { x: number; y: number; w: number; h: number; cmW: number; cmH: number };
export type Product = {
  id: ProductId;
  kk: string;
  ru: string;
  defaultPrice: number | null;
  colors: ColorId[];
  sizes: string[];
  shape: string;
  area: Record<Side, PrintArea>;
};

export const PRODUCTS: Record<ProductId, Product> = {
  tee: {
    id: "tee", kk: "Футболка", ru: "Футболка", defaultPrice: 9000,
    colors: ["black", "white", "violet", "grey"], sizes: ["S", "M", "L", "XL", "XXL"], shape: shapes.tee,
    area: {
      front: { x: 432, y: 296, w: 336, h: 448, cmW: 30, cmH: 40 },
      back: { x: 432, y: 236, w: 336, h: 448, cmW: 30, cmH: 40 },
    },
  },
  hoodie: {
    id: "hoodie", kk: "Худи", ru: "Худи", defaultPrice: 15000,
    colors: ["black", "white", "violet", "grey"], sizes: ["S", "M", "L", "XL", "XXL"], shape: shapes.hoodie,
    area: {
      front: { x: 474, y: 394, w: 252, h: 336, cmW: 24, cmH: 32 },
      back: { x: 444, y: 376, w: 312, h: 416, cmW: 30, cmH: 40 },
    },
  },
  tote: {
    id: "tote", kk: "Шоппер", ru: "Шоппер", defaultPrice: null,
    colors: ["natural", "black"], sizes: ["38×42"], shape: shapes.tote,
    area: {
      front: { x: 411, y: 536, w: 378, h: 504, cmW: 27, cmH: 36 },
      back: { x: 411, y: 536, w: 378, h: 504, cmW: 27, cmH: 36 },
    },
  },
};

/** Logical design space shared by every garment, so a design survives a change of product or colour. */
export const DESIGN_W = 600;
export const DESIGN_H = 800;
export const PRINT_DPI = 300;
export const MAX_QTY = 100;

export function printSize(product: ProductId, side: Side) {
  const a = PRODUCTS[product].area[side];
  return { width: Math.round((a.cmW / 2.54) * PRINT_DPI), height: Math.round((a.cmH / 2.54) * PRINT_DPI) };
}
export const isProduct = (v: unknown): v is ProductId => typeof v === "string" && v in PRODUCTS;
export const formatPrice = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")}\u00a0₸`;
export const shadeUrl = (p: ProductId, s: Side) => `/garments/${p}-${s}.webp`;
export const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140;
};

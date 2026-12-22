import { describe, expect, it } from "vitest";
import { findProtected } from "@/lib/brand-guard";
import { PRODUCTS, formatPrice, printSize } from "@/lib/catalog";
import { makeDesigns, parseBrief, type Measure } from "@/lib/designs";
import { DICT } from "@/lib/i18n";
import { ORNAMENTS, ornamentPath } from "@/lib/ornaments";
import { withDpi } from "@/lib/png";
import { normalizePhone, orderMessage, whatsappUrl } from "@/lib/whatsapp";

const m: Measure = (_, t) => [...t].length * 70;
describe("prompt", () => {
  it("reads garment, colours and quoted text", () => {
    expect(parseBrief("Қазақи оюы бар қара футболка, минималистік стиль")).toMatchObject({ product: "tee", garment: "black", categories: ["kazakh", "minimalism"] });
    expect(parseBrief("Ақ худи, таулар, алтын түс, «ТАУЛАР ШАҚЫРАДЫ»")).toMatchObject({ product: "hoodie", garment: "white", scene: "mountain", text: "ТАУЛАР ШАҚЫРАДЫ", inks: ["#d5a53a", "#111014"] });
    expect(parseBrief("Шоппер, шанырак, красный и чёрный")).toMatchObject({ product: "tote", garment: "natural", motif: "shanyraq" });
    expect(parseBrief("Фиолетовая футболка, беркут")).toMatchObject({ garment: "violet", motif: "qyran" });
  });
  it("makes 30 different designs with finite geometry, none in the garment colour", () => {
    for (const p of ["қара футболка", "ақ худи күлгін", "фиолетовая футболка", "шоппер", "сұр футболка ай"]) {
      const b = parseBrief(p), d = makeDesigns(b, 3, m), hex = PRODUCTS[b.product] && { black: "#111014", white: "#ffffff", violet: "#6d35f5", grey: "#a5a4ac", natural: "" }[b.garment];
      expect(d).toHaveLength(30); expect(new Set(d.map((x) => JSON.stringify(x.spec))).size).toBe(30);
      expect(JSON.stringify(d)).not.toMatch(/NaN|Infinity|null/); expect(b.inks).not.toContain(hex); expect(new Set(b.inks.slice(0, 2)).size).toBe(2);
    }
  });
  it("draws every ornament", () => { for (const o of ORNAMENTS) expect(ornamentPath(o.id)).toMatch(/^M[-\d. LMZ]+Z$/); });
});
describe("brand guard", () => {
  it("blocks brands in Latin and inflected Cyrillic", () => { for (const s of ["Nike футболка", "найктың логосы", "Mickey  Mouse", "Гарри Поттер", "ADIDAS", "Губка Боб"]) expect(findProtected(s), s).toBeTruthy(); });
  it("lets ordinary words through", () => { for (const s of ["Snike", "дала", "марал", "ҚАЗАҚША КОД", "Алматы тауы", "supremely", "Алматы – менің қалам", "саябақ"]) expect(findProtected(s), s).toBeNull(); });
});
describe("order", () => {
  it("normalises Kazakhstan phones", () => { for (const p of ["8 707 123 45 67", "+7 (707) 123-45-67", "7071234567"]) expect(normalizePhone(p)).toBe("+77071234567"); for (const p of ["123", "+1 202 555 0100", "8 495 123 45 67"]) expect(normalizePhone(p)).toBeNull(); });
  it("puts every detail in the WhatsApp text", () => {
    const text = orderMessage({ id: 1001, lang: "kk", name: "Айдана", phone: "+77071234567", comment: "Тез керек", total: 27000, hasUnpriced: true, url: "https://x/kk/order/1001?k=a", lines: [
      { product: "tee", color: "black", size: "L", qty: 3, unitPrice: 9000, sides: ["front", "back"], texts: ["ДАЛА"] }, { product: "tote", color: "natural", size: "38×42", qty: 1, unitPrice: null, sides: [], texts: [] }] });
    for (const s of ["№ 1001", "Футболка", "Қара", "L", "3 дана", formatPrice(27000), "алды, арты", "ДАЛА", "Шоппер", "келісіледі", "Айдана", "+77071234567", "Тез керек", "https://x/kk/order/1001?k=a"]) expect(text).toContain(s);
    expect(decodeURIComponent(new URL(whatsappUrl("+7 700 000 00 00", text)).searchParams.get("text")!)).toBe(text);
  });
});
it("print files stay under the 16.7 MP canvas limit of iPhones", () => { for (const p of Object.values(PRODUCTS)) for (const s of ["front", "back"] as const) { const z = printSize(p.id, s); expect(z.width * z.height).toBeLessThanOrEqual(4096 * 4096); expect(Math.abs(p.area[s].w / p.area[s].h - 0.75)).toBeLessThan(0.002); expect(Math.abs(z.width / z.height - 0.75)).toBeLessThan(0.002); } });
it("writes 300 dpi into the PNG", async () => {
  const sharp = (await import("sharp")).default, src = await sharp({ create: { width: 10, height: 10, channels: 4, background: "#0000" } }).png().toBuffer();
  const meta = await sharp(Buffer.concat(withDpi(new Uint8Array(src), 300))).metadata(); expect(meta.density).toBe(300); expect(meta.width).toBe(10);
});
it("both languages have the same keys", () => { const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [p + k])); expect(keys(DICT.ru)).toEqual(keys(DICT.kk)); });

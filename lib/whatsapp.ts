import { COLORS, PRODUCTS, formatPrice, type ColorId, type ProductId } from "./catalog";

export type OrderLine = { product: ProductId; color: ColorId; size: string; qty: number; unitPrice: number | null; sides: ("front" | "back")[]; texts: string[] };
export type OrderInfo = { id: number; lang: "kk" | "ru"; name: string; phone: string; comment: string; total: number; hasUnpriced: boolean; lines: OrderLine[]; url: string };

const L = {
  kk: { hi: "Сәлеметсіз бе! KOD KZ сайтынан тапсырыс", item: "Өнім", color: "Түсі", size: "Өлшемі", qty: "Саны", pcs: "дана", price: "Бағасы", tbd: "келісіледі", design: "Дизайн", front: "алды", back: "арты", none: "баспасыз", text: "Мәтін", total: "Барлығы", plus: "+ бағасы келісілетін өнім", name: "Аты", phone: "Телефон", note: "Түсініктеме", files: "Макет пен баспа файлдары" },
  ru: { hi: "Здравствуйте! Заказ с сайта KOD KZ", item: "Товар", color: "Цвет", size: "Размер", qty: "Количество", pcs: "шт.", price: "Цена", tbd: "по согласованию", design: "Дизайн", front: "спереди", back: "сзади", none: "без печати", text: "Текст", total: "Итого", plus: "+ товар с ценой по согласованию", name: "Имя", phone: "Телефон", note: "Комментарий", files: "Макет и файлы для печати" },
};
export function orderMessage(o: OrderInfo): string {
  const t = L[o.lang], out = [`${t.hi} № ${o.id}`, ""];
  o.lines.forEach((l, i) => {
    out.push(`${i + 1}. ${t.item}: ${PRODUCTS[l.product][o.lang]}`, `${t.color}: ${COLORS[l.color][o.lang]}`, `${t.size}: ${l.size}`, `${t.qty}: ${l.qty} ${t.pcs}`,
      `${t.price}: ${l.unitPrice === null ? t.tbd : l.qty > 1 ? `${formatPrice(l.unitPrice)} × ${l.qty} = ${formatPrice(l.unitPrice * l.qty)}` : formatPrice(l.unitPrice)}`,
      `${t.design}: ${l.sides.length ? l.sides.map((s) => t[s]).join(", ") : t.none}`);
    if (l.texts.length) { const s = l.texts.join(" / "); out.push(`${t.text}: ${s.length > 160 ? s.slice(0, 159) + "…" : s}`); }
    out.push("");
  });
  out.push(`${t.total}: ${formatPrice(o.total)}${o.hasUnpriced ? ` ${t.plus}` : ""}`, "", `${t.name}: ${o.name}`, `${t.phone}: ${o.phone}`);
  if (o.comment) out.push(`${t.note}: ${o.comment}`);
  out.push("", `${t.files}: ${o.url}`);
  return out.join("\n");
}
export const whatsappUrl = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

/** Kazakhstan mobile: 8 707…, +7 (707)…, 707… → +7707XXXXXXX. Returns null when it is not one. */
export function normalizePhone(v: string): string | null {
  const d = v.replace(/\D/g, ""), n = d.length === 10 ? "7" + d : d.length === 11 && d[0] === "8" ? "7" + d.slice(1) : d;
  return /^7[67]\d{9}$/.test(n) ? "+" + n : null;
}

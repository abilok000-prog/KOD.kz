import { COLORS, PRODUCTS, PRODUCT_IDS, formatPrice } from "@/lib/catalog";
import { hasDb } from "@/lib/server/db";
import { loadOrders } from "@/lib/server/orders";
import { getPrices } from "@/lib/server/products";
import { adminReady, isAdmin } from "@/lib/server/session";
import { login, logout, savePrices, setStatus } from "./actions";
import { STATUSES } from "./statuses";

export const dynamic = "force-dynamic";
const ERR: Record<string, string> = { wrong: "Құпиясөз қате.", limit: "Әрекет тым көп. 15 минуттан кейін қайта көр.", price: "Баға тек цифрдан тұруы керек." };
export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const { e, ok } = await searchParams, error = typeof e === "string" ? ERR[e] : undefined;
  if (!hasDb() || !adminReady()) return <main className="wrap max-w-[640px] py-20"><h1 className="text-[44px]">Әкімші беті өшірулі</h1><p className="mt-5 text-[17px] leading-relaxed">Сервер айнымалыларын толтыр: DATABASE_URL, ADMIN_PASSWORD (кемінде 12 таңба), SESSION_SECRET (кемінде 32 таңба).</p></main>;
  if (!(await isAdmin())) return (
    <main className="wrap grid min-h-dvh max-w-[460px] content-center"><h1 className="text-[52px]">KOD KZ</h1>
      <form action={login} className="mt-6 grid gap-4"><label className="label">Құпиясөз<input className="field mt-2" type="password" name="password" autoComplete="current-password" required autoFocus /></label>{error && <p role="alert" className="alert">{error}</p>}<button className="btn btn-violet">Кіру</button></form></main>);
  const [orders, prices] = await Promise.all([loadOrders({ recent: 100 }), getPrices()]);
  return (
    <main className="wrap py-8">
      <div className="flex items-center justify-between"><h1 className="text-[44px]">Тапсырыстар</h1><form action={logout}><button className="btn btn-line btn-sm">Шығу</button></form></div>
      <form action={savePrices} className="mt-6 flex flex-wrap items-end gap-4 rounded-[22px] bg-white p-5">
        {PRODUCT_IDS.map((id) => <label key={id} className="label w-40">{PRODUCTS[id].kk}, ₸<input name={id} inputMode="numeric" defaultValue={prices[id] ?? ""} placeholder="келісіледі" className="field mt-2 !font-normal" /></label>)}
        <button className="btn btn-violet">Бағаны сақтау</button>
        {error && <p role="alert" className="alert">{error}</p>}{ok && <p role="status" className="pb-3 font-semibold text-[#0b7a43]">Сақталды</p>}
      </form>
      {!orders.length && <p className="mt-10 text-[18px]">Әзірге тапсырыс жоқ.</p>}
      <ul className="mt-5 grid gap-4">{orders.map((o) => <li key={o.id} className="rounded-[22px] bg-white p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2"><h2 className="text-[26px]">№ {o.id}</h2><b>{o.name}</b><a className="underline" href={`https://wa.me/${o.phone.slice(1)}`} target="_blank" rel="noreferrer">{o.phone}</a><span className="note">{o.createdAt.toLocaleString("ru-RU", { timeZone: "Asia/Almaty", dateStyle: "short", timeStyle: "short" })}</span>
          <b className="ml-auto text-[20px]">{formatPrice(o.total)}{o.hasUnpriced && " +"}</b>
          <form action={setStatus} className="flex gap-2"><input type="hidden" name="id" value={o.id} /><select name="status" defaultValue={o.status} key={o.status} aria-label="Күйі" className="chip">{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn btn-line btn-sm">Сақтау</button></form></div>
        {o.comment && <p className="mt-2 text-[15px]">{o.comment}</p>}
        <ul className="mt-4 grid gap-4 border-t border-line pt-4">{o.lines.map((l, i) => <li key={i} className="flex flex-wrap items-center gap-4"><p className="w-56 text-[15px] leading-relaxed"><b>{PRODUCTS[l.product].kk}</b><br />{COLORS[l.color].kk}, {l.size}, {l.qty} дана</p>
          {l.files.map((f) => <a key={f.id} href={`/api/files/${f.id}?download`} className="w-28 text-center text-[13px] font-medium hover:text-violet">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/files/${f.id}`} alt="" loading="lazy" className={`aspect-square w-full rounded-xl object-contain ${f.kind === "print" ? "bg-[#7f789a]" : "bg-mist"}`} />{f.kind === "print" ? "Баспа PNG" : "Макет"}, {f.side === "front" ? "алды" : "арты"}</a>)}</li>)}</ul>
      </li>)}</ul>
    </main>
  );
}

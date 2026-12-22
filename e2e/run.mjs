/**
 * Whole-site check in a real browser against a throwaway database and a stand-in for the OpenAI API.
 *   npm run build && TEST_DATABASE_URL=postgresql://…/kod_test npm run test:e2e
 * Needs Playwright with Chromium available to Node (npx playwright install chromium).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import pg from "pg";
import sharp from "sharp";
const { chromium } = createRequire(import.meta.url)("playwright");

const DB = process.env.TEST_DATABASE_URL; if (!DB || !/test/.test(new URL(DB).pathname)) throw new Error("TEST_DATABASE_URL must point to a database with 'test' in its name");
const PORT = 3100, AI = 4010, URL0 = `http://localhost:${PORT}`, OUT = new URL("./out/", import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const db = new pg.Client({ connectionString: DB }); await db.connect();
await db.query("drop schema public cascade; create schema public;"); await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));

const aiCalls = []; let failOnce = true;
const ai = createServer((q, r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", async () => {
  const j = JSON.parse(b); aiCalls.push({ ...j, auth: q.headers.authorization });
  if (failOnce && /circular badge/.test(j.prompt)) { failOnce = false; r.writeHead(400, { "content-type": "application/json" }); return r.end(JSON.stringify({ error: { code: "invalid_value", message: "test failure" } })); }
  const hue = (aiCalls.length * 47) % 360, img = await sharp(Buffer.from(`<svg width="1024" height="1536"><circle cx="512" cy="768" r="${200 + (aiCalls.length % 9) * 25}" fill="hsl(${hue} 90% 60%)"/></svg>`)).png().toBuffer();
  r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify({ data: [{ b64_json: img.toString("base64") }] })); }); }).listen(AI);
const srv = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, DATABASE_URL: DB, OPENAI_API_KEY: "sk-secret-test", OPENAI_BASE_URL: `http://localhost:${AI}/v1`, WHATSAPP_NUMBER: "77000000000", ADMIN_PASSWORD: "local-test-password", SESSION_SECRET: "x".repeat(32), SITE_URL: URL0, CLIENT_IP_HEADER: "x-test-ip" } });
let log = ""; srv.stdout.on("data", (d) => (log += d)); srv.stderr.on("data", (d) => (log += d));
for (let i = 0; i < 60; i++) { if (await fetch(URL0 + "/api/health").then((r) => r.ok).catch(() => false)) break; await new Promise((r) => setTimeout(r, 250)); }

const browser = await chromium.launch(), problems = [];
const watch = (p, n) => { p.on("pageerror", (e) => problems.push(`${n}: ${e.message}`)); p.on("console", (m) => m.type() === "error" && !/status of 4\d\d|status of 50[23]/.test(m.text()) && problems.push(`${n}: ${m.text()}`)); };
const step = (s) => console.log("  ✓ " + s);
const layers = (p) => p.evaluate(() => new Promise((ok) => { setTimeout(() => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").get("draft"); q.onsuccess = () => ok(q.result); }; }, 1100); }));

async function mobile() {
  console.log("Mobile, Kazakh: hero → studio → PNG → order → WhatsApp");
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, extraHTTPHeaders: { "x-test-ip": "1.1.1.1" } }), p = await c.newPage(); watch(p, "mobile");
  for (const u of ["/kk", "/ru", "/kk/product/tee", "/kk/ai", "/kk/cart", "/kk/design"]) { await p.goto(URL0 + u); await p.waitForTimeout(300); const o = await p.evaluate(() => { const w = innerWidth; return [document.documentElement.scrollWidth - w, [...document.querySelectorAll("main h1, main form, main form button, main form input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest(".scroll-x") && r.right > w + 1; }).length]; }); assert.deepEqual([Math.max(0, o[0]), o[1]], [0, 0], `cut off at ${u}`); }
  step("no page is wider than the phone");
  await p.goto(URL0 + "/"); assert.match(p.url(), /\/kk$/);
  await p.fill("#hero-word", "ҚҰҢҒІӘҮҺ Өмір"); await p.screenshot({ path: OUT + "hero-mobile.png" });
  await p.click("text=Осы дизайнды жалғастыру"); await p.waitForURL("**/design"); await p.waitForSelector("[role=application] canvas"); await p.waitForTimeout(900);
  let d = await layers(p); assert.equal(d.sides.front.objects.length, 3); assert.equal(d.sides.front.objects[1].text, "ҚҰҢҒІӘҮҺ"); step("hero design opens in the studio");
  await p.screenshot({ path: OUT + "studio-mobile-full.png" });
  const tab = (n) => p.locator("nav[aria-label='Дизайн редакторы'] button", { hasText: n }).click();
  await p.click("button:has-text('Мәтін қосу')"); await p.waitForTimeout(700);
  await p.fill("section textarea", "Тәуелсіз Qazaq ₸"); await p.click("button:has-text('Lobster')"); await p.waitForTimeout(200); await p.click("button[aria-label='#ffc928']"); await p.waitForTimeout(500);
  d = await layers(p); let o = d.sides.front.objects.at(-1); assert.equal(o.text, "Тәуелсіз Qazaq ₸"); assert.equal(o.fontFamily, "Lobster"); assert.equal(o.fill, "#ffc928"); step("text, font and colour change");
  await p.locator("section input[type=range]").nth(0).fill("90"); await p.locator("section input[type=range]").nth(1).fill("-15"); d = await layers(p); o = d.sides.front.objects.at(-1); assert.ok(Math.abs(o.fontSize * o.scaleY - 90) < 1); assert.equal(Math.round((o.angle + 360) % 360), 345); step("size and rotation sliders");
  const box = await p.locator("[role=application]").boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2, cdp = await c.newCDPSession(p);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const y0 = o.top; await touch("touchStart", [[cx, cy]]); for (let i = 1; i <= 8; i++) await touch("touchMove", [[cx + i * 3, cy + i * 11]]); await touch("touchEnd", []);
  d = await layers(p); o = d.sides.front.objects.at(-1); assert.ok(o.top > y0 + 60, `drag ${y0} → ${o.top}`); step("drag with a finger");
  await p.waitForTimeout(100); const s0 = o.scaleX, a0 = o.angle; await touch("touchStart", [[cx - 40, cy], [cx + 40, cy]]); for (let i = 1; i <= 8; i++) await touch("touchMove", [[cx - 40 - i * 5, cy - i * 4], [cx + 40 + i * 5, cy + i * 4]]); await touch("touchEnd", []);
  d = await layers(p); o = d.sides.front.objects.at(-1); assert.ok(o.scaleX > s0 * 1.5 && Math.abs(o.angle - a0) > 10, `pinch ${s0}→${o.scaleX}, ${a0}→${o.angle}`); step("two fingers scale and rotate");
  await p.click("[role=toolbar] [aria-label='Көшірме']"); d = await layers(p); assert.equal(d.sides.front.objects.length, 5); await p.click("[role=toolbar] [aria-label='Өшіру']"); d = await layers(p); assert.equal(d.sides.front.objects.length, 4);
  await p.click("[aria-label='Болдырмау']"); d = await layers(p); assert.equal(d.sides.front.objects.length, 5); await p.click("[aria-label='Қайтару']"); d = await layers(p); assert.equal(d.sides.front.objects.length, 4); step("duplicate, delete, undo, redo");
  await tab("Ою"); await p.click("button[aria-label='Тұмар']"); d = await layers(p); assert.equal(d.sides.front.objects.at(-1).kind, "ornament"); step("ornament");
  const photo = await sharp({ create: { width: 900, height: 700, channels: 3, background: "#1f6bff" } }).jpeg().withExif({ IFD0: { Copyright: "secret-gps" } }).toBuffer();
  await tab("Фото"); await p.setInputFiles("input[type=file]", { name: "a.jpg", mimeType: "image/jpeg", buffer: photo }); await p.waitForSelector("text=/dpi/"); d = await layers(p); o = d.sides.front.objects.at(-1); assert.equal(o.kind, "photo"); assert.ok(!Buffer.from(o.src.split(",")[1], "base64").includes("secret-gps")); step("photo upload, metadata removed");
  await p.click("[role=toolbar] [aria-label='Кішірейту']"); for (let i = 0; i < 12; i++) await p.click("[role=toolbar] [aria-label='Кішірейту']"); await p.screenshot({ path: OUT + "studio-mobile.png" });
  await p.click("text=Арты"); await p.waitForTimeout(300); await tab("Мәтін"); await p.click("button:has-text('Мәтін қосу')"); await p.waitForTimeout(500); await p.fill("section textarea", "АРТЫ"); d = await layers(p); assert.equal(d.sides.front.objects.length, 6); assert.equal(d.sides.back.objects.length, 1); step("front and back are separate");
  const before = JSON.stringify(d.sides); await tab("Киім"); await p.click("section button:has-text('Худи')"); await p.click("section button[aria-label='Күлгін']"); await p.click("section .chip:text-is('XL')"); await p.click("section button[aria-label='Көбейту']"); d = await layers(p);
  assert.equal(JSON.stringify(d.sides), before); assert.deepEqual([d.product, d.color, d.size, d.qty], ["hoodie", "violet", "XL", 2]); step("design survives product and colour change");
  await p.click("[aria-label='PNG жүктеу']");
  const get = async (n) => { const [dl] = await Promise.all([p.waitForEvent("download"), p.locator("dialog .btn-line").nth(n).click()]); const f = OUT + dl.suggestedFilename(); await dl.saveAs(f); await p.waitForTimeout(150); return [f, await sharp(f).metadata()]; };
  const [pf, pm] = await get(0), [, pb] = await get(1), [, mm] = await get(2); assert.deepEqual([pm.width, pm.height, pm.density, pm.hasAlpha], [2835, 3780, 300, true]); assert.deepEqual([pb.width, pb.height], [3543, 4724]); assert.deepEqual([mm.width, mm.height], [1600, 1600]);
  const corner = await sharp(pf).extract({ left: 0, top: 0, width: 4, height: 4 }).raw().toBuffer(); assert.equal(corner[3], 0); const st = await sharp(pf).stats(); assert.ok(st.channels[3].max === 255 && st.channels[3].min === 0); step("PNG: transparent, 300 dpi, exact print size; mockup is a separate file");
  await p.click("dialog [aria-label='Жабу']"); await p.click("header .btn-violet"); await p.waitForSelector("dialog img"); await p.waitForTimeout(600); await p.screenshot({ path: OUT + "review-mobile.png" });
  assert.ok(await p.locator("dialog .btn-violet").isDisabled()); await p.check("dialog input[type=checkbox]"); await p.click("dialog .btn-violet"); await p.waitForURL("**/cart"); step("design must be approved before the cart");
  await p.waitForSelector("text=30 000 ₸"); await p.click("button:has-text('Тапсырыс беру')"); await p.waitForSelector("text=Атыңды жаз"); await p.fill("#f-name", "Айдана"); await p.fill("#f-phone", "8 707 123 45 67"); await p.fill("textarea[name=comment]", "Тест"); await p.check("#f-rights"); await p.screenshot({ path: OUT + "cart-mobile.png", fullPage: true });
  await p.click("button:has-text('Тапсырыс беру')"); await p.waitForURL("**/order/**", { timeout: 40000 }); await p.waitForTimeout(500); await p.screenshot({ path: OUT + "order-mobile.png", fullPage: true });
  const wa = new URL(await p.getAttribute("a[href^='https://wa.me/']", "href")), text = wa.searchParams.get("text"); assert.equal(wa.pathname, "/77000000000"); const no = p.url().match(/order\/(\d+)/)[1]; for (const s of [`№ ${no}`, "Худи", "Күлгін", "XL", "2 дана", "алды, арты", "АРТЫ", "Айдана", "+77071234567", "Тест", p.url()]) assert.ok(text.includes(s), s); step("order saved, WhatsApp message is complete");
  const files = (await db.query("select f.id, f.kind, f.side, f.width from order_files f order by kind, side")).rows; assert.equal(files.length, 4); const k = new URL(p.url()).searchParams.get("k"), id = files[0].id;
  assert.equal((await fetch(`${URL0}/api/files/${id}?k=${k}`)).status, 200); assert.equal((await fetch(`${URL0}/api/files/${id}?k=wrong`)).status, 404); assert.equal((await fetch(`${URL0}/api/files/${id}`)).status, 404); assert.equal((await fetch(`${URL0}/kk/order/${no}?k=wrong`)).status, 404); step("mockup and print stored separately, closed without the key");
  await p.goto(URL0 + "/kk/cart"); await p.waitForSelector("text=Себет бос"); await c.close();
}
async function aiFlow() {
  console.log("Desktop, Russian: AI → studio");
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { "x-test-ip": "2.2.2.2" } }), p = await c.newPage(); watch(p, "ai");
  await p.goto(URL0 + "/ru/ai?prompt=" + encodeURIComponent("Белая футболка, горы")); await p.waitForSelector("text=Готово 29 из 30", { timeout: 40000 }); assert.equal(aiCalls.length, 30);
  assert.ok(aiCalls.every((a) => a.background === "transparent" && a.auth === "Bearer sk-secret-test" && a.prompt.includes("Белая футболка, горы"))); assert.equal(new Set(aiCalls.map((a) => a.prompt)).size, 30); step("30 separate prompts, 5 per style");
  await p.click("button:has-text('Повторить')"); await p.waitForSelector("text=Готово 30 из 30"); step("a failed picture can be retried"); await p.screenshot({ path: OUT + "ai-desktop.png" });
  await p.reload(); await p.waitForSelector("text=Готово 30 из 30"); assert.equal(aiCalls.length, 31); step("paid pictures survive a reload");
  await p.click("button:has-text('Typography')"); assert.equal(await p.locator("main li").count(), 5);
  await p.locator("main li button").first().click(); await p.waitForURL("**/design"); await p.waitForSelector("[role=toolbar]"); const d = await layers(p); assert.equal(d.sides.front.objects[0].kind, "ai"); assert.equal(d.color, "white"); await p.waitForTimeout(500); await p.screenshot({ path: OUT + "studio-desktop.png" }); step("chosen picture opens in the studio");
  const x = d.sides.front.objects[0].left; await p.locator("header h1").evaluate(() => document.activeElement?.blur()); await p.keyboard.press("ArrowRight"); assert.ok((await layers(p)).sides.front.objects[0].left > x); await p.keyboard.press("Delete"); assert.equal((await layers(p)).sides.front, null); await p.keyboard.press("Control+z"); assert.equal((await layers(p)).sides.front.objects.length, 1); step("keyboard");
  await p.goto(URL0 + "/ru/ai"); await p.click("[role=radio]:has-text('Быстрые шаблоны')"); await p.fill("#prompt", "Чёрное худи, беркут, «СТЕПЬ», золотой"); await p.click("form button.btn-white"); await p.waitForSelector("text=Готово 30 из 30"); await p.waitForTimeout(400); await p.screenshot({ path: OUT + "templates-desktop.png", fullPage: true });
  await p.locator("main li button").nth(5).click(); await p.waitForURL("**/design"); await p.waitForTimeout(1200); const e = await layers(p); assert.ok(e.sides.front.objects.some((o) => o.text === "СТЕПЬ")); assert.equal(e.product, "hoodie"); step("templates stay editable");
  await c.close();
}
async function security() {
  console.log("Security and admin");
  const post = (u, body, h = {}) => fetch(URL0 + u, { method: "POST", body, headers: { "x-test-ip": "3.3.3.3", ...h } }), json = { "content-type": "application/json" };
  assert.equal((await post("/api/upload", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')).status, 415); assert.equal((await post("/api/upload", Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from("not a photo".repeat(50))]))).status, 422); assert.equal((await post("/api/upload", Buffer.alloc(16 * 1024 * 1024))).status, 413); step("bad files rejected");
  let r = await post("/api/ai/runs", JSON.stringify({ prompt: "Nike логотипі бар футболка" }), json); assert.equal(r.status, 422); assert.equal((await r.json()).word, "Nike"); step("brand in the prompt rejected");
  const codes = []; for (let i = 0; i < 4; i++) codes.push((await post("/api/ai/runs", JSON.stringify({ prompt: "қара футболка" }), json)).status); assert.deepEqual(codes, [200, 200, 200, 429]); step("AI limit: fourth run in an hour is refused");
  const order = (o) => post("/api/orders", JSON.stringify({ requestId: crypto.randomUUID(), lang: "kk", name: "Тест", phone: "87071234567", rights: true, items: [{ product: "tee", color: "black", size: "L", qty: 1, texts: [], files: [] }], ...o }), json);
  assert.equal((await order({ rights: false })).status, 400); assert.equal((await order({ items: [{ product: "tee", color: "natural", size: "L", qty: 1, texts: [], files: [] }] })).status, 400); assert.equal((await order({ items: [{ product: "tee", color: "black", size: "L", qty: 1, texts: ["adidas"], files: [] }] })).status, 422);
  assert.equal((await order({ items: [{ product: "tee", color: "black", size: "L", qty: 1, texts: [], files: [{ id: crypto.randomUUID(), kind: "print", side: "front" }] }] })).status, 409);
  const rid = crypto.randomUUID(), a = await (await order({ requestId: rid, total: 1 })).json(), b = await (await order({ requestId: rid })).json(); assert.deepEqual(a, b); assert.equal((await db.query("select total from orders where id=$1", [a.id])).rows[0].total, 9000); step("server sets the price, a repeated request makes no second order");
  const js = await (await fetch(URL0 + "/ru/ai")).text(); assert.ok(!js.includes("sk-secret-test")); assert.ok(!(await (await fetch(URL0 + "/api/config")).text()).includes("sk-")); step("API key never reaches the page");
  const c = await browser.newContext({ extraHTTPHeaders: { "x-test-ip": "4.4.4.4" } }), p = await c.newPage(); watch(p, "admin");
  await p.goto(URL0 + "/admin"); await p.fill("[name=password]", "wrong"); await p.click("button"); await p.waitForSelector("text=Құпиясөз қате"); await p.fill("[name=password]", "local-test-password"); await p.click("button"); await p.waitForSelector("text=Тапсырыстар");
  await p.fill("[name=tote]", "7000"); await p.click("text=Бағаны сақтау"); await p.waitForSelector("text=Сақталды"); await p.goto(URL0 + "/kk"); await p.reload(); assert.ok((await p.textContent("#products")).includes("7\u00a0000")); step("shopper price set in /admin shows on the site");
  await p.goto(URL0 + "/admin"); await p.locator("select").first().selectOption("printing"); await p.locator("li form button").first().click(); await p.waitForTimeout(500); assert.ok((await db.query("select 1 from orders where status='printing'")).rowCount); step("order status"); await p.screenshot({ path: OUT + "admin.png" }); await c.close();
}
let bad = 0;
for (const r of await Promise.allSettled([mobile(), aiFlow().then(() => {}), security()])) if (r.status === "rejected") { bad++; console.error("✗", r.reason?.stack?.slice(0, 900) ?? r.reason); }
if (problems.length) { bad++; console.error("Browser errors:\n" + [...new Set(problems)].join("\n")); }
if (bad) console.error(log.slice(-1500)); else console.log("All checks passed");
await browser.close(); srv.kill(); ai.close(); await db.end(); process.exit(bad ? 1 : 0);

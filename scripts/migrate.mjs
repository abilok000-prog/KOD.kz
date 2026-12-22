import { readFile } from "node:fs/promises";
import pg from "pg";

try { process.loadEnvFile(".env.local"); } catch { try { process.loadEnvFile(".env"); } catch {} }
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL орнатылмаған"); process.exit(1); }
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
await client.end();
console.log("Дерекқор дайын");

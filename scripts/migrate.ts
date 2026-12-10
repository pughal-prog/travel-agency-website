import "./env";
import postgres from "postgres";
import { readFileSync, readdirSync } from "node:fs";
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
  await sql.unsafe(readFileSync(`db/${f}`, "utf8"));
  console.log(`applied ${f}`);
}
console.log("Schema is up to date.");
await sql.end();

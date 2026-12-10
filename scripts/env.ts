// Tiny .env loader for scripts (Next loads .env itself).
import { readFileSync, existsSync } from "node:fs";
if (existsSync(".env"))
  for (const l of readFileSync(".env", "utf8").split("\n")) {
    const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }

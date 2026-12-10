// Runs a throwaway Postgres for development without Docker: npm run db:local
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
const pg = new EmbeddedPostgres({ databaseDir: process.env.PG_DATA_DIR ?? "./.pg-data", user: "postgres", password: "postgres", port: 5432, persistent: true });
if (!existsSync((process.env.PG_DATA_DIR ?? "./.pg-data") + "/PG_VERSION")) await pg.initialise();
await pg.start();
await pg.createDatabase("yatra").catch(() => {});
console.log("Postgres running on localhost:5432 (db: yatra). Ctrl+C to stop.");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
setInterval(() => {}, 1 << 30);

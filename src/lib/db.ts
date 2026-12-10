import postgres from "postgres";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Sql = postgres.Sql;
const options = (url: string): [string, postgres.Options<Record<string, postgres.PostgresType>>] => [url, {
  max: Number(process.env.DB_POOL_MAX ?? 5),
  idle_timeout: 20,
  prepare: !url.includes("pgbouncer=true"),
  types: { date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x } },
}];

// Cloudflare Workers can't share a socket between requests, so there each request gets its own client
// (through Hyperdrive when it's bound, which keeps the real connections pooled near the database).
// On Node (Vercel, a VPS, scripts, tests) one pooled client is shared as usual.
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const perRequest = new WeakMap<object, Sql>();
const g = globalThis as unknown as { __sql?: Sql };

function client(): Sql {
  if (onWorkers) {
    const { env, ctx } = getCloudflareContext() as unknown as { env: { HYPERDRIVE?: { connectionString: string }; DATABASE_URL?: string }; ctx: object };
    let c = perRequest.get(ctx);
    if (!c) {
      c = postgres(...options(env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL ?? process.env.DATABASE_URL!));
      perRequest.set(ctx, c);
    }
    return c;
  }
  return (g.__sql ??= postgres(...options(process.env.DATABASE_URL!)));
}

/** Use exactly like a postgres.js client: sql`...`, sql.begin(...), sql.json(...). */
export const sql = new Proxy(function () {} as unknown as Sql, {
  apply: (_t, _this, args) => (client() as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_t, prop) => {
    const c = client() as unknown as Record<string | symbol, unknown>;
    const v = c[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(c) : v;
  },
}) as Sql;

export type Tx = postgres.TransactionSql;

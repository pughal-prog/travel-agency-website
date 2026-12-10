import { NextResponse } from "next/server";
import { calendar } from "@/lib/engine";
import { monthDays } from "@/lib/dates";

export async function GET(req: Request) {
  const m = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(m)) return NextResponse.json({ error: "month=YYYY-MM" }, { status: 400 });
  const d = monthDays(m);
  return NextResponse.json(await calendar(d[0], d[d.length - 1]), { headers: { "cache-control": "no-store" } });
}

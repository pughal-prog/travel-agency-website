import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { parseBrief, parseWithAI, suggest } from "@/lib/planner";

const hits = new Map<string, number[]>();
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 60000);
  if (recent.length >= 10) return NextResponse.json({ error: "Too many requests, try again in a minute" }, { status: 429 });
  hits.set(ip, [...recent, now]);
  const body = await req.json().catch(() => ({}));
  const text = String(body.text ?? "").slice(0, 1500);
  const dests = (await sql<{ name: string }[]>`select name from destinations where status = 'published'`).map((d) => d.name);
  const brief = (text && (await parseWithAI(text, dests))) || parseBrief(text, dests);
  if (body.group) brief.group = Number(body.group);
  if (body.budget) brief.budget = Number(body.budget);
  if (body.date) brief.date = String(body.date);
  return NextResponse.json(await suggest(brief));
}

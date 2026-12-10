import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

// Public, read-only, no personal data: status, last position and the status timeline.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const [t] = await sql<{ id: number; status: string; last_lat: number | null; last_lng: number | null; last_seen_at: Date | null }[]>`
    select id, status, last_lat, last_lng, last_seen_at from trips where tracking_token = ${(await params).token}`;
  if (!t) return NextResponse.json({ error: "not found" }, { status: 404 });
  const events = await sql`select status, note, at from trip_events where trip_id = ${t.id} order by at desc limit 20`;
  return NextResponse.json({ status: t.status, lat: t.last_lat, lng: t.last_lng, seen: t.last_seen_at, events }, { headers: { "cache-control": "no-store" } });
}

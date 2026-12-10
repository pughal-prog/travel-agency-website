import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { TRIP_STATUSES } from "@/lib/tripStatus";

/** Driver app posts its location every ~30 s and status changes. Only the assigned driver (or staff) may post. */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Sign in" }, { status: 401 });
  const { tripId, lat, lng, status, note } = await req.json();
  const [t] = await sql<{ id: number; driver_id: number | null; booking_id: number }[]>`select id, driver_id, booking_id from trips where id = ${Number(tripId)}`;
  if (!t || !(t.driver_id === u.id || u.role === "owner" || u.role === "staff")) return NextResponse.json({ error: "Not your trip" }, { status: 403 });
  const okPos = typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (okPos) await sql`update trips set last_lat = ${lat}, last_lng = ${lng}, last_seen_at = now() where id = ${t.id}`;
  if (status && TRIP_STATUSES.some(([k]) => k === status)) {
    await sql`update trips set status = ${status} where id = ${t.id}`;
    await sql`insert into trip_events (trip_id, status, note, lat, lng) values (${t.id}, ${status}, ${note ? String(note).slice(0, 200) : null}, ${okPos ? lat : null}, ${okPos ? lng : null})`;
    if (status === "completed") await sql`update bookings set status = 'completed' where id = ${t.booking_id} and status = 'confirmed'`;
  }
  return NextResponse.json({ ok: true });
}

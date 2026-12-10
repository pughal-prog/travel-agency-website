import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { currentUser } from "@/lib/auth";

// Consent forms and permission letters contain personal data (some of minors): only the uploader, the trip's coordinator and admins can open them.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return new NextResponse("Sign in first", { status: 401 });
  const [f] = await sql<{ name: string; mime: string; data: Buffer; owner_id: number; coordinator_id: number | null; booker: number | null }[]>`
    select f.name, f.mime, f.data, f.owner_id, t.coordinator_id, b.user_id booker from files f
    left join trips t on t.id = f.trip_id left join bookings b on b.id = t.booking_id where f.id = ${Number((await params).id)}`;
  const admin = u.role === "owner" || u.role === "staff";
  if (!f || !(admin || f.owner_id === u.id || f.coordinator_id === u.id || f.booker === u.id)) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(f.data), { headers: { "content-type": f.mime, "content-disposition": `inline; filename="${encodeURIComponent(f.name)}"`, "cache-control": "private, no-store" } });
}

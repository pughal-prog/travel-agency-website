import Link from "next/link";
import AdminCalendar from "@/components/admin/AdminCalendar";
import { sql } from "@/lib/db";
import { fmtMonth, monthDays, shiftMonth, todayIST } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function CalendarAdmin({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const today = todayIST();
  const m = (await searchParams).m;
  const month = m && /^\d{4}-\d{2}$/.test(m) ? m : today.slice(0, 7);
  const days = monthDays(month);
  const [vehicles, rows] = await Promise.all([
    sql<{ id: number; name: string; seats: number }[]>`select id, name, seats from vehicles where active order by sort_order, seats, id`,
    sql<{ vehicle_id: number; date: string; status: "held" | "booked" | "blocked"; ref: string | null; note: string | null }[]>`
      select vb.vehicle_id, vb.date, vb.status, b.ref, vb.note from vehicle_bookings vb left join bookings b on b.id = vb.booking_id
      where vb.date between ${days[0]} and ${days[days.length - 1]} and not (vb.status = 'held' and vb.hold_expires_at < now())`,
  ]);
  const cells = Object.fromEntries(rows.map((r) => [`${r.vehicle_id}:${r.date}`, { status: r.status, ref: r.ref, note: r.note }]));
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="display text-4xl">Fleet calendar</h1>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/admin/calendar?m=${shiftMonth(month, -1)}`} className="btn btn-ghost !px-3 !py-1.5">‹</Link>
          <span className="w-40 text-center font-bold">{fmtMonth(month)}</span>
          <Link href={`/admin/calendar?m=${shiftMonth(month, 1)}`} className="btn btn-ghost !px-3 !py-1.5">›</Link>
        </div>
      </div>
      <div className="mt-5"><AdminCalendar key={month} vehicles={vehicles} days={days} cells={cells} today={today} /></div>
    </>
  );
}

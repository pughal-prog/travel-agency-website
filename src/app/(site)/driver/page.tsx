import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addDays, fmtDate, todayIST } from "@/lib/dates";
import { statusLabel } from "@/lib/tripStatus";

export const metadata = { title: "Driver", robots: { index: false } };

export default async function Driver() {
  const u = await requireUser("/driver");
  if (u.role !== "driver") return <p className="mx-auto max-w-xl px-5 py-20 text-center">This page is for our drivers. If you drive for us, ask the office to add your number as a driver.</p>;
  const trips = await sql<{ id: number; title: string; start_date: string; end_date: string; group_size: number; status: string; pickup_point: string | null }[]>`
    select t.id, p.title, b.start_date, b.end_date, b.group_size, t.status, b.pickup_point from trips t join bookings b on b.id = t.booking_id join packages p on p.id = b.package_id
    where t.driver_id = ${u.id} and b.end_date >= ${addDays(todayIST(), -1)} and b.status in ('confirmed','completed') order by b.start_date`;
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <h1 className="display text-4xl">Your trips</h1>
      <ul className="mt-6 grid gap-3">
        {trips.map((t) => (
          <li key={t.id}><Link href={`/driver/${t.id}`} className="block rounded-2xl border border-line p-5 hover:border-ink">
            <p className="display text-2xl">{fmtDate(t.start_date, { weekday: "short", day: "numeric", month: "short" })}</p>
            <p className="font-bold">{t.title}</p><p className="text-sm text-muted">{t.group_size} people · {t.pickup_point ?? "Pickup in trip sheet"} · {statusLabel(t.status)}</p>
          </Link></li>
        ))}
        {!trips.length && <li className="text-muted">No trips assigned to you right now.</li>}
      </ul>
    </div>
  );
}

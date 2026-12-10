import Link from "next/link";
import { sql } from "@/lib/db";
import { addDays, fmtDate, todayIST } from "@/lib/dates";
import { inr } from "@/lib/format";
import { statusTone } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const today = todayIST();
  const [stats] = await sql<{ month_bookings: number; month_value: number; collected: number; held: number; balance_due: number; new_enq: number }[]>`
    select
      (select count(*)::int from bookings where status in ('confirmed','completed') and date_trunc('month', created_at) = date_trunc('month', now())) month_bookings,
      (select coalesce(sum(total),0)::int from bookings where status in ('confirmed','completed') and date_trunc('month', created_at) = date_trunc('month', now())) month_value,
      (select coalesce(sum(case when kind = 'refund' then -amount else amount end),0)::int from payments where status in ('captured','refunded') and date_trunc('month', created_at) = date_trunc('month', now())) collected,
      (select count(*)::int from bookings where status = 'held' and hold_expires_at > now()) held,
      (select coalesce(sum(total - amount_paid),0)::int from bookings where status = 'confirmed') balance_due,
      (select count(*)::int from enquiries where status = 'new') new_enq`;
  const upcoming = await sql<{ ref: string; title: string; start_date: string; group_size: number; status: string; contact_name: string; contact_phone: string; vehicles: string; balance: number }[]>`
    select b.ref, p.title, b.start_date, b.group_size, b.status, b.contact_name, b.contact_phone, b.total - b.amount_paid balance,
      (select string_agg(distinct v.name, ', ') from vehicle_bookings vb join vehicles v on v.id = vb.vehicle_id where vb.booking_id = b.id) vehicles
    from bookings b join packages p on p.id = b.package_id
    where b.status = 'confirmed' and b.end_date >= ${today} and b.start_date <= ${addDays(today, 7)} order by b.start_date`;
  const cards = [["Confirmed this month", stats.month_bookings], ["Booked value this month", inr(stats.month_value)], ["Collected this month", inr(stats.collected)], ["Balance outstanding", inr(stats.balance_due)], ["Holds in progress", stats.held], ["New enquiries", stats.new_enq]];
  return (
    <>
      <h1 className="display text-4xl">Dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {cards.map(([l, v]) => <div key={l as string} className="rounded-xl border border-line bg-white p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>)}
      </div>
      <h2 className="mt-10 text-lg font-bold">Trips in the next 7 days</h2>
      <p className="text-sm text-muted">Check these against phone and WhatsApp bookings every morning so the calendar never drifts.</p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2/60"><tr>{["Date", "Booking", "Package", "Group", "Buses", "Contact", "Balance"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {upcoming.map((b) => (
              <tr key={b.ref} className="border-t border-line">
                <td className="p-3 font-bold whitespace-nowrap">{fmtDate(b.start_date, { weekday: "short", day: "numeric", month: "short" })}</td>
                <td className="p-3"><Link href={`/admin/bookings/${b.ref}`} className="font-semibold underline">{b.ref}</Link> <span className={`chip ${statusTone[b.status]}`}>{b.status}</span></td>
                <td className="p-3">{b.title}</td><td className="p-3">{b.group_size}</td><td className="p-3">{b.vehicles}</td>
                <td className="p-3">{b.contact_name}<br /><a href={`tel:${b.contact_phone}`} className="text-muted">{b.contact_phone}</a></td>
                <td className={`p-3 ${b.balance > 0 ? "font-bold text-full" : ""}`}>{inr(b.balance)}</td>
              </tr>
            ))}
            {!upcoming.length && <tr><td colSpan={7} className="p-6 text-center text-muted">No trips this week.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

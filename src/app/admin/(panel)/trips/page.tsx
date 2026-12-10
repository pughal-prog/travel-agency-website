import Link from "next/link";
import AForm from "@/components/admin/AForm";
import { addDriver } from "../../actions";
import { sql } from "@/lib/db";
import { addDays, fmtDate, todayIST } from "@/lib/dates";
import { inr } from "@/lib/format";
import { statusLabel } from "@/lib/tripStatus";

export const dynamic = "force-dynamic";
export default async function Trips({ searchParams }: { searchParams: Promise<{ past?: string }> }) {
  const past = (await searchParams).past === "1";
  const today = todayIST();
  const [trips, drivers] = await Promise.all([
    sql<{ id: number; ref: string; title: string; start_date: string; group_size: number; status: string; driver: string | null; students: number; paid: number; balance: number; expenses: number; consent: number }[]>`
      select t.id, b.ref, p.title, b.start_date, b.group_size, t.status, d.name driver, b.total - b.amount_paid balance,
        (select count(*)::int from students s where s.trip_id = t.id) students, (select count(*)::int from students s where s.trip_id = t.id and s.paid) paid,
        (select count(*)::int from students s where s.trip_id = t.id and s.consent_file_id is not null) consent,
        (select coalesce(sum(amount),0)::int from trip_expenses e where e.trip_id = t.id) expenses
      from trips t join bookings b on b.id = t.booking_id join packages p on p.id = b.package_id left join users d on d.id = t.driver_id
      where b.status in ('confirmed','completed') and ${past ? sql`b.end_date < ${today}` : sql`b.end_date >= ${addDays(today, -1)}`}
      order by b.start_date ${past ? sql`desc` : sql`asc`} limit 200`,
    sql<{ id: number; name: string; phone: string }[]>`select id, name, phone from users where role = 'driver' order by name`,
  ]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="display text-4xl">Trips</h1>
        <div className="flex gap-2 text-sm"><Link href="/admin/trips" className={`rounded-full border px-3 py-1 ${!past ? "border-ink bg-ink text-paper" : "border-line"}`}>Upcoming</Link><Link href="/admin/trips?past=1" className={`rounded-full border px-3 py-1 ${past ? "border-ink bg-ink text-paper" : "border-line"}`}>Past</Link></div></div>
      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2/60"><tr>{["Date", "Trip", "Group", "Driver", "Students paid", "Consent", "Balance", "Expenses", "Status"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{trips.map((t) => (
            <tr key={t.id} className="border-t border-line">
              <td className="p-3 font-bold whitespace-nowrap">{fmtDate(t.start_date)}</td>
              <td className="p-3"><Link href={`/admin/trips/${t.id}`} className="font-semibold underline">{t.ref}</Link> {t.title}</td>
              <td className="p-3">{t.group_size}</td><td className={`p-3 ${t.driver ? "" : "font-bold text-full"}`}>{t.driver ?? "Not assigned"}</td>
              <td className="p-3">{t.students ? `${t.paid} / ${t.students}` : "—"}</td><td className="p-3">{t.students ? `${t.consent} / ${t.students}` : "—"}</td>
              <td className="p-3">{inr(t.balance)}</td><td className="p-3">{inr(t.expenses)}</td><td className="p-3">{statusLabel(t.status)}</td>
            </tr>))}
            {!trips.length && <tr><td colSpan={9} className="p-6 text-center text-muted">No trips.</td></tr>}
          </tbody>
        </table>
      </div>
      <h2 className="mt-10 text-lg font-bold">Drivers</h2>
      <p className="text-sm text-muted">Drivers sign in at /driver with their mobile number (OTP) and see only the trips assigned to them.</p>
      <ul className="mt-2 text-sm">{drivers.map((d) => <li key={d.id}>{d.name} · {d.phone}</li>)}</ul>
      <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={addDriver} submit="Add driver" reset>
        <div className="flex flex-wrap gap-3"><label className="field">Name<input name="name" required className="input" /></label><label className="field">Mobile<input name="phone" required className="input" /></label></div>
      </AForm></div>
    </>
  );
}

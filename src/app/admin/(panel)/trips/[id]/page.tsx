import Link from "next/link";
import { notFound } from "next/navigation";
import AForm from "@/components/admin/AForm";
import { addExpense, assignDriver, deleteExpense } from "../../../actions";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { events, studentsOf, tripById } from "@/lib/trips";
import { statusLabel } from "@/lib/tripStatus";

export const dynamic = "force-dynamic";
const cats = [["fuel", "Fuel"], ["toll", "Toll"], ["driver_allowance", "Driver allowance"], ["parking", "Parking"], ["permit", "Permit"], ["food", "Food"], ["other", "Other"]];

export default async function AdminTrip({ params }: { params: Promise<{ id: string }> }) {
  const t = await tripById(Number((await params).id));
  if (!t) notFound();
  const [students, ev, drivers, expenses, [rev]] = await Promise.all([
    studentsOf(t.id), events(t.id),
    sql<{ id: number; name: string; phone: string }[]>`select id, name, phone from users where role = 'driver' order by name`,
    sql<{ id: number; category: string; amount: number; note: string | null; created_at: Date }[]>`select * from trip_expenses where trip_id = ${t.id} order by created_at`,
    sql<{ net: number }[]>`select coalesce(sum(case when kind = 'refund' then -amount else amount end),0)::int net from payments where booking_id = ${t.booking_id} and status in ('captured','refunded')`,
  ]);
  const spent = expenses.reduce((a, e) => a + e.amount, 0);
  const site = process.env.SITE_URL ?? "";
  return (
    <>
      <Link href="/admin/trips" className="text-sm underline">← Trips</Link>
      <h1 className="display mt-2 text-4xl">{t.title}</h1>
      <p><Link href={`/admin/bookings/${t.ref}`} className="underline">{t.ref}</Link> · {fmtDate(t.start_date)} · {t.group_size} people · {statusLabel(t.status)}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {[["Collected (net)", inr(rev.net)], ["Still to collect", inr(t.total - t.amount_paid)], ["Expenses", inr(spent)], ["Profit so far", inr(rev.net - spent)]].map(([l, v]) => <div key={l} className="rounded-xl border border-line bg-white p-4"><p className="text-xs text-muted">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-5 text-sm">
          <h2 className="font-bold">Driver</h2>
          <AForm action={assignDriver} submit="Assign"><input type="hidden" name="trip_id" value={t.id} />
            <select name="driver_id" defaultValue={t.driver_id ?? ""} className="input"><option value="">Choose a driver</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.phone}</option>)}</select></AForm>
          <p className="mt-3">Trip sheet: <Link href={`/driver/${t.id}`} className="underline" target="_blank">open</Link> · Tracking: <a href={`${site}/track/${t.tracking_token}`} className="underline" target="_blank">/track/{t.tracking_token}</a></p>
          {t.permission_file_id && <p className="mt-2">Permission letter: <a href={`/api/files/${t.permission_file_id}`} target="_blank" className="underline">view</a></p>}
          <h3 className="mt-4 font-bold">Status updates</h3>
          <ul className="mt-1">{ev.map((e) => <li key={e.id}>{new Date(e.at).toLocaleString("en-IN")} · {statusLabel(e.status)}{e.note && ` · ${e.note}`}</li>)}{!ev.length && <li className="text-muted">None yet</li>}</ul>
        </section>
        <section className="rounded-xl border border-line bg-white p-5 text-sm">
          <h2 className="font-bold">Expenses</h2>
          <table className="mt-2 w-full"><tbody>{expenses.map((e) => (
            <tr key={e.id} className="border-t border-line"><td className="py-1.5 capitalize">{e.category.replace("_", " ")}</td><td>{e.note}</td><td className="text-right">{inr(e.amount)}</td>
              <td className="text-right"><form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><button className="text-xs text-full underline">✕</button></form></td></tr>))}</tbody></table>
          <div className="mt-3"><AForm action={addExpense} submit="Add expense" reset><input type="hidden" name="trip_id" value={t.id} />
            <div className="flex flex-wrap gap-2"><select name="category" className="input !w-auto">{cats.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <input name="amount" type="number" min={0} placeholder="₹" required className="input !w-28" /><input name="note" placeholder="Note" className="input !w-48" /></div></AForm></div>
        </section>
      </div>
      <section className="mt-6 rounded-xl border border-line bg-white p-5 text-sm">
        <h2 className="font-bold">Students ({students.filter((x) => x.paid).length} paid of {students.length})</h2>
        <table className="mt-2 w-full"><tbody>{students.map((x) => (
          <tr key={x.id} className="border-t border-line"><td className="py-1.5">{x.name}</td><td>{x.phone}</td><td>{x.emergency_contact}</td><td>{x.paid ? "Paid" : x.is_free ? "Free" : `Pending ${inr(x.amount_due)}`}</td>
            <td>{x.consent_file_id ? <a href={`/api/files/${x.consent_file_id}`} target="_blank" className="underline">Consent</a> : <span className="text-muted">No consent</span>}</td></tr>))}</tbody></table>
      </section>
    </>
  );
}

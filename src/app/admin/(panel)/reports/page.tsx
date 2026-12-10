import Link from "next/link";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";

export const dynamic = "force-dynamic";
export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const q = await searchParams;
  const from = q.from ?? new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10), to = q.to ?? new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  const rows = await sql<{ id: number; ref: string; title: string; start_date: string; total: number; net: number; expenses: number }[]>`
    select t.id, b.ref, p.title, b.start_date, b.total,
      (select coalesce(sum(case when kind = 'refund' then -amount else amount end),0)::int from payments x where x.booking_id = b.id and x.status in ('captured','refunded')) net,
      (select coalesce(sum(amount),0)::int from trip_expenses e where e.trip_id = t.id) expenses
    from trips t join bookings b on b.id = t.booking_id join packages p on p.id = b.package_id
    where b.status in ('confirmed','completed') and b.start_date between ${from} and ${to} order by b.start_date`;
  const months = new Map<string, { rev: number; exp: number; n: number }>();
  for (const r of rows) { const m = r.start_date.slice(0, 7); const x = months.get(m) ?? { rev: 0, exp: 0, n: 0 }; x.rev += r.net; x.exp += r.expenses; x.n++; months.set(m, x); }
  const T = rows.reduce((a, r) => ({ rev: a.rev + r.net, exp: a.exp + r.expenses }), { rev: 0, exp: 0 });
  return (
    <>
      <h1 className="display text-4xl">Expense and profit</h1>
      <p className="mt-1 text-sm text-muted">Revenue is money actually collected, net of refunds. Amounts include GST collected; set aside the GST portion for filing.</p>
      <form className="mt-4 flex flex-wrap items-end gap-2"><label className="field">Trips from<input type="date" name="from" defaultValue={from} className="input !py-1.5" /></label><label className="field">to<input type="date" name="to" defaultValue={to} className="input !py-1.5" /></label><button className="btn btn-dark !py-2 text-sm">Show</button></form>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">{[["Collected", T.rev], ["Expenses", T.exp], ["Profit", T.rev - T.exp]].map(([l, v]) => <div key={l} className="rounded-xl border border-line bg-white p-4"><p className="text-xs text-muted">{l}</p><p className="text-2xl font-bold">{inr(v as number)}</p></div>)}</div>
      <h2 className="mt-8 font-bold">By month</h2>
      <div className="mt-2 overflow-x-auto rounded-xl border border-line bg-white"><table className="w-full text-left text-sm">
        <thead className="bg-paper-2/60"><tr>{["Month", "Trips", "Collected", "Expenses", "Profit", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{[...months].map(([m, x]) => {
          const max = Math.max(...[...months.values()].map((y) => y.rev), 1);
          return <tr key={m} className="border-t border-line"><td className="p-3 font-semibold">{m}</td><td className="p-3">{x.n}</td><td className="p-3">{inr(x.rev)}</td><td className="p-3">{inr(x.exp)}</td><td className="p-3 font-bold">{inr(x.rev - x.exp)}</td>
            <td className="w-48 p-3"><span className="block h-2 rounded bg-moss" style={{ width: `${(Math.max(0, x.rev - x.exp) / max) * 100}%` }} /></td></tr>;
        })}</tbody></table></div>
      <h2 className="mt-8 font-bold">By trip</h2>
      <div className="mt-2 overflow-x-auto rounded-xl border border-line bg-white"><table className="w-full text-left text-sm">
        <thead className="bg-paper-2/60"><tr>{["Date", "Trip", "Booked", "Collected", "Expenses", "Profit", "Margin"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="border-t border-line"><td className="p-3">{fmtDate(r.start_date)}</td><td className="p-3"><Link href={`/admin/trips/${r.id}`} className="underline">{r.ref}</Link> {r.title}</td>
          <td className="p-3">{inr(r.total)}</td><td className="p-3">{inr(r.net)}</td><td className="p-3">{inr(r.expenses)}</td><td className={`p-3 font-bold ${r.net - r.expenses < 0 ? "text-full" : ""}`}>{inr(r.net - r.expenses)}</td>
          <td className="p-3">{r.net ? `${Math.round(((r.net - r.expenses) / r.net) * 100)}%` : "—"}</td></tr>)}</tbody></table></div>
    </>
  );
}

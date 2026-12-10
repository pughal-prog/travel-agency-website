import Link from "next/link";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { statusTone } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export default async function Bookings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const term = q.q?.trim();
  const rows = await sql<{ ref: string; title: string; start_date: string; group_size: number; total: number; amount_paid: number; status: string; contact_name: string; contact_phone: string; college_name: string | null; source: string }[]>`
    select b.ref, p.title, b.start_date, b.group_size, b.total, b.amount_paid, b.status, b.contact_name, b.contact_phone, b.college_name, b.source
    from bookings b join packages p on p.id = b.package_id
    where true
      ${q.status ? sql`and b.status = ${q.status}` : sql`and b.status <> 'expired'`}
      ${term ? sql`and (b.ref ilike ${"%" + term + "%"} or b.contact_phone like ${"%" + term + "%"} or b.contact_name ilike ${"%" + term + "%"} or b.college_name ilike ${"%" + term + "%"})` : sql``}
      ${q.from ? sql`and b.start_date >= ${q.from}` : sql``} ${q.to ? sql`and b.start_date <= ${q.to}` : sql``}
    order by b.start_date desc limit 200`;
  return (
    <>
      <div className="flex items-center justify-between"><h1 className="display text-4xl">Bookings</h1><Link href="/admin/bookings/new" className="btn btn-primary !py-2 text-sm">New manual booking</Link></div>
      <form className="mt-5 flex flex-wrap items-end gap-2">
        <label className="field">Search<input name="q" defaultValue={term} placeholder="Ref, phone, name, college" className="input !py-1.5" /></label>
        <label className="field">Status<select name="status" defaultValue={q.status ?? ""} className="input !py-1.5"><option value="">All active</option>{["held", "confirmed", "completed", "cancelled", "expired"].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field">Travel from<input type="date" name="from" defaultValue={q.from} className="input !py-1.5" /></label>
        <label className="field">to<input type="date" name="to" defaultValue={q.to} className="input !py-1.5" /></label>
        <button className="btn btn-dark !py-2 text-sm">Filter</button>
      </form>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2/60"><tr>{["Ref", "Travel", "Package", "Customer", "Group", "Paid / total", "Status"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.ref} className="border-t border-line">
                <td className="p-3"><Link href={`/admin/bookings/${b.ref}`} className="font-semibold underline">{b.ref}</Link>{b.source === "admin" && <span className="ml-1 text-xs text-muted">manual</span>}</td>
                <td className="p-3 whitespace-nowrap">{fmtDate(b.start_date)}</td><td className="p-3">{b.title}</td>
                <td className="p-3">{b.contact_name}<span className="block text-xs text-muted">{b.college_name ?? b.contact_phone}</span></td>
                <td className="p-3">{b.group_size}</td><td className="p-3 tabular-nums">{inr(b.amount_paid)} / {inr(b.total)}</td>
                <td className="p-3"><span className={`chip ${statusTone[b.status]}`}>{b.status}</span></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="p-6 text-center text-muted">No bookings match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

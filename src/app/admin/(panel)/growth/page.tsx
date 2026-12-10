import { payReferral, setWaitlist } from "../../actions";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";

export const dynamic = "force-dynamic";
export default async function Growth() {
  const [wl, amb] = await Promise.all([
    sql<{ id: number; title: string; date: string; group_size: number; name: string; phone: string; status: string; created_at: Date }[]>`
      select w.*, p.title from waitlist w join packages p on p.id = w.package_id where w.status <> 'closed' order by w.date`,
    sql<{ id: number; name: string | null; phone: string; referral_code: string; n: number; earned: number; paid: number }[]>`
      select u.id, u.name, u.phone, u.referral_code, count(c.id)::int n, coalesce(sum(c.amount) filter (where c.status = 'earned'),0)::int earned, coalesce(sum(c.amount) filter (where c.status = 'paid'),0)::int paid
      from users u left join referral_credits c on c.user_id = u.id where u.referral_code is not null group by u.id order by earned desc, n desc`,
  ]);
  return (
    <>
      <h1 className="display text-4xl">Waitlist</h1>
      <p className="mt-1 text-sm text-muted">People wanting a date that was full. When a bus is released (cancellation or calendar release) and their group fits, they're texted automatically and marked notified.</p>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white"><table className="w-full text-left text-sm">
        <thead className="bg-paper-2/60"><tr>{["Date", "Package", "Group", "Name", "Phone", "Status", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{wl.map((w) => <tr key={w.id} className="border-t border-line"><td className="p-3">{fmtDate(w.date)}</td><td className="p-3">{w.title}</td><td className="p-3">{w.group_size}</td><td className="p-3">{w.name}</td>
          <td className="p-3"><a href={`tel:+91${w.phone}`} className="underline">{w.phone}</a></td><td className="p-3">{w.status}</td>
          <td className="p-3"><form action={setWaitlist}><input type="hidden" name="id" value={w.id} /><button name="status" value="closed" className="text-xs underline">Close</button></form></td></tr>)}
          {!wl.length && <tr><td colSpan={7} className="p-6 text-center text-muted">Nobody waiting.</td></tr>}</tbody></table></div>

      <h2 className="display mt-12 text-3xl">Student ambassadors</h2>
      <p className="mt-1 text-sm text-muted">Credits are earned when a referred booking is confirmed and voided if it's cancelled. Pay them by UPI after the trip, then mark them paid. The credit amount is in Settings.</p>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white"><table className="w-full text-left text-sm">
        <thead className="bg-paper-2/60"><tr>{["Ambassador", "Code", "Referred trips", "Owed", "Paid", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{amb.map((a) => <tr key={a.id} className="border-t border-line"><td className="p-3">{a.name ?? "—"} · {a.phone}</td><td className="p-3 font-mono">{a.referral_code}</td><td className="p-3">{a.n}</td>
          <td className="p-3 font-bold">{inr(a.earned)}</td><td className="p-3">{inr(a.paid)}</td>
          <td className="p-3">{a.earned > 0 && <form action={payReferral}><input type="hidden" name="user_id" value={a.id} /><button className="btn btn-dark !py-1 text-xs">Mark {inr(a.earned)} paid</button></form>}</td></tr>)}
          {!amb.length && <tr><td colSpan={6} className="p-6 text-center text-muted">No ambassadors yet. Customers get their link from My bookings.</td></tr>}</tbody></table></div>
    </>
  );
}

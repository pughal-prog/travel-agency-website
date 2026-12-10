import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";

export const metadata = { title: "Coordinator dashboard", robots: { index: false } };

export default async function Coordinator() {
  const u = await requireUser("/coordinator");
  const trips = await sql<{ id: number; ref: string; title: string; start_date: string; group_size: number; total: number; amount_paid: number; students: number; paid: number; status: string }[]>`
    select t.id, b.ref, p.title, b.start_date, b.group_size, b.total, b.amount_paid, t.status,
      (select count(*)::int from students s where s.trip_id = t.id) students, (select count(*)::int from students s where s.trip_id = t.id and s.paid) paid
    from trips t join bookings b on b.id = t.booking_id join packages p on p.id = b.package_id
    where (t.coordinator_id = ${u.id} or b.user_id = ${u.id}) and b.status in ('confirmed','completed') order by b.start_date desc`;
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
      <p className="eyebrow">For college coordinators</p>
      <h1 className="display mt-2 text-5xl">Your trips</h1>
      <p className="mt-3 max-w-2xl text-muted">Once your advance is paid, each trip gets a link you post in the class WhatsApp group. Every student pays their own share, and you see who has paid and who hasn't.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Link href="/packages" className="btn btn-primary">Book a new trip</Link><Link href="/coordinator/bulk" className="btn btn-ghost">Quote several batches</Link></div>
      <ul className="mt-10 grid gap-3">
        {trips.map((t) => (
          <li key={t.id}>
            <Link href={`/coordinator/${t.id}`} className="grid gap-3 rounded-2xl border border-line p-5 hover:border-ink md:grid-cols-[1fr_auto_auto_auto] md:items-center md:gap-8">
              <span><span className="text-xs font-bold text-muted">{t.ref}</span><span className="display block text-2xl">{t.title}</span><span className="text-sm">{fmtDate(t.start_date)} · {t.group_size} people</span></span>
              <span className="text-sm"><b>{t.paid}</b> of {t.students} students paid</span>
              <span className="text-sm">{inr(t.amount_paid)} / {inr(t.total)}</span>
              <span className="h-2 w-32 overflow-hidden rounded-full bg-paper-2"><span className="block h-full bg-ok" style={{ width: `${Math.min(100, (t.amount_paid / t.total) * 100)}%` }} /></span>
            </Link>
          </li>
        ))}
        {!trips.length && <li className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">No confirmed trips yet. Book a trip and pay the advance, and it shows up here.</li>}
      </ul>
    </div>
  );
}

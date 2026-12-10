import Link from "next/link";
import { logout } from "../actions";
import { becomeAmbassador } from "../coordinator/actions";
import CopyLink from "@/components/CopyLink";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { statusTone } from "@/lib/bookings";

export const metadata = { title: "My bookings", robots: { index: false } };

export default async function Account() {
  const user = await requireUser();
  const rows = await sql<{ ref: string; title: string; start_date: string; group_size: number; total: number; amount_paid: number; status: string }[]>`
    select b.ref, p.title, b.start_date, b.group_size, b.total, b.amount_paid, b.status from bookings b join packages p on p.id = b.package_id
    where b.user_id = ${user.id} and b.status <> 'expired' order by b.start_date desc`;
  const [[me], [credits], s, [{ trips }]] = await Promise.all([
    sql<{ referral_code: string | null }[]>`select referral_code from users where id = ${user.id}`,
    sql<{ earned: number; paid: number; n: number }[]>`select coalesce(sum(amount) filter (where status = 'earned'),0)::int earned, coalesce(sum(amount) filter (where status = 'paid'),0)::int paid, count(*)::int n from referral_credits where user_id = ${user.id}`,
    getSettings(),
    sql<{ trips: number }[]>`select count(*)::int trips from trips t join bookings b on b.id = t.booking_id where b.user_id = ${user.id} or t.coordinator_id = ${user.id}`,
  ]);
  const site = process.env.SITE_URL ?? "";
  return (
    <div className="mx-auto max-w-5xl px-5 py-12 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="display text-5xl">My bookings</h1><p className="mt-2 text-muted">{[user.phone && `+91 ${user.phone}`, user.email].filter(Boolean).join(" · ")}</p></div>
        <div className="flex gap-2">{trips > 0 && <Link href="/coordinator" className="btn btn-dark !py-2 text-sm">Coordinator dashboard</Link>}<form action={logout}><button className="btn btn-ghost !py-2 text-sm">Sign out</button></form></div>
      </div>
      {rows.length === 0 ? (
        <p className="mt-12 text-lg">No bookings yet. <Link href="/packages" className="font-bold text-laterite underline">Find a trip</Link></p>
      ) : (
        <ul className="mt-10 grid gap-3">
          {rows.map((b) => (
            <li key={b.ref}>
              <Link href={`/account/bookings/${b.ref}`} className="grid gap-2 rounded-2xl border border-line p-5 hover:border-ink md:grid-cols-[1fr_auto_auto] md:items-center md:gap-8">
                <span><span className="text-xs font-bold text-muted">{b.ref}</span><span className="display block text-2xl">{b.title}</span><span className="text-sm">{fmtDate(b.start_date)} · {b.group_size} people</span></span>
                <span className="text-sm">Paid <b>{inr(b.amount_paid)}</b> of {inr(b.total)}</span>
                <span className={`chip ${statusTone[b.status]} justify-self-start capitalize`}>{b.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section id="ambassador" className="mt-14 rounded-3xl bg-moss p-8 text-paper">
        <p className="eyebrow !text-paper/60">Student ambassadors</p>
        <h2 className="display mt-2 text-3xl">Bring your college, earn {inr(s.referralCredit)} per trip</h2>
        {me.referral_code ? (
          <div className="mt-5 grid gap-4 text-ink">
            <div className="rounded-xl bg-paper p-4"><p className="mb-2 text-sm">Your link. Anyone who books through it within 30 days counts for you.</p><CopyLink url={`${site}/r/${me.referral_code}`} wa="Planning our college trip? Book here:" /></div>
            <p className="text-paper">{credits.n} referred trips · <b>{inr(credits.earned)}</b> waiting to be paid out · {inr(credits.paid)} paid. We pay credits by UPI after each trip runs.</p>
          </div>
        ) : (
          <form action={becomeAmbassador} className="mt-5"><button className="btn bg-paper text-ink hover:bg-white">Get my ambassador link</button></form>
        )}
      </section>
    </div>
  );
}

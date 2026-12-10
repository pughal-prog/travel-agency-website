import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelMine } from "../../../actions";
import { submitReview } from "../../../coordinator/actions";
import SForm from "@/components/SForm";
import { sql } from "@/lib/db";
import QuoteBreakdown from "@/components/QuoteBreakdown";
import { requireUser } from "@/lib/auth";
import { bookingByRef, statusTone } from "@/lib/bookings";
import { refundFor } from "@/lib/engine";
import { addDays, fmtDate, todayIST } from "@/lib/dates";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Booking", robots: { index: false } };

export default async function BookingPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ paid?: string; cancelled?: string }> }) {
  const [{ ref }, q] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/account/bookings/${ref}`);
  const b = await bookingByRef(ref, user.id);
  if (!b) notFound();
  const s = await getSettings();
  const balance = b.total - b.amount_paid;
  const refund = refundFor(b.amount_paid, b.start_date, todayIST(), s);
  const live = b.status === "confirmed" || b.status === "held";
  const [trip] = await sql<{ id: number; tracking_token: string }[]>`select id, tracking_token from trips where booking_id = ${b.id}`;
  return (
    <div className="mx-auto max-w-5xl px-5 py-12 md:px-8">
      {q.paid && b.status === "confirmed" && <p className="mb-8 rounded-2xl bg-ok/10 p-5 font-semibold text-ok">Payment received. Your buses are booked and a confirmation is on its way to +91 {b.contact_phone}.</p>}
      {q.paid && b.status === "held" && <p className="mb-8 rounded-2xl bg-warn/10 p-5 font-semibold text-warn">We are waiting for the bank to confirm your payment. This page updates once it does.</p>}
      {q.cancelled && <p className="mb-8 rounded-2xl bg-paper-2 p-5 font-semibold">Booking cancelled. Any refund goes back to your original payment method.</p>}
      <p className="text-sm font-bold text-muted">{b.ref}</p>
      <h1 className="display text-4xl md:text-5xl">{b.title}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3">{fmtDate(b.start_date)}{b.end_date !== b.start_date && ` to ${fmtDate(b.end_date)}`} · {b.group_size} people <span className={`chip ${statusTone[b.status]} capitalize`}>{b.status}</span></p>

      <div className="mt-10 grid gap-8 md:grid-cols-[1.2fr_1fr]">
        <div className="grid content-start gap-6">
          <section className="rounded-2xl border border-line p-6">
            <h2 className="font-bold">Your buses</h2>
            <ul className="mt-2 text-sm">{b.quote.lines.map((l) => <li key={l.vehicleId}>{l.seats}-seater · {l.name}</li>)}</ul>
            {b.pickup_point && <p className="mt-3 text-sm">Pickup: {b.pickup_point}</p>}
          </section>
          <section className="rounded-2xl border border-line p-6">
            <h2 className="font-bold">Payments</h2>
            <ul className="mt-2 grid gap-1 text-sm">
              {b.payments.map((p) => <li key={p.id} className="flex justify-between"><span className="capitalize">{p.kind} · {new Date(p.created_at).toLocaleDateString("en-IN")}</span><span className={p.kind === "refund" ? "text-ok" : ""}>{p.kind === "refund" ? "−" : ""}{inr(p.amount)}</span></li>)}
              {!b.payments.length && <li className="text-muted">None yet</li>}
            </ul>
            {b.status === "confirmed" && balance > 0 && (
              <div className="mt-4 rounded-xl bg-paper-2 p-4">
                <p className="text-sm">Balance <b>{inr(balance)}</b>, due by {fmtDate(addDays(b.start_date, -s.balanceDueDays))}.</p>
                <Link href={`/pay/${b.ref}?kind=balance`} className="btn btn-primary mt-3">Pay balance</Link>
              </div>
            )}
            {b.status === "held" && <Link href={`/pay/${b.ref}?kind=advance`} className="btn btn-primary mt-4">Complete payment</Link>}
          </section>
          {b.status === "confirmed" && (
            <div className="flex flex-wrap gap-3">
              <Link href={`/account/bookings/${b.ref}/itinerary`} className="btn btn-dark">Itinerary (PDF)</Link>
              <Link href={`/account/bookings/${b.ref}/invoice`} className="btn btn-ghost">GST invoice (PDF)</Link>
            </div>
          )}
          {trip && b.status === "confirmed" && (
            <section className="rounded-2xl border border-ink p-6">
              <h2 className="font-bold">Booking for a class?</h2>
              <p className="mt-1 text-sm text-muted">Share one link and let each student pay their own share, upload consent forms, and track who has paid.</p>
              <div className="mt-3 flex flex-wrap gap-2"><Link href={`/coordinator/${trip.id}`} className="btn btn-dark !py-2 text-sm">Open coordinator tools</Link><Link href={`/track/${trip.tracking_token}`} className="btn btn-ghost !py-2 text-sm">Live tracking link</Link></div>
            </section>
          )}
          {b.status === "completed" && (
            <section className="rounded-2xl border border-line p-6">
              <h2 className="font-bold">How was the trip?</h2>
              <SForm action={submitReview} submit="Post review" className="mt-3">
                <input type="hidden" name="ref" value={b.ref} />
                <fieldset className="flex flex-row-reverse justify-end gap-1 text-3xl [&>label:has(:checked)]:text-laterite [&>label:has(:checked)~label]:text-laterite [&>label:hover]:text-laterite [&>label:hover~label]:text-laterite">
                  {[5, 4, 3, 2, 1].map((n) => <label key={n} className="cursor-pointer text-line"><input type="radio" name="rating" value={n} className="sr-only" required />★<span className="sr-only">{n} stars</span></label>)}
                </fieldset>
                <textarea name="body" rows={3} className="input" placeholder="What went well, what could be better" />
              </SForm>
            </section>
          )}
          {live && (
            <details className="rounded-2xl border border-line p-6">
              <summary className="cursor-pointer font-bold">Cancel this booking</summary>
              <p className="mt-3 text-sm">If you cancel today you get <b>{refund.pct}%</b> of what you've paid back: <b>{inr(refund.amount)}</b>. <Link href="/terms" className="underline">See the rules</Link>.</p>
              <form action={cancelMine} className="mt-4"><input type="hidden" name="ref" value={b.ref} /><button className="btn border-2 border-full text-full hover:bg-full hover:text-white">Yes, cancel booking</button></form>
            </details>
          )}
        </div>
        <aside className="ticket h-fit p-6"><QuoteBreakdown q={b.quote} /></aside>
      </div>
    </div>
  );
}

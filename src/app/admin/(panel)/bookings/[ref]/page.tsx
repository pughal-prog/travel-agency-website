import Link from "next/link";
import { notFound } from "next/navigation";
import AForm from "@/components/admin/AForm";
import QuoteBreakdown from "@/components/QuoteBreakdown";
import { adminCancel, reassignVehicle, recordOfflinePayment, setBookingStatus } from "../../../actions";
import { bookingByRef, statusTone } from "@/lib/bookings";
import { sql } from "@/lib/db";
import { fmtDate, todayIST } from "@/lib/dates";
import { refundFor } from "@/lib/engine";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AdminBooking({ params }: { params: Promise<{ ref: string }> }) {
  const b = await bookingByRef((await params).ref);
  if (!b) notFound();
  const [s, vehicles] = await Promise.all([getSettings(), sql<{ id: number; name: string; seats: number }[]>`select id, name, seats from vehicles where active order by seats, id`]);
  const refund = refundFor(b.amount_paid, b.start_date, todayIST(), s);
  const live = b.status === "confirmed" || b.status === "held";
  const mine = new Set(b.quote.lines.map((l) => l.vehicleId));
  return (
    <>
      <Link href="/admin/bookings" className="text-sm underline">← Bookings</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="display text-4xl">{b.ref}</h1><span className={`chip ${statusTone[b.status]}`}>{b.status}</span>{b.source === "admin" && <span className="text-sm text-muted">Manual booking</span>}</div>
      <p className="mt-1">{b.title} · {fmtDate(b.start_date)}{b.end_date !== b.start_date && ` to ${fmtDate(b.end_date)}`} · {b.group_size} people</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-4">
          <section className="rounded-xl border border-line bg-white p-5 text-sm">
            <h2 className="font-bold">Customer</h2>
            <p className="mt-2">{b.contact_name} · <a href={`tel:${b.contact_phone}`} className="underline">+91 {b.contact_phone}</a> · <a href={`https://wa.me/91${b.contact_phone}`} className="underline">WhatsApp</a>{b.contact_email && <> · {b.contact_email}</>}</p>
            {b.college_name && <p>{b.college_name}{b.college_gstin && ` · GSTIN ${b.college_gstin}`}</p>}
            {b.pickup_point && <p>Pickup: {b.pickup_point}</p>}
            {b.notes && <p className="mt-2 rounded bg-paper p-2">{b.notes}</p>}
          </section>
          <section className="rounded-xl border border-line bg-white p-5 text-sm">
            <h2 className="font-bold">Buses</h2>
            <ul className="mt-2">{b.quote.lines.map((l) => <li key={l.vehicleId}>{l.name} ({l.seats} seats)</li>)}</ul>
            {live && (
              <details className="mt-3"><summary className="cursor-pointer font-semibold underline">Reassign a bus</summary>
                <div className="mt-3"><AForm action={reassignVehicle} submit="Swap bus">
                  <input type="hidden" name="booking_id" value={b.id} />
                  <div className="flex flex-wrap gap-2">
                    <select name="from" className="input !w-auto !py-1.5">{b.quote.lines.map((l) => <option key={l.vehicleId} value={l.vehicleId}>{l.name}</option>)}</select>
                    <span className="self-center">→</span>
                    <select name="to" className="input !w-auto !py-1.5">{vehicles.filter((v) => !mine.has(v.id)).map((v) => <option key={v.id} value={v.id}>{v.name} ({v.seats})</option>)}</select>
                  </div>
                  <p className="text-xs text-muted">The new bus must be free on every trip date. The price stays as quoted.</p>
                </AForm></div>
              </details>
            )}
          </section>
          <section className="rounded-xl border border-line bg-white p-5 text-sm">
            <h2 className="font-bold">Payments</h2>
            <table className="mt-2 w-full"><tbody>
              {b.payments.map((p) => <tr key={p.id} className="border-t border-line"><td className="py-1.5">{new Date(p.created_at).toLocaleString("en-IN")}</td><td className="capitalize">{p.kind}</td><td>{p.method ?? ""} {p.razorpay_payment_id && <span className="text-xs text-muted">{p.razorpay_payment_id}</span>}</td><td className="text-right">{p.kind === "refund" ? "−" : ""}{inr(p.amount)}</td></tr>)}
              {b.payments.filter((p) => p.note).map((p) => <tr key={"n" + p.id}><td colSpan={4} className="text-xs text-muted">{p.kind}: {p.note}</td></tr>)}
            </tbody></table>
            <p className="mt-2 font-semibold">Paid {inr(b.amount_paid)} of {inr(b.total)} · balance {inr(Math.max(0, b.total - b.amount_paid))}</p>
            {live && b.amount_paid < b.total && (
              <details className="mt-3"><summary className="cursor-pointer font-semibold underline">Record cash, cheque or bank transfer</summary>
                <div className="mt-3"><AForm action={recordOfflinePayment} submit="Record payment" reset>
                  <input type="hidden" name="booking_id" value={b.id} />
                  <div className="flex flex-wrap gap-2">
                    <input name="amount" type="number" min={1} placeholder="Amount ₹" className="input !w-36 !py-1.5" required />
                    <select name="method" className="input !w-auto !py-1.5"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option><option value="upi_direct">UPI (direct)</option></select>
                    <input name="note" placeholder="Reference / note" className="input !w-60 !py-1.5" />
                  </div>
                </AForm></div>
              </details>
            )}
          </section>
          <div className="flex flex-wrap gap-2">
            {b.invoice_no && <Link href={`/account/bookings/${b.ref}/invoice`} target="_blank" className="btn btn-ghost !py-2 text-sm">Invoice {b.invoice_no}</Link>}
            <Link href={`/account/bookings/${b.ref}/itinerary`} target="_blank" className="btn btn-ghost !py-2 text-sm">Itinerary / trip sheet</Link>
            {b.status === "confirmed" && <form action={setBookingStatus}><input type="hidden" name="booking_id" value={b.id} /><input type="hidden" name="status" value="completed" /><button className="btn btn-dark !py-2 text-sm">Mark trip completed</button></form>}
          </div>
          {live && (
            <section className="rounded-xl border border-full/40 bg-white p-5 text-sm">
              <h2 className="font-bold text-full">Cancel booking</h2>
              <AForm action={adminCancel} submit="Cancel booking" danger="Cancel this booking and release its buses?">
                <input type="hidden" name="booking_id" value={b.id} />
                <label className="flex items-center gap-2"><input type="radio" name="by" value="customer" defaultChecked /> Customer asked: refund {refund.pct}% ({inr(refund.amount)}) by the rules</label>
                <label className="flex items-center gap-2"><input type="radio" name="by" value="agency" /> We cancel or bus broke down: full refund ({inr(b.amount_paid)})</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="refund" defaultChecked /> Send the refund through Razorpay now (offline money is flagged for manual refund)</label>
              </AForm>
            </section>
          )}
        </div>
        <aside className="h-fit rounded-xl border border-line bg-white p-5"><QuoteBreakdown q={b.quote} /></aside>
      </div>
    </>
  );
}

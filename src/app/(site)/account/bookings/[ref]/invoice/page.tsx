import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { currentUser, requireUser } from "@/lib/auth";
import { bookingByRef } from "@/lib/bookings";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Invoice", robots: { index: false } };

export default async function Invoice({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const u = (await currentUser()) ?? (await requireUser(`/account/bookings/${ref}/invoice`));
  const admin = u.role === "owner" || u.role === "staff";
  const b = await bookingByRef(ref, admin ? undefined : u.id);
  if (!b || !b.invoice_no) notFound();
  const s = await getSettings();
  const q = b.quote;
  // Place of supply: compare GSTIN state codes when both exist. Confirm SAC and rate with your CA.
  const inter = Boolean(s.agency.gstin && b.college_gstin && s.agency.gstin.slice(0, 2) !== b.college_gstin.slice(0, 2));
  const refunds = b.payments.filter((p) => p.kind === "refund").reduce((a, p) => a + p.amount, 0);
  return (
    <div className="mx-auto max-w-3xl bg-white px-8 py-10 text-sm print:p-0">
      <div className="no-print mb-6 flex justify-end"><PrintButton /></div>
      <div className="flex justify-between gap-8 border-b-2 border-ink pb-6">
        <div><p className="display text-3xl">{s.agency.name}</p><p className="mt-1 whitespace-pre-line text-muted">{s.agency.address}{"\n"}{s.agency.phone} · {s.agency.email}</p>{s.agency.gstin && <p className="font-bold">GSTIN {s.agency.gstin}</p>}</div>
        <div className="text-right"><p className="text-xl font-bold">Tax invoice</p><p>{b.invoice_no}</p><p>{new Date(b.created_at).toLocaleDateString("en-IN")}</p></div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-6">
        <div><p className="eyebrow">Billed to</p><p className="font-bold">{b.college_name || b.contact_name}</p>{b.college_name && <p>Attn: {b.contact_name}</p>}<p>+91 {b.contact_phone}</p>{b.college_gstin && <p>GSTIN {b.college_gstin}</p>}</div>
        <div><p className="eyebrow">Service</p><p>{b.title}</p><p>{fmtDate(b.start_date)}{b.end_date !== b.start_date && ` to ${fmtDate(b.end_date)}`} · {b.group_size} people</p><p>Booking {b.ref} · SAC {s.agency.sac}</p><p>Place of supply: {inter ? "Inter-state" : s.agency.state}</p></div>
      </div>
      <table className="mt-8 w-full">
        <thead><tr className="border-b border-ink text-left"><th className="py-2">Description</th><th className="py-2 text-right">Amount</th></tr></thead>
        <tbody>
          {q.lines.map((l) => <tr key={l.vehicleId} className="border-b border-line"><td className="py-2">{l.seats}-seater coach with driver ({l.name})</td><td className="text-right">{inr(l.rate)}</td></tr>)}
          {q.perHead.map((p) => <tr key={p.name} className="border-b border-line"><td className="py-2">{p.name}, {inr(p.amount)} × {p.qty}</td><td className="text-right">{inr(p.total)}</td></tr>)}
          {q.discount > 0 && <tr className="border-b border-line"><td className="py-2">Discount</td><td className="text-right">− {inr(q.discount)}</td></tr>}
          <tr><td className="py-2 font-bold">Taxable value</td><td className="text-right font-bold">{inr(q.taxable)}</td></tr>
          {inter ? <tr><td>IGST {q.gstPct}%</td><td className="text-right">{inr(q.gst)}</td></tr> : <>
            <tr><td>CGST {q.gstPct / 2}%</td><td className="text-right">{inr(Math.floor(q.gst / 2))}</td></tr>
            <tr><td>SGST {q.gstPct / 2}%</td><td className="text-right">{inr(q.gst - Math.floor(q.gst / 2))}</td></tr></>}
          <tr className="border-t-2 border-ink text-base"><td className="py-2 font-bold">Total</td><td className="text-right font-bold">{inr(q.total)}</td></tr>
          <tr><td>Paid so far</td><td className="text-right">{inr(b.amount_paid)}</td></tr>
          {refunds > 0 && <tr><td>Refunded</td><td className="text-right">− {inr(refunds)}</td></tr>}
          <tr><td className="font-bold">Balance due</td><td className="text-right font-bold">{inr(Math.max(0, b.total - b.amount_paid))}</td></tr>
        </tbody>
      </table>
      <p className="mt-10 text-xs text-muted">This is a computer-generated invoice. Cancellation and refund rules at {process.env.SITE_URL}/terms.</p>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { inr } from "@/lib/format";

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void } } }

export default function PayButton({ refNo, kind, amount, expiresAt, agency, studentId, doneUrl }: { refNo: string; kind: string; amount: number; expiresAt?: string | null; agency: string; studentId?: number; doneUrl?: string }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState(false);
  useEffect(() => {
    if (!expiresAt) return;
    const t = () => setLeft(Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)));
    t(); const i = setInterval(t, 1000); return () => clearInterval(i);
  }, [expiresAt]);
  const done = () => { router.replace(doneUrl ?? `/account/bookings/${refNo}?paid=1`); router.refresh(); };
  const verify = async (body: object) => {
    const r = await fetch("/api/pay/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: refNo, kind, studentId, ...body }) });
    const j = await r.json();
    if (j.ok || j.pending) return done();
    setMsg(j.reason === "hold_lost" ? "Your hold expired and the bus was taken. Your money is being refunded and we'll call you with options." : j.error ?? "Payment failed");
    setBusy(false);
  };
  const pay = async () => {
    setBusy(true); setMsg(null);
    const r = await fetch("/api/pay/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: refNo, kind, studentId }) });
    const o = await r.json();
    if (!r.ok) { setMsg(o.error); setBusy(false); return; }
    if (o.test) { setTest(true); setBusy(false); return; }
    if (!window.Razorpay) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = res; s.onerror = rej; document.body.append(s); });
    new window.Razorpay!({
      key: o.key, order_id: o.orderId, amount: o.amount * 100, currency: "INR", name: agency, description: `Booking ${refNo}`, prefill: o.prefill,
      theme: { color: "#1f3d33" },
      handler: (p: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => verify({ orderId: p.razorpay_order_id, paymentId: p.razorpay_payment_id, signature: p.razorpay_signature }),
      modal: { ondismiss: () => setBusy(false) },
    }).open();
  };
  const expired = left === 0;
  return (
    <div className="grid gap-4">
      {left != null && (
        <p className={`rounded-xl p-3 text-center font-semibold ${expired ? "bg-full/10 text-full" : "bg-paper-2"}`} aria-live="polite">
          {expired ? "Your hold has expired." : <>Your buses are held for <span className="tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></>}
        </p>
      )}
      {test ? (
        <div className="rounded-xl border-2 border-dashed border-warn p-4">
          <p className="text-sm font-bold text-warn">Test checkout (no Razorpay keys set, development only)</p>
          <button className="btn btn-dark mt-3 w-full" onClick={() => { setBusy(true); verify({ test: true }); }} disabled={busy}>Simulate successful payment of {inr(amount)}</button>
        </div>
      ) : (
        <button className="btn btn-primary w-full !py-4 text-lg" onClick={pay} disabled={busy || expired}>{busy ? "Opening payment…" : `Pay ${inr(amount)}`}</button>
      )}
      <p className="text-center text-xs text-muted">UPI, cards and net banking through Razorpay. We never see your card details.</p>
      {msg && <p className="rounded-xl bg-full/10 p-3 text-sm font-semibold text-full">{msg}</p>}
    </div>
  );
}

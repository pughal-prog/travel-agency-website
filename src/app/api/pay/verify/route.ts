import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { amountDue, settle, studentDue } from "@/lib/checkout";
import { confirmPayment } from "@/lib/engine";
import { notifyBooking } from "@/lib/notify";
import { checkoutSignatureOk, fetchPayment, razorpayLive } from "@/lib/razorpay";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });
  const body = await req.json();

  if (body.test) {
    // Local test checkout: only when Razorpay keys are absent and not in production.
    if (razorpayLive || process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    if (body.kind === "student") {
      const st = await studentDue(Number(body.studentId), user.id, user.phone);
      if (!st) return NextResponse.json({ error: "Nothing to pay" }, { status: 400 });
      return NextResponse.json(await confirmPayment({ bookingId: st.booking_id, amount: st.amount, kind: "student_share", method: "test", paymentId: `test_${crypto.randomUUID()}`, studentId: st.id }));
    }
    const [b] = await sql<{ id: number; status: string; total: number; amount_paid: number; advance_due: number }[]>`select * from bookings where ref = ${body.ref} and user_id = ${user.id}`;
    if (!b) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    const amount = await amountDue(b, body.kind);
    const kind = b.status === "held" ? (body.kind === "full" ? "full" : "advance") : "balance";
    const r = await confirmPayment({ bookingId: b.id, amount, kind, method: "test", paymentId: `test_${crypto.randomUUID()}` });
    if (r.ok) await notifyBooking(b.id, kind === "balance" ? "payment" : "confirmed");
    return NextResponse.json(r);
  }

  const { orderId, paymentId, signature } = body as Record<string, string>;
  if (!orderId || !paymentId || !signature || !checkoutSignatureOk(orderId, paymentId, signature))
    return NextResponse.json({ error: "Payment could not be verified" }, { status: 400 });
  // Ask Razorpay's server, never the browser, whether the money actually landed.
  const p = await fetchPayment(paymentId);
  if (p.order_id !== orderId || p.status !== "captured")
    return NextResponse.json({ pending: true, note: "Payment received, waiting for bank confirmation. We'll confirm by SMS." });
  return NextResponse.json(await settle(orderId, paymentId, p.method, p.amount));
}

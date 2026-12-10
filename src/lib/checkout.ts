import "server-only";
import { sql } from "./db";
import { confirmPayment } from "./engine";
import { issueRefund } from "./refunds";
import { notifyBooking } from "./notify";

/** Turn a captured Razorpay payment into a confirmed booking. Safe to call from both the webhook and the checkout callback. */
export async function settle(orderId: string, paymentId: string, method: string, paise: number) {
  const [row] = await sql<{ booking_id: number; kind: "advance" | "full" | "balance" | "student_share"; amount: number; student_id: number | null }[]>`
    select booking_id, kind, amount, student_id from payments where razorpay_order_id = ${orderId} order by id limit 1`;
  if (!row) return { ok: false, reason: "unknown_order" };
  const amount = Math.round(paise / 100);
  const r = await confirmPayment({ bookingId: row.booking_id, amount, kind: row.kind, method, orderId, paymentId, studentId: row.student_id });
  await sql`delete from payments where razorpay_order_id = ${orderId} and status = 'created'`;
  if (!r.ok && r.reason === "hold_lost") await issueRefund(row.booking_id, amount);
  if (r.ok && !("duplicate" in r && r.duplicate)) await notifyBooking(row.booking_id, row.kind === "balance" ? "payment" : "confirmed");
  return r;
}

/** Student share: the student's row must be unpaid and belong to the signed-in phone. */
export async function studentDue(studentId: number, userId: number, phone: string | null) {
  const [st] = await sql<{ id: number; amount_due: number; paid: boolean; booking_id: number; status: string; ref: string; total: number; amount_paid: number }[]>`
    select s.id, s.amount_due, s.paid, b.id booking_id, b.status, b.ref, b.total, b.amount_paid from students s
    join trips t on t.id = s.trip_id join bookings b on b.id = t.booking_id
    where s.id = ${studentId} and (s.user_id = ${userId} or (${phone}::text is not null and s.phone = ${phone}))`;
  if (!st || st.paid || st.status !== "confirmed") return null;
  return { ...st, amount: Math.min(st.amount_due, st.total - st.amount_paid) };
}

export async function amountDue(b: { status: string; total: number; amount_paid: number; advance_due: number }, kind: string) {
  if (b.status === "held") return kind === "full" ? b.total : b.advance_due;
  if (b.status === "confirmed" && kind === "balance") return b.total - b.amount_paid;
  return 0;
}

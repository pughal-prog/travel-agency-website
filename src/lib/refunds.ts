import "server-only";
import { sql } from "./db";
import { razorpayLive, refundPayment } from "./razorpay";

/** Refund `amount` across the booking's captured online payments, newest first. Offline money is flagged for a manual refund. */
export async function issueRefund(bookingId: number, amount: number) {
  let left = amount;
  const pays = await sql<{ id: number; amount: number; razorpay_payment_id: string | null }[]>`
    select id, amount, razorpay_payment_id from payments where booking_id = ${bookingId} and status = 'captured' and kind <> 'refund' order by created_at desc`;
  for (const p of pays) {
    if (left <= 0) break;
    const amt = Math.min(left, p.amount);
    const online = razorpayLive && p.razorpay_payment_id?.startsWith("pay_");
    let note = online ? "Refunded through Razorpay" : "Manual refund due (offline or test payment)";
    if (online) {
      try { await refundPayment(p.razorpay_payment_id!, amt); } catch (e) { note = `Razorpay refund failed, do it manually: ${(e as Error).message.slice(0, 120)}`; }
    }
    await sql`insert into payments (booking_id, amount, kind, status, note) values (${bookingId}, ${amt}, 'refund', 'refunded', ${note})`;
    left -= amt;
  }
}

import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { amountDue, studentDue } from "@/lib/checkout";
import { createOrder, publicKey, razorpayLive } from "@/lib/razorpay";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });
  const { ref, kind, studentId } = await req.json();
  if (kind === "student") {
    const st = await studentDue(Number(studentId), user.id, user.phone);
    if (!st || st.amount <= 0) return NextResponse.json({ error: "Nothing to pay for this student" }, { status: 400 });
    if (!razorpayLive) {
      if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });
      return NextResponse.json({ test: true, amount: st.amount });
    }
    const order = await createOrder(st.amount, st.ref, { booking: st.ref, kind: "student_share", student: String(st.id) });
    await sql`insert into payments (booking_id, amount, kind, razorpay_order_id, status, student_id) values (${st.booking_id}, ${st.amount}, 'student_share', ${order.id}, 'created', ${st.id})`;
    return NextResponse.json({ key: publicKey, orderId: order.id, amount: st.amount, prefill: { contact: user.phone ? "+91" + user.phone : "", email: user.email ?? "" } });
  }
  const [b] = await sql<{ id: number; ref: string; status: string; total: number; amount_paid: number; advance_due: number; hold_expires_at: Date | null; contact_name: string; contact_email: string | null; contact_phone: string }[]>`
    select * from bookings where ref = ${String(ref)} and user_id = ${user.id}`;
  if (!b) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  if (b.status === "held" && b.hold_expires_at && b.hold_expires_at < new Date()) return NextResponse.json({ error: "Your hold has expired. Please start again." }, { status: 410 });
  const amount = await amountDue(b, String(kind));
  if (amount <= 0) return NextResponse.json({ error: "Nothing to pay" }, { status: 400 });
  const k = b.status === "held" ? (kind === "full" ? "full" : "advance") : "balance";
  if (!razorpayLive) {
    if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });
    return NextResponse.json({ test: true, amount });
  }
  const order = await createOrder(amount, b.ref, { booking: b.ref, kind: k });
  await sql`insert into payments (booking_id, amount, kind, razorpay_order_id, status) values (${b.id}, ${amount}, ${k}, ${order.id}, 'created')`;
  return NextResponse.json({ key: publicKey, orderId: order.id, amount, prefill: { name: b.contact_name, email: b.contact_email ?? "", contact: "+91" + b.contact_phone } });
}

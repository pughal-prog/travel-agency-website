import { sql } from "./db";
import type { Quote } from "./engine";

export type BookingRow = {
  id: number; ref: string; status: string; start_date: string; end_date: string; group_size: number; total: number; amount_paid: number;
  advance_due: number; quote: Quote; hold_expires_at: Date | null; contact_name: string | null; contact_phone: string | null; contact_email: string | null;
  college_name: string | null; college_gstin: string | null; pickup_point: string | null; notes: string | null; invoice_no: string | null;
  created_at: Date; title: string; slug: string; package_id: number; destination: string; source: string; user_id: number | null;
};

export async function bookingByRef(ref: string, userId?: number) {
  const [b] = await sql<BookingRow[]>`
    select b.*, p.title, p.slug, d.name destination from bookings b join packages p on p.id = b.package_id join destinations d on d.id = p.destination_id
    where b.ref = ${ref} ${userId ? sql`and b.user_id = ${userId}` : sql``}`;
  if (!b) return null;
  const payments = await sql<{ id: number; amount: number; kind: string; method: string | null; status: string; note: string | null; created_at: Date; razorpay_payment_id: string | null }[]>`
    select * from payments where booking_id = ${b.id} and status <> 'created' order by created_at`;
  return { ...b, payments };
}

export const statusTone: Record<string, string> = {
  held: "s-limited", confirmed: "s-available", completed: "s-available", cancelled: "s-full", expired: "s-full",
};

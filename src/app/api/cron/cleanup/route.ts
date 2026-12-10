import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { cleanupExpiredHolds, notifyWaitlist } from "@/lib/engine";
import { addDays, todayIST } from "@/lib/dates";

// Vercel Cron (see vercel.json) or any scheduler: releases expired holds and flags overdue balances.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  await cleanupExpiredHolds();
  await sql`delete from otp_codes where expires_at < now() - interval '1 day'`;
  const due = await sql`select ref, contact_phone, start_date, total - amount_paid as balance from bookings
                        where status = 'confirmed' and amount_paid < total and start_date - current_date in (15, 7, 3)`;
  for (const b of due) console.log(`[reminder] ${b.ref} ${b.contact_phone}: balance ${b.balance} due before ${b.start_date}`);
  // Split payments: nudge students who haven't paid, every 2 days until the balance due date.
  const students = await sql<{ id: number; name: string; phone: string; amount_due: number; share_token: string; title: string }[]>`
    update students s set reminded_at = now() from trips t join bookings b on b.id = t.booking_id join packages p on p.id = b.package_id
    where s.trip_id = t.id and not s.paid and not s.is_free and s.amount_due > 0 and s.phone is not null and b.status = 'confirmed'
      and b.start_date > current_date and (s.reminded_at is null or s.reminded_at < now() - interval '2 days')
    returning s.id, s.name, s.phone, s.amount_due, t.share_token, p.title`;
  for (const st of students) console.log(`[sms] ${st.phone}: ${st.name}, your share of ₹${st.amount_due} for ${st.title} is pending: ${process.env.SITE_URL}/t/${st.share_token}`);
  await notifyWaitlist(Array.from({ length: 60 }, (_, i) => addDays(todayIST(), i + 1)));
  return NextResponse.json({ reminders: due.length, studentReminders: students.length });
}

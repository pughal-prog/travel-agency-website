import "server-only";
import { sql } from "./db";
import { fmtDate } from "./dates";
import { inr } from "./format";

/** Email via Resend, SMS via MSG91. Both optional: without keys messages go to the server log. */
async function email(to: string, subject: string, html: string) {
  if (!process.env.RESEND_API_KEY) return console.log(`[email] ${to}: ${subject}`);
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html }),
  }).catch((e) => console.error("[email]", e));
}
async function sms(phone: string, text: string) {
  // MSG91 needs DLT-approved templates in India. Wire your Flow template id here once approved.
  console.log(`[sms] ${phone}: ${text}`);
}

export async function notifyBooking(bookingId: number, event: "confirmed" | "payment" | "cancelled") {
  const [b] = await sql<{ ref: string; title: string; start_date: string; total: number; amount_paid: number; contact_email: string | null; contact_phone: string | null; contact_name: string | null }[]>`
    select b.ref, p.title, b.start_date, b.total, b.amount_paid, b.contact_email, b.contact_phone, b.contact_name
    from bookings b join packages p on p.id = b.package_id where b.id = ${bookingId}`;
  if (!b) return;
  const site = process.env.SITE_URL ?? "";
  const line =
    event === "cancelled" ? `Booking ${b.ref} is cancelled.`
    : `Booking ${b.ref} for ${b.title} on ${fmtDate(b.start_date)} is ${event === "confirmed" ? "confirmed" : "updated"}. Paid ${inr(b.amount_paid)} of ${inr(b.total)}.`;
  if (b.contact_phone) await sms(b.contact_phone, line);
  if (b.contact_email)
    await email(b.contact_email, `${b.ref}: ${event === "cancelled" ? "cancelled" : "booking confirmed"}`,
      `<p>Hi ${b.contact_name ?? ""},</p><p>${line}</p><p><a href="${site}/account/bookings/${b.ref}">View booking, itinerary and invoice</a></p>`);
}

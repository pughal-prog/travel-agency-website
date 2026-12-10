"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { currentUser, endSession, normalisePhone, requireUser } from "@/lib/auth";
import { BookingError, cancelBooking, createHold } from "@/lib/engine";
import { issueRefund } from "@/lib/refunds";
import { notifyBooking } from "@/lib/notify";

export type FormState = { ok?: boolean; error?: string } | undefined;

const Enquiry = z.object({
  kind: z.enum(["contact", "quote"]), name: z.string().trim().min(2).max(100), phone: z.string().trim().regex(/^[+\d\s-]{10,16}$/, "Enter a valid phone number"),
  email: z.string().trim().email().max(200).optional().or(z.literal("")), college: z.string().trim().max(200).optional(),
  group_size: z.coerce.number().int().min(1).max(5000).optional().or(z.literal("").transform(() => undefined)),
  travel_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
  message: z.string().trim().max(3000).optional(), website: z.string().max(0).optional(), // honeypot
});

export async function submitEnquiry(_: FormState, fd: FormData): Promise<FormState> {
  const r = Enquiry.safeParse(Object.fromEntries(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const e = r.data;
  await sql`insert into enquiries (kind, name, phone, email, college, group_size, travel_date, message)
            values (${e.kind}, ${e.name}, ${e.phone}, ${e.email || null}, ${e.college || null}, ${e.group_size ?? null}, ${e.travel_date ?? null}, ${e.message || null})`;
  return { ok: true };
}

const Book = z.object({
  pkg: z.coerce.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), group: z.coerce.number().int().min(1).max(1000),
  v: z.string().regex(/^\d+(,\d+)*$/), coupon: z.string().max(40).optional(), pickup_id: z.coerce.number().int().optional().or(z.literal("").transform(() => undefined)), insurance: z.string().optional(), pay: z.enum(["advance", "full"]),
  name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(200).optional().or(z.literal("")),
  college: z.string().trim().max(200).optional(), gstin: z.string().trim().toUpperCase().regex(/^[0-9A-Z]{15}$/, "GSTIN has 15 letters and digits").optional().or(z.literal("")),
  pickup: z.string().trim().max(300).optional(), notes: z.string().trim().max(1000).optional(), terms: z.literal("on", { message: "Please accept the cancellation terms" }),
});

export async function createBooking(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = Book.safeParse(Object.fromEntries(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const b = r.data;
  const phone = user.phone ?? normalisePhone(String(fd.get("phone") ?? ""));
  if (!phone) return { error: "Enter a 10-digit mobile number for trip updates" };
  if (!user.phone) await sql`update users set phone = ${phone} where id = ${user.id} and not exists (select 1 from users where phone = ${phone})`;
  let ref: string;
  try {
    ({ ref } = await createHold({
      pkgId: b.pkg, startDate: b.date, group: b.group, vehicleIds: b.v.split(",").map(Number), couponCode: b.coupon || undefined, userId: user.id, pickupId: b.pickup_id ?? null, insurance: b.insurance === "1",
      referrerId: await referrerFromCookie(),
      contact: { name: b.name, phone, email: b.email || undefined, college: b.college, gstin: b.gstin || undefined, pickup: b.pickup, notes: b.notes },
    }));
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  if (b.name && !user.name) await sql`update users set name = ${b.name}, email = coalesce(email, ${b.email || null}) where id = ${user.id}`;
  redirect(`/pay/${ref}?kind=${b.pay}`);
}

export async function cancelMine(fd: FormData) {
  const user = await requireUser();
  const [b] = await sql<{ id: number; status: string; ref: string }[]>`select id, status, ref from bookings where ref = ${String(fd.get("ref"))} and user_id = ${user.id}`;
  if (!b || !["held", "confirmed"].includes(b.status)) redirect("/account");
  const r = await cancelBooking(b.id, false, user.id);
  if (r.amount > 0) await issueRefund(b.id, r.amount);
  await notifyBooking(b.id, "cancelled");
  redirect(`/account/bookings/${b.ref}?cancelled=1`);
}

export async function logout() {
  await endSession();
  redirect("/");
}

export async function me() { return currentUser(); }

async function referrerFromCookie() {
  const code = (await cookies()).get("yt_ref")?.value;
  if (!code) return null;
  const [u] = await sql<{ id: number }[]>`select id from users where referral_code = ${code.toUpperCase()}`;
  return u?.id ?? null;
}

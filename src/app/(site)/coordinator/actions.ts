"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseStudents, saveFile, splitEqually, tripByShare, tripForCoordinator } from "@/lib/trips";
import { getSettings } from "@/lib/settings";
import { isISODate } from "@/lib/dates";

export type S = { ok?: boolean; error?: string; msg?: string } | undefined;
const num = (fd: FormData, k: string) => Number(fd.get(k));

async function own(fd: FormData) {
  const u = await requireUser("/coordinator");
  const t = await tripForCoordinator(num(fd, "trip_id"), u.id);
  if (!t) throw new Error("Trip not found");
  return { u, t };
}
const done = (id: number, msg?: string): S => { revalidatePath(`/coordinator/${id}`); return { ok: true, msg }; };

export async function importStudents(_: S, fd: FormData): Promise<S> {
  const { t } = await own(fd);
  const rows = parseStudents(String(fd.get("list") ?? ""));
  if (!rows.length) return { error: "Paste at least one row: name, phone, emergency contact" };
  for (const r of rows)
    await sql`insert into students (trip_id, name, phone, emergency_contact, parent_name) values (${t.id}, ${r.name}, ${r.phone}, ${r.emergency_contact}, ${r.parent_name})
              on conflict (trip_id, phone) where phone is not null do update set name = excluded.name, emergency_contact = coalesce(excluded.emergency_contact, students.emergency_contact), parent_name = coalesce(excluded.parent_name, students.parent_name)`;
  await splitEqually(t.id);
  return done(t.id, `${rows.length} students added. Shares recalculated.`);
}

export async function studentAction(fd: FormData) {
  const { t } = await own(fd);
  const id = num(fd, "student_id"), op = String(fd.get("op"));
  if (op === "free") await sql`update students set is_free = not is_free where id = ${id} and trip_id = ${t.id} and not paid`;
  if (op === "remove") await sql`delete from students where id = ${id} and trip_id = ${t.id} and not paid`;
  if (op === "amount") await sql`update students set amount_due = ${Math.max(0, num(fd, "amount"))} where id = ${id} and trip_id = ${t.id} and not paid`;
  if (op !== "amount") await splitEqually(t.id);
  revalidatePath(`/coordinator/${t.id}`);
}

export async function resplit(fd: FormData) { const { t } = await own(fd); await splitEqually(t.id); revalidatePath(`/coordinator/${t.id}`); }

export async function remind(_: S, fd: FormData): Promise<S> {
  const { t } = await own(fd);
  const pending = await sql<{ id: number; name: string; phone: string | null; amount_due: number }[]>`
    update students set reminded_at = now() where trip_id = ${t.id} and not paid and not is_free and amount_due > 0 returning id, name, phone, amount_due`;
  for (const p of pending) if (p.phone) console.log(`[sms] ${p.phone}: Hi ${p.name}, your share of ₹${p.amount_due} for ${t.title} is pending. Pay: ${process.env.SITE_URL}/t/${t.share_token}`);
  return done(t.id, `Reminder sent to ${pending.length} students.`);
}

export async function uploadPermission(_: S, fd: FormData): Promise<S> {
  const { u, t } = await own(fd);
  try {
    const id = await saveFile(fd.get("file") as File, u.id, t.id);
    await sql`update trips set permission_file_id = ${id} where id = ${t.id}`;
  } catch (e) { return { error: (e as Error).message }; }
  return done(t.id, "Permission letter uploaded.");
}

/* ---- student side (/t/[token]) ---- */

export async function joinTrip(_: S, fd: FormData): Promise<S> {
  const token = String(fd.get("token"));
  const u = await requireUser(`/t/${token}`);
  const t = await tripByShare(token);
  if (!t || t.booking_status !== "confirmed") return { error: "This trip link is not active" };
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter your full name" };
  const phone = u.phone ?? (String(fd.get("phone") ?? "").replace(/\D/g, "").slice(-10) || null);
  const [{ share }] = await sql<{ share: number | null }[]>`select mode() within group (order by amount_due) share from students where trip_id = ${t.id} and not paid and not is_free`;
  await sql`insert into students (trip_id, name, phone, user_id, emergency_contact, parent_name, amount_due)
            values (${t.id}, ${name}, ${phone}, ${u.id}, ${String(fd.get("emergency") || "") || null}, ${String(fd.get("parent") || "") || null}, ${share ?? 0})
            on conflict (trip_id, phone) where phone is not null do update set user_id = excluded.user_id, name = excluded.name,
              emergency_contact = coalesce(excluded.emergency_contact, students.emergency_contact), parent_name = coalesce(excluded.parent_name, students.parent_name)`;
  if (!share) await splitEqually(t.id);
  revalidatePath(`/t/${token}`);
  return { ok: true };
}

export async function uploadConsent(_: S, fd: FormData): Promise<S> {
  const u = await requireUser("/account");
  const sid = num(fd, "student_id");
  const [st] = await sql<{ id: number; trip_id: number; token: string }[]>`
    select s.id, s.trip_id, t.share_token token from students s join trips t on t.id = s.trip_id join bookings b on b.id = t.booking_id
    where s.id = ${sid} and (s.user_id = ${u.id} or s.phone = ${u.phone} or t.coordinator_id = ${u.id} or b.user_id = ${u.id})`;
  if (!st) return { error: "Not allowed" };
  try {
    const id = await saveFile(fd.get("file") as File, u.id, st.trip_id);
    await sql`update students set consent_file_id = ${id} where id = ${st.id}`;
  } catch (e) { return { error: (e as Error).message }; }
  revalidatePath(`/t/${st.token}`); revalidatePath(`/coordinator/${st.trip_id}`);
  return { ok: true, msg: "Consent form uploaded." };
}

/* ---- reviews, waitlist ---- */

export async function submitReview(_: S, fd: FormData): Promise<S> {
  const u = await requireUser("/account");
  const rating = num(fd, "rating"), body = String(fd.get("body") ?? "").trim().slice(0, 1500);
  if (!(rating >= 1 && rating <= 5)) return { error: "Pick a star rating" };
  const [b] = await sql<{ id: number; package_id: number; contact_name: string; college_name: string | null }[]>`
    select id, package_id, contact_name, college_name from bookings where ref = ${String(fd.get("ref"))} and user_id = ${u.id} and status = 'completed'`;
  if (!b) return { error: "You can review a trip once it's completed" };
  const author = [b.contact_name?.split(" ")[0], b.college_name].filter(Boolean).join(", ");
  await sql`insert into reviews (booking_id, user_id, package_id, rating, body, author) values (${b.id}, ${u.id}, ${b.package_id}, ${rating}, ${body || null}, ${author})
            on conflict (booking_id) do update set rating = excluded.rating, body = excluded.body, status = 'pending'`;
  return { ok: true, msg: "Thanks! Your review will appear after a quick check." };
}

export async function joinWaitlist(_: S, fd: FormData): Promise<S> {
  const pkg = num(fd, "pkg"), group = num(fd, "group"), date = String(fd.get("date"));
  const name = String(fd.get("name") ?? "").trim(), phone = String(fd.get("phone") ?? "").replace(/\D/g, "").slice(-10);
  if (!pkg || !isISODate(date) || !(group > 0) || name.length < 2 || phone.length !== 10) return { error: "Fill in every field" };
  await sql`insert into waitlist (package_id, date, group_size, name, phone) values (${pkg}, ${date}, ${group}, ${name}, ${phone})`;
  return { ok: true };
}

/* ---- ambassador ---- */
export async function becomeAmbassador() {
  const u = await requireUser("/account");
  const s = await getSettings();
  for (let i = 0; i < 5; i++) {
    const code = (u.name?.replace(/[^A-Za-z]/g, "").slice(0, 4) || "YT").toUpperCase() + Math.floor(1000 + Math.random() * 9000);
    try { await sql`update users set referral_code = ${code} where id = ${u.id} and referral_code is null`; break; } catch { /* clash, retry */ }
  }
  void s;
  redirect("/account#ambassador");
}

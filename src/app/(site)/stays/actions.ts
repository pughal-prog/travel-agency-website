"use server";
import { sql } from "@/lib/db";
import { dateRange, isISODate, todayIST } from "@/lib/dates";

export async function requestStay(_: { ok?: boolean; error?: string } | undefined, fd: FormData) {
  const pid = Number(fd.get("partner_id")), date = String(fd.get("date")), nights = Math.min(14, Math.max(1, Number(fd.get("nights")) || 1));
  const guests = Number(fd.get("guests")), name = String(fd.get("name") ?? "").trim(), phone = String(fd.get("phone") ?? "").replace(/\D/g, "").slice(-10);
  if (!isISODate(date) || date <= todayIST() || !(guests > 0) || name.length < 2 || phone.length !== 10) return { error: "Fill in every field" };
  const taken = await sql`select 1 from partner_days where partner_id = ${pid} and date = any(${dateRange(date, nights)}::date[])`;
  if (taken.length) return { error: "Those nights are no longer free" };
  await sql`insert into partner_requests (partner_id, date, nights, guests, name, phone, note) values (${pid}, ${date}, ${nights}, ${guests}, ${name}, ${phone}, ${String(fd.get("note") ?? "").slice(0, 300) || null})`;
  return { ok: true };
}

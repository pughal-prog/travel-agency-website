"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { sql } from "@/lib/db";
import { audit, checkPassword, hashPassword, normalisePhone, requireAdmin, sign, startSession, verify, type Role } from "@/lib/auth";
import { BookingError, cancelBooking, confirmPayment, createHold, fyLabel, notifyWaitlist, type Quote } from "@/lib/engine";
import { issueRefund } from "@/lib/refunds";
import { notifyBooking } from "@/lib/notify";
import { getSettings, saveSetting, type Settings } from "@/lib/settings";
import { lines, slugify } from "@/lib/format";
import { dateRange, daysBetween, isISODate } from "@/lib/dates";

export type R = { ok?: boolean; error?: string; [k: string]: unknown } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => (fd.get(k) === "" || fd.get(k) == null ? null : Number(fd.get(k)));
const d = (fd: FormData, k: string) => (isISODate(s(fd, k)) ? s(fd, k) : null);

/* ---------------- login: password, then authenticator code ---------------- */

export async function adminLogin(_: R, fd: FormData): Promise<R> {
  const jar = await cookies();
  if (fd.get("step") === "password") {
    const [u] = await sql<{ id: number; password_hash: string; totp_secret: string | null; role: Role }[]>`
      select id, password_hash, totp_secret, role from users where lower(email) = ${s(fd, "email").toLowerCase()} and role in ('owner','staff')`;
    if (!u || !checkPassword(s(fd, "password"), u.password_hash)) return { error: "Wrong email or password" };
    const secret = u.totp_secret ?? authenticator.generateSecret();
    jar.set("yt_pending", await sign({ uid: u.id, secret, setup: !u.totp_secret }, "600s"), { httpOnly: true, sameSite: "lax", path: "/admin", maxAge: 600 });
    if (u.totp_secret) return { step: "totp" };
    const uri = authenticator.keyuri(s(fd, "email"), "Yatra Admin", secret);
    return { step: "setup", qr: await QRCode.toDataURL(uri), secret };
  }
  const p = await verify<{ uid: number; secret: string; setup: boolean }>(jar.get("yt_pending")?.value);
  if (!p) return { error: "Session timed out, sign in again" };
  if (!authenticator.check(s(fd, "code").replace(/\s/g, ""), p.secret)) return { error: "That code is not right", step: p.setup ? "setup" : "totp" };
  if (p.setup) await sql`update users set totp_secret = ${p.secret} where id = ${p.uid}`;
  const [u] = await sql<{ id: number; role: Role }[]>`select id, role from users where id = ${p.uid}`;
  jar.delete("yt_pending");
  await startSession(u);
  redirect("/admin");
}

/* ---------------- calendar ---------------- */

export async function setCalendar(input: { vehicleIds: number[]; dates: string[]; status: "available" | "blocked" | "booked"; note?: string }): Promise<R> {
  const u = await requireAdmin();
  if (!input.vehicleIds.length || !input.dates.every(isISODate)) return { error: "Nothing selected" };
  const existing = await sql<{ vehicle_id: number; date: string; status: string; booking_id: number | null; ref: string | null }[]>`
    select vb.vehicle_id, vb.date, vb.status, vb.booking_id, b.ref from vehicle_bookings vb left join bookings b on b.id = vb.booking_id
    where vb.vehicle_id = any(${input.vehicleIds}) and vb.date = any(${input.dates}::date[])
      and not (vb.status = 'held' and vb.hold_expires_at < now())`;
  const tied = existing.filter((e) => e.booking_id);
  if (tied.length) {
    // Never override a customer booking silently: the admin has to move or cancel it first.
    const refs = [...new Set(tied.map((t) => t.ref))];
    return { error: `These dates include customer bookings: ${refs.join(", ")}. Reassign or cancel them first.`, refs };
  }
  await sql.begin(async (tx) => {
    await tx`delete from vehicle_bookings where booking_id is null and vehicle_id = any(${input.vehicleIds}) and date = any(${input.dates}::date[])`;
    await tx`delete from vehicle_bookings where status = 'held' and hold_expires_at < now() and vehicle_id = any(${input.vehicleIds}) and date = any(${input.dates}::date[])`;
    if (input.status !== "available") {
      const rows = input.vehicleIds.flatMap((vid) => input.dates.map((date) => ({ vehicle_id: vid, date, status: input.status, note: input.note || null, created_by: u.id })));
      await tx`insert into vehicle_bookings ${tx(rows)}`;
    }
  });
  if (input.status === "available") await notifyWaitlist(input.dates);
  await audit(u.id, "calendar", "vehicle_bookings", input.vehicleIds.join(","), existing.map((e) => ({ v: e.vehicle_id, d: e.date, s: e.status })), input);
  revalidatePath("/admin/calendar");
  return { ok: true };
}

/* ---------------- vehicles ---------------- */

export async function saveVehicle(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  const v = { name: s(fd, "name"), registration_no: s(fd, "registration_no") || null, seats: n(fd, "seats"), ac: fd.get("ac") === "on", features: lines(fd.get("features")), image: s(fd, "image") || null, active: fd.get("active") === "on" };
  if (!v.name || !v.seats || v.seats < 1) return { error: "Name and seats are required" };
  try {
    if (id) await sql`update vehicles set ${sql(v)} where id = ${id}`;
    else await sql`insert into vehicles ${sql(v)}`;
  } catch { return { error: "That registration number is already used" }; }
  await audit(u.id, id ? "update" : "create", "vehicle", id, undefined, v);
  revalidatePath("/admin/vehicles");
  return { ok: true };
}

/* ---------------- packages and itinerary ---------------- */

type ItemIn = { start_time: string; end_time?: string; title: string; type: string; location_name?: string; lat?: number | null; lng?: number | null; notes?: string; image?: string; is_optional?: boolean };
type DayIn = { title?: string; items: ItemIn[] };

export async function savePackage(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  let days: DayIn[], perHead: { name: string; amount: number; enabled: boolean }[], prices: { seats: number; rate: number | null }[];
  try {
    days = JSON.parse(s(fd, "days"));
    perHead = JSON.parse(s(fd, "per_head"));
    prices = JSON.parse(s(fd, "prices"));
  } catch { return { error: "Could not read the itinerary" }; }
  const p = {
    destination_id: n(fd, "destination_id"), title: s(fd, "title"), slug: slugify(s(fd, "slug") || s(fd, "title")), summary: s(fd, "summary") || null,
    duration_days: Math.max(1, days.length), themes: s(fd, "themes").split(",").map((t) => t.trim()).filter(Boolean),
    inclusions: lines(fd.get("inclusions")), exclusions: lines(fd.get("exclusions")), per_head_items: sql.json(perHead.filter((i) => i.name)),
    advance_pct: Math.min(100, Math.max(10, n(fd, "advance_pct") ?? 30)), image: s(fd, "image") || null, featured: fd.get("featured") === "on",
    seo_title: s(fd, "seo_title") || null, seo_description: s(fd, "seo_description") || null, status: fd.get("status") === "published" ? "published" : "draft",
  };
  if (!p.title || !p.destination_id) return { error: "Title and destination are required" };
  for (const day of days) for (const it of day.items) if (!it.title || !/^\d{2}:\d{2}$/.test(it.start_time)) return { error: `Every stop needs a title and a start time (check "${it.title || "untitled"}")` };
  let pid = id;
  try {
    await sql.begin(async (tx) => {
      if (pid) await tx`update packages set ${tx(p as never)} where id = ${pid}`;
      else pid = (await tx<{ id: number }[]>`insert into packages ${tx(p as never)} returning id`)[0].id;
      await tx`delete from package_prices where package_id = ${pid}`;
      const pr = prices.filter((x) => x.rate != null && x.rate >= 0).map((x) => ({ package_id: pid, seats: x.seats, rate: x.rate }));
      if (pr.length) await tx`insert into package_prices ${tx(pr)}`;
      await tx`delete from itinerary_days where package_id = ${pid}`;
      for (const [i, day] of days.entries()) {
        const [{ id: dayId }] = await tx<{ id: number }[]>`insert into itinerary_days (package_id, day_number, title) values (${pid}, ${i + 1}, ${day.title || null}) returning id`;
        const items = day.items.map((it, j) => ({
          day_id: dayId, start_time: it.start_time, end_time: it.end_time || null, title: it.title, type: it.type, location_name: it.location_name || null,
          lat: it.lat ?? null, lng: it.lng ?? null, notes: it.notes || null, image: it.image || null, is_optional: Boolean(it.is_optional), sort_order: j,
        }));
        if (items.length) await tx`insert into itinerary_items ${tx(items)}`;
      }
    });
  } catch (e) {
    return { error: (e as { code?: string }).code === "23505" ? "Another package already uses this URL slug" : (e as Error).message };
  }
  await audit(u.id, id ? "update" : "create", "package", pid, undefined, { title: p.title, status: p.status, prices });
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/packages/${pid}?saved=1`);
  return { ok: true };
}

export async function saveDestination(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  const v = { name: s(fd, "name"), state: s(fd, "state"), slug: slugify(s(fd, "slug") || s(fd, "name")), blurb: s(fd, "blurb") || null, image: s(fd, "image") || null, status: fd.get("status") === "draft" ? "draft" : "published" };
  if (!v.name || !v.state) return { error: "Name and state are required" };
  try {
    if (id) await sql`update destinations set ${sql(v)} where id = ${id}`;
    else await sql`insert into destinations ${sql(v)}`;
  } catch { return { error: "That slug is already used" }; }
  await audit(u.id, id ? "update" : "create", "destination", id, undefined, v);
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ---------------- offers and coupons ---------------- */

export async function saveOffer(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  const v = {
    seats: n(fd, "seats"), label: s(fd, "label"), kind: s(fd, "kind"), discount_pct: n(fd, "discount_pct") ?? 0,
    days_of_week: fd.getAll("dow").map(Number), min_days_before: n(fd, "min_days_before"), min_group: n(fd, "min_group"),
    perks: s(fd, "perks") || null, valid_from: d(fd, "valid_from"), valid_to: d(fd, "valid_to"), active: fd.get("active") === "on",
  };
  if (!v.seats || !v.label) return { error: "Seats and label are required" };
  if (fd.get("delete") === "1" && id) await sql`delete from vehicle_offers where id = ${id}`;
  else if (id) await sql`update vehicle_offers set ${sql(v as never)} where id = ${id}`;
  else await sql`insert into vehicle_offers ${sql(v as never)}`;
  await audit(u.id, "save", "offer", id, undefined, v);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveCoupon(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  if (fd.get("delete") === "1" && id) { await sql`delete from coupons where id = ${id}`; revalidatePath("/admin/coupons"); return { ok: true }; }
  const ints = (k: string) => s(fd, k).split(",").map((x) => parseInt(x)).filter((x) => !isNaN(x));
  const v = {
    code: s(fd, "code").toUpperCase().replace(/\s/g, ""), discount_type: s(fd, "discount_type") === "flat" ? "flat" : "pct", value: n(fd, "value"),
    applies_seats: ints("applies_seats"), applies_packages: ints("applies_packages"), valid_from: d(fd, "valid_from"), valid_to: d(fd, "valid_to"),
    travel_from: d(fd, "travel_from"), travel_to: d(fd, "travel_to"), usage_limit: n(fd, "usage_limit"), per_customer_limit: n(fd, "per_customer_limit"),
    min_group: n(fd, "min_group"), status: fd.get("status") === "paused" ? "paused" : "active",
  };
  if (!v.code || !v.value || v.value < 1) return { error: "Code and value are required" };
  if (v.discount_type === "pct" && v.value > 100) return { error: "A percentage can't be over 100" };
  try {
    if (id) await sql`update coupons set ${sql(v as never)} where id = ${id}`;
    else await sql`insert into coupons ${sql(v as never)}`;
  } catch { return { error: "That code already exists" }; }
  await audit(u.id, "save", "coupon", id ?? v.code, undefined, v);
  revalidatePath("/admin/coupons");
  return { ok: true };
}

/* ---------------- bookings ---------------- */

export async function recordOfflinePayment(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "booking_id")!, amount = n(fd, "amount");
  if (!amount || amount < 1) return { error: "Enter an amount" };
  const [b] = await sql<{ status: string }[]>`select status from bookings where id = ${id}`;
  const r = await confirmPayment({ bookingId: id, amount, kind: b.status === "held" ? "advance" : "offline", method: s(fd, "method") || "cash", note: s(fd, "note") || "Recorded by admin" });
  if (!r.ok) return { error: r.reason };
  await audit(u.id, "offline_payment", "booking", id, undefined, { amount, method: s(fd, "method") });
  revalidatePath(`/admin/bookings`, "layout");
  return { ok: true };
}

export async function adminCancel(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "booking_id")!;
  try {
    const r = await cancelBooking(id, fd.get("by") === "agency", u.id);
    if (r.amount > 0 && fd.get("refund") === "on") await issueRefund(id, r.amount);
    await notifyBooking(id, "cancelled");
  } catch (e) { return { error: (e as Error).message }; }
  revalidatePath(`/admin`, "layout");
  return { ok: true };
}

export async function setBookingStatus(fd: FormData) {
  const u = await requireAdmin();
  const id = n(fd, "booking_id")!, status = s(fd, "status");
  if (status !== "completed") return;
  await sql`update bookings set status = 'completed' where id = ${id} and status = 'confirmed'`;
  await audit(u.id, "complete", "booking", id);
  revalidatePath(`/admin`, "layout");
}

export async function reassignVehicle(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "booking_id")!, from = n(fd, "from")!, to = n(fd, "to")!;
  try {
    await sql.begin(async (tx) => {
      const [b] = await tx<{ start_date: string; end_date: string; group_size: number; quote: Quote }[]>`select start_date, end_date, group_size, quote from bookings where id = ${id} for update`;
      const [nv] = await tx<{ id: number; name: string; seats: number }[]>`select id, name, seats from vehicles where id = ${to} and active`;
      const seatsAfter = b.quote.lines.reduce((a, l) => a + (l.vehicleId === from ? nv.seats : l.seats), 0);
      if (seatsAfter < b.group_size) throw new BookingError(`After the swap there would be ${seatsAfter} seats for ${b.group_size} people`);
      const dates = dateRange(b.start_date, daysBetween(b.start_date, b.end_date) + 1);
      await tx`delete from vehicle_bookings where status = 'held' and hold_expires_at < now() and vehicle_id = ${to} and date = any(${dates}::date[])`;
      await tx`update vehicle_bookings set vehicle_id = ${to} where booking_id = ${id} and vehicle_id = ${from}`;
      const q = { ...b.quote, lines: b.quote.lines.map((l) => (l.vehicleId === from ? { ...l, vehicleId: nv.id, name: nv.name } : l)) };
      await tx`update bookings set quote = ${tx.json(q as never)} where id = ${id}`;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { error: "That vehicle is not free on all the trip dates" };
    return { error: (e as Error).message };
  }
  await audit(u.id, "reassign", "booking", id, { vehicle: from }, { vehicle: to });
  revalidatePath(`/admin`, "layout");
  return { ok: true };
}

export async function manualBooking(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const phone = normalisePhone(s(fd, "phone"));
  if (!phone) return { error: "Enter the customer's 10-digit mobile number" };
  const [cust] = await sql<{ id: number }[]>`insert into users (phone, name) values (${phone}, ${s(fd, "name") || null})
    on conflict (phone) do update set name = coalesce(users.name, excluded.name) returning id`;
  let ref: string, id: number;
  try {
    ({ ref, id } = await createHold({
      pkgId: n(fd, "pkg")!, startDate: s(fd, "date"), group: n(fd, "group")!, vehicleIds: s(fd, "v").split(",").map(Number), couponCode: s(fd, "coupon") || undefined,
      userId: cust.id, source: "admin", status: "confirmed",
      contact: { name: s(fd, "name"), phone, email: s(fd, "email") || undefined, college: s(fd, "college") || undefined, pickup: s(fd, "pickup") || undefined, notes: s(fd, "notes") || undefined },
    }));
  } catch (e) { return { error: (e as Error).message }; }
  const [{ nx }] = await sql<{ nx: string }[]>`select nextval('invoice_seq')::text nx`;
  await sql`update bookings set invoice_no = ${`INV/${fyLabel(s(fd, "date"))}/${nx.padStart(4, "0")}`} where id = ${id}`;
  const paid = n(fd, "paid");
  if (paid && paid > 0) await confirmPayment({ bookingId: id, amount: paid, kind: "offline", method: s(fd, "method") || "cash", note: "Entered with manual booking" });
  await audit(u.id, "manual_booking", "booking", ref);
  await notifyBooking(id, "confirmed");
  redirect(`/admin/bookings/${ref}`);
}

/* ---------------- enquiries, settings, staff ---------------- */

export async function setEnquiryStatus(fd: FormData) {
  await requireAdmin();
  await sql`update enquiries set status = ${s(fd, "status")} where id = ${n(fd, "id")}`;
  revalidatePath("/admin/enquiries");
}

export async function saveSettings(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin(true);
  const old = await getSettings();
  const tiers = [0, 1, 2, 3, 4].map((i) => ({ minDays: n(fd, `tier_days_${i}`), pct: n(fd, `tier_pct_${i}`) })).filter((t) => t.minDays != null && t.pct != null) as Settings["refundTiers"];
  const next: Partial<Settings> = {
    agency: { name: s(fd, "a_name"), address: s(fd, "a_address"), gstin: s(fd, "a_gstin").toUpperCase(), phone: s(fd, "a_phone"), email: s(fd, "a_email"), state: s(fd, "a_state"), sac: s(fd, "a_sac") },
    gstPct: n(fd, "gstPct") ?? 5, holdMinutes: Math.min(30, Math.max(5, n(fd, "holdMinutes") ?? 15)), maxVehicles: Math.min(8, Math.max(1, n(fd, "maxVehicles") ?? 4)),
    availableThreshold: Math.min(0.95, Math.max(0.05, (n(fd, "availableThreshold") ?? 50) / 100)), balanceDueDays: n(fd, "balanceDueDays") ?? 7,
    refundTiers: tiers.length ? tiers : old.refundTiers,
    repeatMinBookings: n(fd, "repeatMinBookings") ?? old.repeatMinBookings, repeatPct: Math.min(50, Math.max(0, n(fd, "repeatPct") ?? old.repeatPct)),
    insurancePerHead: Math.max(0, n(fd, "insurancePerHead") ?? 0), insuranceProvider: s(fd, "insuranceProvider"), referralCredit: Math.max(0, n(fd, "referralCredit") ?? 0),
  };
  for (const [k, v] of Object.entries(next)) await saveSetting(k as keyof Settings, v as never);
  await audit(u.id, "update", "settings", null, old, next);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addStaff(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin(true);
  const email = s(fd, "email").toLowerCase(), pw = s(fd, "password");
  if (!email.includes("@") || pw.length < 10) return { error: "Use a real email and a password of at least 10 characters" };
  try {
    await sql`insert into users (name, email, role, password_hash) values (${s(fd, "name") || null}, ${email}, ${s(fd, "role") === "owner" ? "owner" : "staff"}, ${hashPassword(pw)})`;
  } catch { return { error: "That email already has an account" }; }
  await audit(u.id, "create", "staff", email);
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function adminLogout() {
  const { endSession } = await import("@/lib/auth");
  await endSession();
  redirect("/admin/login");
}

/* ================= phase 2-3 admin ================= */

export async function addDriver(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const phone = normalisePhone(s(fd, "phone"));
  if (!phone || !s(fd, "name")) return { error: "Name and a 10-digit mobile number are required" };
  await sql`insert into users (phone, name, role) values (${phone}, ${s(fd, "name")}, 'driver')
            on conflict (phone) do update set role = 'driver', name = excluded.name`;
  await audit(u.id, "create", "driver", phone);
  revalidatePath("/admin/trips", "layout");
  return { ok: true };
}

export async function assignDriver(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  await sql`update trips set driver_id = ${n(fd, "driver_id")} where id = ${n(fd, "trip_id")}`;
  await audit(u.id, "assign_driver", "trip", n(fd, "trip_id"), undefined, { driver: n(fd, "driver_id") });
  revalidatePath("/admin/trips", "layout");
  return { ok: true };
}

export async function addExpense(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const amount = n(fd, "amount");
  if (amount == null || amount < 0) return { error: "Enter an amount" };
  await sql`insert into trip_expenses (trip_id, category, amount, note, created_by) values (${n(fd, "trip_id")}, ${s(fd, "category")}, ${amount}, ${s(fd, "note") || null}, ${u.id})`;
  revalidatePath("/admin/trips", "layout");
  return { ok: true };
}

export async function deleteExpense(fd: FormData) {
  await requireAdmin();
  await sql`delete from trip_expenses where id = ${n(fd, "id")}`;
  revalidatePath("/admin/trips", "layout");
}

export async function moderateReview(fd: FormData) {
  const u = await requireAdmin();
  await sql`update reviews set status = ${s(fd, "status") === "approved" ? "approved" : "hidden"} where id = ${n(fd, "id")}`;
  await audit(u.id, s(fd, "status"), "review", n(fd, "id"));
  revalidatePath("/", "layout");
}

export async function saveRule(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  if (fd.get("delete") === "1" && id) { await sql`delete from pricing_rules where id = ${id}`; revalidatePath("/admin/pricing"); return { ok: true }; }
  const v = { label: s(fd, "label"), kind: s(fd, "kind"), adjust_pct: n(fd, "adjust_pct") ?? 0, date_from: d(fd, "date_from"), date_to: d(fd, "date_to"),
    days_of_week: fd.getAll("dow").map(Number), days_before: n(fd, "days_before"), active: fd.get("active") === "on" };
  if (!v.label || v.adjust_pct < -50 || v.adjust_pct > 100) return { error: "Give it a label and an adjustment between -50% and +100%" };
  if (id) await sql`update pricing_rules set ${sql(v as never)} where id = ${id}`; else await sql`insert into pricing_rules ${sql(v as never)}`;
  await audit(u.id, "save", "pricing_rule", id, undefined, v);
  revalidatePath("/admin/pricing");
  return { ok: true };
}

export async function savePickups(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const pid = n(fd, "package_id")!;
  const rows = [0, 1, 2, 3].map((i) => ({ city: s(fd, `city_${i}`), surcharge: n(fd, `sur_${i}`) ?? 0, extra_days: Math.min(6, n(fd, `days_${i}`) ?? 0) })).filter((r) => r.city);
  await sql.begin(async (tx) => {
    await tx`delete from package_pickups where package_id = ${pid}`;
    if (rows.length) await tx`insert into package_pickups ${tx(rows.map((r) => ({ ...r, package_id: pid })))}`;
  });
  await audit(u.id, "save", "pickups", pid, undefined, rows);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveTranslations(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const tr: Record<string, { title?: string; summary?: string }> = {};
  for (const l of ["ml", "ta", "te", "hi"]) if (s(fd, `${l}_title`) || s(fd, `${l}_summary`)) tr[l] = { title: s(fd, `${l}_title`), summary: s(fd, `${l}_summary`) };
  await sql`update packages set translations = ${sql.json(tr)} where id = ${n(fd, "package_id")}`;
  await audit(u.id, "translate", "package", n(fd, "package_id"));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function payReferral(fd: FormData) {
  const u = await requireAdmin(true);
  await sql`update referral_credits set status = 'paid' where user_id = ${n(fd, "user_id")} and status = 'earned'`;
  await audit(u.id, "payout", "referral", n(fd, "user_id"));
  revalidatePath("/admin/growth");
}

export async function setWaitlist(fd: FormData) {
  await requireAdmin();
  await sql`update waitlist set status = ${s(fd, "status")} where id = ${n(fd, "id")}`;
  revalidatePath("/admin/growth");
}

export async function savePartner(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const id = n(fd, "id");
  const v = { name: s(fd, "name"), kind: s(fd, "kind"), destination_id: n(fd, "destination_id"), location: s(fd, "location") || null, capacity: n(fd, "capacity") ?? 2,
    price: n(fd, "price") ?? 0, price_unit: s(fd, "price_unit") || "per night", description: s(fd, "description") || null, image: s(fd, "image") || null,
    contact_phone: s(fd, "contact_phone") || null, active: fd.get("active") === "on" };
  if (!v.name) return { error: "Name is required" };
  if (id) await sql`update partners set ${sql(v as never)} where id = ${id}`; else await sql`insert into partners ${sql(v as never)}`;
  await audit(u.id, "save", "partner", id, undefined, v);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setPartnerDays(_: R, fd: FormData): Promise<R> {
  const u = await requireAdmin();
  const pid = n(fd, "partner_id")!, from = d(fd, "from"), to = d(fd, "to") ?? d(fd, "from"), st = s(fd, "status");
  if (!from || !to || to < from) return { error: "Pick the dates" };
  const dates = dateRange(from, daysBetween(from, to) + 1);
  await sql`delete from partner_days where partner_id = ${pid} and date = any(${dates}::date[])`;
  if (st !== "available") await sql`insert into partner_days ${sql(dates.map((date) => ({ partner_id: pid, date, status: st, note: s(fd, "note") || null })))}`;
  await audit(u.id, "partner_days", "partner", pid, undefined, { from, to, st });
  revalidatePath("/admin/partners");
  return { ok: true };
}

export async function setPartnerRequest(fd: FormData) {
  const u = await requireAdmin();
  const id = n(fd, "id"), st = s(fd, "status");
  const [r] = await sql<{ partner_id: number; date: string; nights: number }[]>`update partner_requests set status = ${st} where id = ${id} returning partner_id, date, nights`;
  if (r && st === "confirmed") {
    const dates = dateRange(r.date, r.nights);
    await sql`insert into partner_days ${sql(dates.map((date) => ({ partner_id: r.partner_id, date, status: "booked", note: `Request #${id}` })))} on conflict do nothing`;
  }
  await audit(u.id, st, "partner_request", id);
  revalidatePath("/admin/partners");
}

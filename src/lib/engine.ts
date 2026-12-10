/**
 * The booking engine: availability, vehicle suggestion, quotes, holds and confirmation.
 * Everything that touches money or the calendar lives here, so it can be tested on its own
 * and moved to a separate service later without touching the UI.
 */
import { randomBytes } from "node:crypto";
import { sql, type Tx } from "./db";
import { addDays, dateRange, daysBetween, dow, todayIST } from "./dates";
import { getSettings, type Settings } from "./settings";

export type Vehicle = { id: number; name: string; seats: number; registration_no: string | null };
export type PerHeadItem = { name: string; amount: number; enabled: boolean };
export type PricedPackage = {
  id: number; title: string; duration_days: number; advance_pct: number;
  per_head_items: PerHeadItem[]; prices: Record<number, number>;
};
export type Offer = {
  id: number; seats: number; label: string; kind: "flat" | "weekday" | "early_bird" | "bulk";
  discount_pct: number; days_of_week: number[]; min_days_before: number | null;
  min_group: number | null; perks: string | null; valid_from: string | null; valid_to: string | null;
};
export type Coupon = {
  id: number; code: string; discount_type: "pct" | "flat"; value: number; applies_seats: number[];
  applies_packages: number[]; valid_from: string | null; valid_to: string | null; travel_from: string | null;
  travel_to: string | null; usage_limit: number | null; per_customer_limit: number | null;
  min_group: number | null; used_count: number; status: string;
};
export type PricingRule = {
  id: number; label: string; kind: "season" | "weekend" | "weekday" | "early_bird" | "last_minute";
  adjust_pct: number; date_from: string | null; date_to: string | null; days_of_week: number[]; days_before: number | null;
};
export type Pickup = { id: number; city: string; surcharge: number; extra_days: number };
export type QuoteLine = { vehicleId: number; name: string; seats: number; base: number; rate: number; offer: { label: string; pct: number; amount: number } | null };
export type Quote = {
  lines: QuoteLine[]; vehicleTotal: number; adjustments: { label: string; pct: number }[];
  pickup: { city: string; perBus: number; total: number; extraDays: number } | null;
  perHead: { name: string; amount: number; qty: number; total: number }[]; perHeadTotal: number;
  insurance: { perHead: number; total: number; provider: string } | null;
  offersDiscount: number; coupon: { code: string; amount: number; applied: boolean; note?: string } | null;
  repeat: { pct: number; amount: number; applied: boolean } | null;
  discount: number; discountSource: "offers" | "coupon" | "repeat" | null;
  taxable: number; gstPct: number; gst: number; total: number; advancePct: number; advance: number;
  perks: string[]; seats: number; emptySeats: number; group: number; startDate: string; endDate: string; vehicleDays: number;
};

/* ------------------------------------------------------------------ pure logic */

const inWindow = (d: string, from: string | null, to: string | null) => (!from || d >= from) && (!to || d <= to);

export function bestOffer(offers: Offer[], seats: number, startDate: string, group: number, today: string) {
  let best: Offer | null = null;
  const perks: string[] = [];
  for (const o of offers) {
    if (o.seats !== seats || !inWindow(startDate, o.valid_from, o.valid_to)) continue;
    const ok =
      o.kind === "flat" ||
      (o.kind === "weekday" && o.days_of_week.includes(dow(startDate))) ||
      (o.kind === "early_bird" && daysBetween(today, startDate) >= (o.min_days_before ?? 0)) ||
      (o.kind === "bulk" && group >= (o.min_group ?? 0));
    if (!ok) continue;
    if (o.perks) perks.push(o.perks);
    if (Number(o.discount_pct) > 0 && (!best || Number(o.discount_pct) > Number(best.discount_pct))) best = o;
  }
  return { offer: best, perks };
}

/** Phase 3 dynamic pricing: every matching rule adds its % (negative for cheaper days). */
export function priceAdjustments(rules: PricingRule[], startDate: string, today: string) {
  const days = daysBetween(today, startDate), wd = dow(startDate);
  return rules.filter((r) =>
    (r.kind === "season" && inWindow(startDate, r.date_from, r.date_to)) ||
    (r.kind === "weekend" && (wd === 0 || wd === 6) && inWindow(startDate, r.date_from, r.date_to)) ||
    (r.kind === "weekday" && r.days_of_week.includes(wd) && inWindow(startDate, r.date_from, r.date_to)) ||
    (r.kind === "early_bird" && days >= (r.days_before ?? 0)) ||
    (r.kind === "last_minute" && days <= (r.days_before ?? 0)),
  ).map((r) => ({ label: r.label, pct: Number(r.adjust_pct) }));
}

export function couponProblem(c: Coupon | null, pkgId: number, startDate: string, group: number, today: string): string | null {
  if (!c) return "Coupon not found";
  if (c.status !== "active") return "This coupon is paused";
  if (!inWindow(today, c.valid_from, c.valid_to)) return "This coupon is not valid today";
  if (!inWindow(startDate, c.travel_from, c.travel_to)) return "Not valid for this travel date";
  if (c.usage_limit != null && c.used_count >= c.usage_limit) return "This coupon has been fully used";
  if (c.min_group && group < c.min_group) return `Needs a group of ${c.min_group} or more`;
  if (c.applies_packages.length && !c.applies_packages.includes(pkgId)) return "Not valid for this package";
  return null;
}

export function priceQuote(a: {
  pkg: PricedPackage; vehicles: Vehicle[]; startDate: string; group: number; offers: Offer[];
  coupon?: Coupon | null; couponCode?: string; gstPct: number; today: string;
  rules?: PricingRule[]; repeatPct?: number; insurancePerHead?: number; insuranceProvider?: string; pickup?: Pickup | null;
}): Quote {
  const { pkg, vehicles, startDate, group, today } = a;
  const adjustments = priceAdjustments(a.rules ?? [], startDate, today);
  const factor = 1 + adjustments.reduce((s, x) => s + x.pct, 0) / 100;
  const perks = new Set<string>();
  const lines: QuoteLine[] = vehicles.map((v) => {
    const base = pkg.prices[v.seats] ?? 0;
    const rate = Math.round((base * factor) / 10) * 10;
    const { offer, perks: p } = bestOffer(a.offers, v.seats, startDate, group, today);
    p.forEach((x) => perks.add(x));
    return {
      vehicleId: v.id, name: v.name, seats: v.seats, base, rate,
      offer: offer ? { label: offer.label, pct: Number(offer.discount_pct), amount: Math.round((rate * Number(offer.discount_pct)) / 100) } : null,
    };
  });
  const vehicleTotal = lines.reduce((s, l) => s + l.rate, 0);
  const pickup = a.pickup ? { city: a.pickup.city, perBus: a.pickup.surcharge, total: a.pickup.surcharge * vehicles.length, extraDays: a.pickup.extra_days } : null;
  const perHead = pkg.per_head_items.filter((i) => i.enabled).map((i) => ({ name: i.name, amount: i.amount, qty: group, total: i.amount * group }));
  const perHeadTotal = perHead.reduce((s, i) => s + i.total, 0);
  const insurance = a.insurancePerHead ? { perHead: a.insurancePerHead, total: a.insurancePerHead * group, provider: a.insuranceProvider ?? "" } : null;
  const offersDiscount = lines.reduce((s, l) => s + (l.offer?.amount ?? 0), 0);

  // Vehicle-size offers, a coupon and the repeat-college discount never stack: the customer gets the best one.
  let couponAmt = 0;
  let coupon: Quote["coupon"] = null;
  if (a.couponCode) {
    const problem = couponProblem(a.coupon ?? null, pkg.id, startDate, group, today);
    if (problem) coupon = { code: a.couponCode.toUpperCase(), amount: 0, applied: false, note: problem };
    else {
      const c = a.coupon!;
      const base = lines.filter((l) => !c.applies_seats.length || c.applies_seats.includes(l.seats)).reduce((s, l) => s + l.rate, 0);
      couponAmt = Math.min(base, c.discount_type === "pct" ? Math.round((base * c.value) / 100) : c.value);
      coupon = { code: c.code, amount: couponAmt, applied: false, note: base === 0 ? "Not valid for these vehicles" : undefined };
    }
  }
  const repeatAmt = a.repeatPct ? Math.round((vehicleTotal * a.repeatPct) / 100) : 0;
  const best = Math.max(offersDiscount, couponAmt, repeatAmt);
  const discountSource: Quote["discountSource"] = best === 0 ? null : best === offersDiscount ? "offers" : best === couponAmt ? "coupon" : "repeat";
  if (coupon && couponAmt > 0) {
    coupon.applied = discountSource === "coupon";
    if (!coupon.applied) coupon.note = "Your current discount is already better";
  }
  const repeat = a.repeatPct ? { pct: a.repeatPct, amount: repeatAmt, applied: discountSource === "repeat" } : null;
  if (discountSource !== "offers") lines.forEach((l) => (l.offer = null));

  const taxable = vehicleTotal + (pickup?.total ?? 0) + perHeadTotal + (insurance?.total ?? 0) - best;
  const gst = Math.round((taxable * a.gstPct) / 100);
  const total = taxable + gst;
  const seats = vehicles.reduce((s, v) => s + v.seats, 0);
  const vehicleDays = pkg.duration_days + (pickup?.extraDays ?? 0);
  return {
    lines, vehicleTotal, adjustments, pickup, perHead, perHeadTotal, insurance, offersDiscount, coupon, repeat,
    discount: best, discountSource, taxable, gstPct: a.gstPct, gst, total, advancePct: pkg.advance_pct,
    advance: Math.round((total * pkg.advance_pct) / 100), perks: [...perks], seats, emptySeats: seats - group, group,
    startDate, endDate: addDays(startDate, vehicleDays - 1), vehicleDays,
  };
}

/** Section 8.4: combinations of free vehicles that seat the group, best first. */
export function vehicleCombos(free: Vehicle[], group: number, maxVehicles: number): Vehicle[][] {
  const out: Vehicle[][] = [];
  const seen = new Set<string>();
  const sorted = [...free].sort((a, b) => b.seats - a.seats || a.id - b.id);
  const walk = (start: number, pick: Vehicle[], seats: number) => {
    if (seats >= group) {
      const key = pick.map((v) => v.seats).join("+");
      if (!seen.has(key)) { seen.add(key); out.push([...pick]); }
      return;
    }
    if (pick.length === maxVehicles) return;
    for (let i = start; i < sorted.length; i++) walk(i + 1, [...pick, sorted[i]], seats + sorted[i].seats);
  };
  walk(0, [], 0);
  return out;
}

export type Option = { tag: "Best fit" | "Lowest price" | "Most room"; vehicles: Vehicle[]; quote: Quote };

export function rankOptions(combos: Vehicle[][], quoteFor: (v: Vehicle[]) => Quote): Option[] {
  const rows = combos.map((vehicles) => ({ vehicles, quote: quoteFor(vehicles) }));
  if (!rows.length) return [];
  const byFit = [...rows].sort((a, b) => a.vehicles.length - b.vehicles.length || a.quote.emptySeats - b.quote.emptySeats || a.quote.total - b.quote.total);
  const best = byFit[0];
  const cheapest = [...rows].sort((a, b) => a.quote.total - b.quote.total || a.vehicles.length - b.vehicles.length)[0];
  const roomy = [...rows]
    .filter((r) => r.vehicles.length <= best.vehicles.length + 1)
    .sort((a, b) => b.quote.emptySeats - a.quote.emptySeats || a.quote.total - b.quote.total)[0];
  const opts: Option[] = [{ tag: "Best fit", ...best }];
  if (cheapest !== best) opts.push({ tag: "Lowest price", ...cheapest });
  if (roomy && !opts.some((o) => o.vehicles === roomy.vehicles)) opts.push({ tag: "Most room", ...roomy });
  return opts;
}

export function refundFor(paid: number, startDate: string, today: string, s: Settings, byAgency = false) {
  if (byAgency) return { pct: 100, amount: paid };
  const days = daysBetween(today, startDate);
  const tier = [...s.refundTiers].sort((a, b) => b.minDays - a.minDays).find((t) => days >= t.minDays);
  const pct = tier?.pct ?? 0;
  return { pct, amount: Math.round((paid * pct) / 100) };
}

/* ------------------------------------------------------------------ database */

export async function cleanupExpiredHolds(db: typeof sql | Tx = sql) {
  await db`delete from vehicle_bookings where status = 'held' and hold_expires_at < now()`;
  await db`update bookings set status = 'expired' where status = 'held' and hold_expires_at < now()`;
}

export async function activeVehicles(): Promise<Vehicle[]> {
  return sql<Vehicle[]>`select id, name, seats, registration_no from vehicles where active order by sort_order, seats, id`;
}

/** Vehicles free on every one of the given dates. */
export async function freeVehicles(dates: string[], db: typeof sql | Tx = sql): Promise<Vehicle[]> {
  return db<Vehicle[]>`
    select v.id, v.name, v.seats, v.registration_no from vehicles v
    where v.active and not exists (
      select 1 from vehicle_bookings vb
      where vb.vehicle_id = v.id and vb.date = any(${dates}::date[])
        and not (vb.status = 'held' and vb.hold_expires_at < now()))
    order by v.seats, v.id`;
}

export type DayStatus = { date: string; freeSeats: number; totalSeats: number; freeVehicles: number; status: "available" | "limited" | "full" };

export async function calendar(from: string, to: string): Promise<DayStatus[]> {
  const s = await getSettings();
  const vehicles = await activeVehicles();
  const total = vehicles.reduce((a, v) => a + v.seats, 0);
  const taken = await sql<{ date: string; vehicle_id: number }[]>`
    select date, vehicle_id from vehicle_bookings
    where date between ${from} and ${to} and not (status = 'held' and hold_expires_at < now())`;
  const byDate = new Map<string, Set<number>>();
  for (const t of taken) (byDate.get(t.date) ?? byDate.set(t.date, new Set()).get(t.date)!).add(t.vehicle_id);
  const out: DayStatus[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const busy = byDate.get(d) ?? new Set();
    const free = vehicles.filter((v) => !busy.has(v.id));
    const freeSeats = free.reduce((a, v) => a + v.seats, 0);
    out.push({
      date: d, freeSeats, totalSeats: total, freeVehicles: free.length,
      status: free.length === 0 ? "full" : freeSeats > total * s.availableThreshold ? "available" : "limited",
    });
  }
  return out;
}

export async function loadPricedPackage(id: number): Promise<PricedPackage | null> {
  const [p] = await sql<PricedPackage[]>`select id, title, duration_days, advance_pct, per_head_items from packages where id = ${id}`;
  if (!p) return null;
  const prices = await sql<{ seats: number; rate: number }[]>`select seats, rate from package_prices where package_id = ${id}`;
  p.prices = Object.fromEntries(prices.map((r) => [r.seats, r.rate]));
  return p;
}

export type QuoteOpts = { coupon?: string; pickupId?: number | null; insurance?: boolean; userId?: number | null };

/** Everything a quote depends on, loaded once. */
async function loadCtx(pkgId: number, o: QuoteOpts) {
  const [pkg, s, offers, rules, coupon, pickup, repeat] = await Promise.all([
    loadPricedPackage(pkgId), getSettings(),
    sql<Offer[]>`select * from vehicle_offers where active`,
    sql<PricingRule[]>`select * from pricing_rules where active`,
    o.coupon ? sql<Coupon[]>`select * from coupons where upper(code) = ${o.coupon.trim().toUpperCase()}`.then((r) => r[0] ?? null) : null,
    o.pickupId ? sql<Pickup[]>`select * from package_pickups where id = ${o.pickupId} and package_id = ${pkgId}`.then((r) => r[0] ?? null) : null,
    o.userId ? sql<{ n: number }[]>`select count(*)::int n from bookings where user_id = ${o.userId} and status in ('confirmed','completed')`.then((r) => r[0].n) : 0,
  ]);
  const repeatPct = repeat >= s.repeatMinBookings && s.repeatMinBookings > 0 ? s.repeatPct : 0;
  const quote = (vehicles: Vehicle[], startDate: string, group: number) => priceQuote({
    pkg: pkg!, vehicles, startDate, group, offers, coupon, couponCode: o.coupon || undefined, gstPct: s.gstPct, today: todayIST(),
    rules, repeatPct, pickup, insurancePerHead: o.insurance ? s.insurancePerHead : 0, insuranceProvider: s.insuranceProvider,
  });
  return { pkg, s, coupon, pickup, quote, days: (pkg?.duration_days ?? 1) + (pickup?.extra_days ?? 0) };
}

export async function quoteOptions(pkgId: number, startDate: string, group: number, o: QuoteOpts = {}) {
  const ctx = await loadCtx(pkgId, o);
  const { pkg, s } = ctx;
  if (!pkg) return { error: "Package not found" as const };
  if (startDate <= todayIST()) return { error: "Pick a date from tomorrow onwards" as const };
  await cleanupExpiredHolds();
  const free = (await freeVehicles(dateRange(startDate, ctx.days))).filter((v) => pkg.prices[v.seats] != null);
  const options = rankOptions(vehicleCombos(free, group, s.maxVehicles), (v) => ctx.quote(v, startDate, group));
  const freeSeats = free.reduce((a, v) => a + v.seats, 0);
  return { pkg, options, freeSeats, error: options.length ? null : (`Our free fleet on these dates seats ${freeSeats}. Join the waitlist, ask for a custom quote, or try a nearby date.` as const) };
}

/** Quote for a specific set of vehicles, after checking they are all free on every trip date. */
export async function quoteFor(pkgId: number, startDate: string, group: number, vehicleIds: number[], o: QuoteOpts = {}) {
  const ctx = await loadCtx(pkgId, o);
  if (!ctx.pkg) return null;
  await cleanupExpiredHolds();
  const vehicles = (await freeVehicles(dateRange(startDate, ctx.days))).filter((v) => vehicleIds.includes(v.id));
  if (vehicles.length !== new Set(vehicleIds).size || vehicles.reduce((a, v) => a + v.seats, 0) < group) return { pkg: ctx.pkg, quote: null };
  return { pkg: ctx.pkg, quote: ctx.quote(vehicles, startDate, group) };
}

export class BookingError extends Error {}

/**
 * Hold every chosen vehicle on every trip date, all or nothing. The UNIQUE (vehicle_id, date)
 * constraint makes two concurrent holds on the same bus impossible: the second insert fails.
 */
export async function createHold(a: {
  pkgId: number; startDate: string; group: number; vehicleIds: number[]; couponCode?: string; userId: number;
  pickupId?: number | null; insurance?: boolean; referrerId?: number | null;
  contact: { name: string; phone: string; email?: string; college?: string; gstin?: string; pickup?: string; notes?: string };
  source?: "web" | "admin"; status?: "held" | "confirmed";
}) {
  const ctx = await loadCtx(a.pkgId, { coupon: a.couponCode, pickupId: a.pickupId, insurance: a.insurance, userId: a.userId });
  const { pkg, s, coupon } = ctx;
  if (!pkg) throw new BookingError("Package not found");
  if (a.pickupId && !ctx.pickup) throw new BookingError("That pickup city is not offered for this package");
  if (a.startDate <= todayIST() && a.source !== "admin") throw new BookingError("Pick a date from tomorrow onwards");
  if (s.maxVehicles < a.vehicleIds.length) throw new BookingError("Too many vehicles for one booking");
  const dates = dateRange(a.startDate, ctx.days);
  const vehicles = await sql<Vehicle[]>`select id, name, seats, registration_no from vehicles where active and id = any(${a.vehicleIds})`;
  if (vehicles.length !== new Set(a.vehicleIds).size) throw new BookingError("One of the vehicles is no longer available");
  if (vehicles.reduce((x, v) => x + v.seats, 0) < a.group) throw new BookingError("These vehicles do not seat the whole group");
  if (vehicles.some((v) => pkg.prices[v.seats] == null)) throw new BookingError("No price set for one of the vehicle sizes");
  if (coupon && a.couponCode && coupon.per_customer_limit) {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from bookings where user_id = ${a.userId} and coupon_id = ${coupon.id} and status in ('held','confirmed','completed')`;
    if (n >= coupon.per_customer_limit) throw new BookingError("You have already used this coupon");
  }
  const quote = ctx.quote(vehicles, a.startDate, a.group);
  const held = (a.status ?? "held") === "held";
  const expires = held ? new Date(Date.now() + s.holdMinutes * 60000) : null;
  const referrer = a.referrerId && a.referrerId !== a.userId ? a.referrerId : null;

  try {
    return await sql.begin(async (tx) => {
      await cleanupExpiredHolds(tx);
      const [{ ref }] = await tx<{ ref: string }[]>`select 'YT' || nextval('booking_ref_seq') as ref`;
      const [b] = await tx<{ id: number; ref: string }[]>`
        insert into bookings (ref, user_id, package_id, start_date, end_date, group_size, coupon_id, quote, total, advance_due,
          status, hold_expires_at, contact_name, contact_phone, contact_email, college_name, college_gstin, pickup_point, notes, source,
          referrer_id, insurance, pickup_city)
        values (${ref}, ${a.userId}, ${pkg.id}, ${a.startDate}, ${quote.endDate}, ${a.group},
          ${quote.coupon?.applied ? coupon!.id : null}, ${tx.json(quote as never)}, ${quote.total}, ${quote.advance},
          ${held ? "held" : "confirmed"}, ${expires}, ${a.contact.name}, ${a.contact.phone}, ${a.contact.email ?? null},
          ${a.contact.college ?? null}, ${a.contact.gstin ?? null}, ${a.contact.pickup ?? null}, ${a.contact.notes ?? null}, ${a.source ?? "web"},
          ${referrer}, ${Boolean(a.insurance)}, ${ctx.pickup?.city ?? null})
        returning id, ref`;
      const rows = vehicles.flatMap((v) => dates.map((date) => ({
        vehicle_id: v.id, date, booking_id: b.id, status: held ? "held" : "booked", hold_expires_at: expires, created_by: a.userId,
      })));
      await tx`insert into vehicle_bookings ${tx(rows)}`;
      if (quote.coupon?.applied) await tx`update coupons set used_count = used_count + 1 where id = ${coupon!.id}`;
      if (!held) await openTrip(tx, b.id, a.userId);
      return { id: b.id, ref: b.ref, quote, holdExpiresAt: expires };
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new BookingError("Someone just took one of these vehicles. Please pick another option.");
    throw e;
  }
}

type PayIn = {
  bookingId: number; amount: number; kind: "advance" | "full" | "balance" | "offline" | "student_share";
  method?: string; orderId?: string; paymentId?: string; note?: string; studentId?: number | null;
};

export function fyLabel(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/**
 * Called from the Razorpay webhook (and the signed checkout callback). Idempotent: a payment id
 * seen twice is ignored. If the hold expired and the vehicles were taken meanwhile, the caller refunds.
 */
export async function confirmPayment(p: PayIn): Promise<{ ok: true; duplicate?: boolean } | { ok: false; reason: string }> {
  const s = await getSettings();
  return sql.begin(async (tx) => {
    if (p.paymentId) {
      const dup = await tx`select 1 from payments where razorpay_payment_id = ${p.paymentId} and status = 'captured'`;
      if (dup.length) return { ok: true as const, duplicate: true };
    }
    const [b] = await tx<{ id: number; status: string; start_date: string; end_date: string; referrer_id: number | null; quote: Quote }[]>`
      select id, status, start_date, end_date, referrer_id, quote from bookings where id = ${p.bookingId} for update`;
    if (!b) return { ok: false as const, reason: "Booking not found" };

    if (b.status === "held" || b.status === "expired") {
      const mine = await tx`select 1 from vehicle_bookings where booking_id = ${b.id}`;
      if (mine.length) {
        await tx`update vehicle_bookings set status = 'booked', hold_expires_at = null where booking_id = ${b.id}`;
      } else {
        // Hold expired and was cleaned up. Try to take the same vehicles again.
        const dates = dateRange(b.start_date, daysBetween(b.start_date, b.end_date) + 1);
        const rows = b.quote.lines.flatMap((l) => dates.map((date) => ({ vehicle_id: l.vehicleId, date, booking_id: b.id, status: "booked" })));
        try {
          await tx.savepoint((sp) => sp`insert into vehicle_bookings ${sp(rows)}`);
        } catch {
          await tx`insert into payments (booking_id, amount, kind, method, razorpay_order_id, razorpay_payment_id, status, note)
                   values (${b.id}, ${p.amount}, ${p.kind}, ${p.method ?? null}, ${p.orderId ?? null}, ${p.paymentId ?? null}, 'captured', 'Hold lost: refund due')`;
          await tx`update bookings set status = 'cancelled', amount_paid = amount_paid + ${p.amount} where id = ${b.id}`;
          return { ok: false as const, reason: "hold_lost" };
        }
      }
      const [{ n }] = await tx<{ n: string }[]>`select nextval('invoice_seq')::text n`;
      await tx`update bookings set status = 'confirmed', hold_expires_at = null, invoice_no = coalesce(invoice_no, ${`INV/${fyLabel(b.start_date)}/${n.padStart(4, "0")}`}) where id = ${b.id}`;
      const [{ user_id }] = await tx<{ user_id: number }[]>`select user_id from bookings where id = ${b.id}`;
      await openTrip(tx, b.id, user_id);
      // Ambassador programme: the referrer earns a credit once the booking is confirmed.
      if (b.referrer_id && s.referralCredit > 0)
        await tx`insert into referral_credits (user_id, booking_id, amount) values (${b.referrer_id}, ${b.id}, ${s.referralCredit}) on conflict (booking_id) do nothing`;
    } else if (b.status === "cancelled") {
      return { ok: false as const, reason: "cancelled" };
    }
    await tx`insert into payments (booking_id, amount, kind, method, razorpay_order_id, razorpay_payment_id, status, note, student_id)
             values (${b.id}, ${p.amount}, ${p.kind}, ${p.method ?? null}, ${p.orderId ?? null}, ${p.paymentId ?? null}, 'captured', ${p.note ?? null}, ${p.studentId ?? null})
             on conflict (razorpay_payment_id) do nothing`;
    await tx`update bookings set amount_paid = amount_paid + ${p.amount} where id = ${b.id}`;
    if (p.studentId) await tx`update students set paid = true where id = ${p.studentId}`;
    return { ok: true as const };
  });
}

/** Release the calendar and work out the refund. The refund itself is issued by the caller. */
export async function cancelBooking(bookingId: number, byAgency: boolean, userId?: number) {
  const s = await getSettings();
  const r = await sql.begin(async (tx) => {
    const [b] = await tx<{ id: number; status: string; start_date: string; end_date: string; amount_paid: number; ref: string }[]>`
      select id, status, start_date, end_date, amount_paid, ref from bookings where id = ${bookingId} for update`;
    if (!b || b.status === "cancelled") throw new BookingError("Booking already cancelled");
    const refund = refundFor(b.amount_paid, b.start_date, todayIST(), s, byAgency);
    await tx`delete from vehicle_bookings where booking_id = ${b.id}`;
    await tx`update bookings set status = 'cancelled', hold_expires_at = null where id = ${b.id}`;
    await tx`update referral_credits set status = 'void' where booking_id = ${b.id} and status = 'earned'`;
    await tx`insert into audit_log (user_id, action, entity, entity_id, new_value)
             values (${userId ?? null}, 'cancel', 'booking', ${b.ref}, ${tx.json({ byAgency, refund })})`;
    return { ...refund, ref: b.ref, dates: dateRange(b.start_date, daysBetween(b.start_date, b.end_date) + 1) };
  });
  await notifyWaitlist(r.dates);
  return r;
}

/** When buses free up, tell everyone waiting on those dates whose group now fits. */
export async function notifyWaitlist(dates: string[]) {
  if (!dates.length) return 0;
  const waiting = await sql<{ id: number; package_id: number; date: string; group_size: number; phone: string; name: string }[]>`
    select id, package_id, date, group_size, phone, name from waitlist where status = 'waiting' and date = any(${dates}::date[])`;
  let n = 0;
  for (const w of waiting) {
    const r = await quoteOptions(w.package_id, w.date, w.group_size);
    if ("options" in r && r.options?.length) {
      await sql`update waitlist set status = 'notified' where id = ${w.id}`;
      console.log(`[sms] ${w.phone}: Hi ${w.name}, buses are now free on ${w.date} for your group of ${w.group_size}. Book: ${process.env.SITE_URL}/packages`);
      n++;
    }
  }
  return n;
}

const token = (n = 12) => randomBytes(n).toString("base64url").slice(0, n);

/** Every confirmed booking gets a trip: the operational record with a share link (split payments) and a tracking link. */
export async function openTrip(db: typeof sql | Tx, bookingId: number, coordinatorId: number | null) {
  await db`insert into trips (booking_id, coordinator_id, share_token, tracking_token)
           values (${bookingId}, ${coordinatorId}, ${token(10)}, ${token(16)}) on conflict (booking_id) do nothing`;
}

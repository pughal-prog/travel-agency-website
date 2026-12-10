// Tests for the two places where a bug costs the most: vehicle suggestion/quotes and double booking.
import "./env";
import assert from "node:assert/strict";
const { vehicleCombos, rankOptions, priceQuote, createHold, confirmPayment, cancelBooking, BookingError, freeVehicles } = await import("../src/lib/engine");
const { sql } = await import("../src/lib/db");
const { addDays, todayIST } = await import("../src/lib/dates");

const fleet = [20, 20, 35, 35, 50, 50, 70, 70].map((seats, i) => ({ id: i + 1, name: `V${i}`, seats, registration_no: null as string | null }));
const pkg = { id: 1, title: "t", duration_days: 1, advance_pct: 30, per_head_items: [{ name: "Lunch", amount: 350, enabled: true }], prices: { 20: 9000, 35: 14000, 50: 20000, 70: 20000 } };
const q = (v: typeof fleet) => priceQuote({ pkg, vehicles: v, startDate: "2027-03-10", group: 0, offers: [], gstPct: 0, today: "2027-01-01" });

// Section 8.4 table from the brief
for (const [group, expect] of [[18, "20"], [30, "35"], [65, "70"], [85, "50+35"], [100, "50+50"], [140, "70+70"], [160, "70+70+20"]] as const) {
  const best = rankOptions(vehicleCombos(fleet, group, 4), (v) => ({ ...q(v), emptySeats: v.reduce((s, x) => s + x.seats, 0) - group }))[0];
  assert.equal(best.vehicles.map((v) => v.seats).join("+"), expect, `group ${group}`);
}
console.log("✓ vehicle suggestions match the brief's table");

// Section 10.4 illustration: 2 x 50 at 20,000, 8% early bird, 100 x 350 lunch = 71,800 before GST
const offers = [{ id: 1, seats: 50, label: "EB", kind: "early_bird" as const, discount_pct: 8, days_of_week: [], min_days_before: 30, min_group: null, perks: "Free guide", valid_from: null, valid_to: null }];
const ill = priceQuote({ pkg, vehicles: fleet.filter((v) => v.seats === 50), startDate: "2027-03-10", group: 100, offers, gstPct: 5, today: "2027-01-01" });
assert.equal(ill.taxable, 71800);
assert.equal(ill.total, 71800 + 3590);
assert.deepEqual(ill.perks, ["Free guide"]);
console.log("✓ quote matches the brief's worked example (₹71,800 before GST)");

// Double booking: 10 people race for the same bus on the same date. Exactly one wins.
const [{ id: pkgId }] = await sql`select id from packages where slug = 'alappuzha-backwater-day-trip'`;
await sql`delete from bookings where user_id = (select id from users where phone = '9000000001')`; // clean up after an interrupted run
const [{ id: uid }] = await sql`insert into users (phone, name) values ('9000000001', 'Test') on conflict (phone) do update set name = 'Test' returning id`;
const date = addDays(todayIST(), 200);
const [bus] = await freeVehicles([date]);
const results = await Promise.allSettled(Array.from({ length: 10 }, () =>
  createHold({ pkgId, startDate: date, group: 10, vehicleIds: [bus.id], userId: uid, contact: { name: "T", phone: "9000000001" } })));
const won = results.filter((r) => r.status === "fulfilled");
assert.equal(won.length, 1, "exactly one hold wins");
assert.ok(results.every((r) => r.status === "fulfilled" || r.reason instanceof BookingError));
console.log("✓ 10 concurrent holds on one bus: 1 succeeded, 9 refused");

// All-or-nothing multi-vehicle hold: a combo that includes the taken bus must fail entirely
const [other] = (await freeVehicles([date])).filter((v) => v.id !== bus.id);
await assert.rejects(createHold({ pkgId, startDate: date, group: 10, vehicleIds: [other.id, bus.id], userId: uid, contact: { name: "T", phone: "1" } }));
assert.ok((await freeVehicles([date])).some((v) => v.id === other.id), "the free bus was not left half-held");
console.log("✓ multi-vehicle holds are all or nothing");

// Payment confirms the hold, a duplicate webhook is ignored, cancellation frees the bus
const hold = (won[0] as PromiseFulfilledResult<{ id: number; quote: { advance: number } }>).value;
assert.deepEqual(await confirmPayment({ bookingId: hold.id, amount: hold.quote.advance, kind: "advance", paymentId: "pay_TEST1" }), { ok: true });
assert.deepEqual(await confirmPayment({ bookingId: hold.id, amount: hold.quote.advance, kind: "advance", paymentId: "pay_TEST1" }), { ok: true, duplicate: true });
const [b] = await sql`select status, amount_paid, invoice_no from bookings where id = ${hold.id}`;
assert.equal(b.status, "confirmed"); assert.equal(b.amount_paid, hold.quote.advance); assert.ok(b.invoice_no);
const r = await cancelBooking(hold.id, false);
assert.equal(r.pct, 90);
assert.ok((await freeVehicles([date])).some((v) => v.id === bus.id));
console.log("✓ payment confirms once, cancel refunds 90% (>30 days) and frees the bus");

// Phase 3 pricing: season +10%, repeat-college 5% (beats nothing), insurance, Hyderabad pickup with 2 extra days
const rules = [{ id: 1, label: "Peak", kind: "season" as const, adjust_pct: 10, date_from: "2027-03-01", date_to: "2027-03-31", days_of_week: [], days_before: null }];
const p3 = priceQuote({ pkg, vehicles: fleet.filter((v) => v.seats === 50), startDate: "2027-03-10", group: 100, offers: [], gstPct: 0, today: "2027-01-01",
  rules, repeatPct: 5, insurancePerHead: 49, pickup: { id: 1, city: "Hyderabad", surcharge: 45000, extra_days: 2 } });
assert.equal(p3.lines[0].rate, 22000);                       // 20,000 + 10%
assert.equal(p3.discountSource, "repeat"); assert.equal(p3.discount, 2200);  // 5% of 44,000
assert.equal(p3.taxable, 44000 + 90000 + 35000 + 4900 - 2200);
assert.equal(p3.vehicleDays, 3); assert.equal(p3.endDate, "2027-03-12");
const p4 = priceQuote({ pkg, vehicles: fleet.filter((v) => v.seats === 50), startDate: "2027-03-10", group: 100, offers, gstPct: 0, today: "2027-01-01", rules, repeatPct: 5 });
assert.equal(p4.discountSource, "offers");                   // 8% early bird beats 5% repeat: never stacked
console.log("✓ dynamic pricing, repeat discount, insurance and pickup city price correctly and never stack discounts");

// Split payment: a confirmed booking gets a trip; students share the balance and each payment lands once
const d2 = addDays(todayIST(), 210);
const [b2v] = await freeVehicles([d2]);
const h2 = await createHold({ pkgId, startDate: d2, group: 10, vehicleIds: [b2v.id], userId: uid, contact: { name: "T", phone: "9000000001" } });
await confirmPayment({ bookingId: h2.id, amount: h2.quote.advance, kind: "advance", paymentId: "pay_TEST2" });
const [trip] = await sql`select id from trips where booking_id = ${h2.id}`;
assert.ok(trip, "trip opened on confirmation");
const { splitEqually } = await import("../src/lib/trips");
await sql`insert into students (trip_id, name, phone) values (${trip.id}, 'A', '9100000001'), (${trip.id}, 'B', '9100000002'), (${trip.id}, 'C', '9100000003')`;
await sql`update students set is_free = true where trip_id = ${trip.id} and name = 'C'`;
await splitEqually(trip.id);
const sts = await sql`select id, amount_due from students where trip_id = ${trip.id} and not is_free order by name`;
const bal = h2.quote.total - h2.quote.advance;
assert.equal(sts[0].amount_due, Math.ceil(bal / 2));
for (const st of sts) await confirmPayment({ bookingId: h2.id, amount: Math.min(st.amount_due, bal - (st === sts[0] ? 0 : sts[0].amount_due)), kind: "student_share", paymentId: `pay_S${st.id}`, studentId: st.id });
const [after] = await sql`select amount_paid, total from bookings where id = ${h2.id}`;
assert.equal(after.amount_paid, after.total);
assert.equal((await sql`select count(*)::int n from students where trip_id = ${trip.id} and paid`)[0].n, 2);
console.log("✓ split payment: balance shared equally, free seat skipped, booking fully paid by students");

// Waitlist: cancelling frees the bus and notifies a waiting group that now fits
await sql`insert into waitlist (package_id, date, group_size, name, phone) values (${pkgId}, ${d2}, 10, 'W', '9200000000')`;
await cancelBooking(h2.id, true);
assert.equal((await sql`select status from waitlist where phone = '9200000000'`)[0].status, "notified");
console.log("✓ waitlist is notified when a cancellation frees a bus");
await sql`delete from waitlist where phone = '9200000000'`;

await sql`delete from bookings where user_id = ${uid}`;
await sql.end();
console.log("All engine tests passed.");

import "./env";
import postgres from "postgres";
import { scryptSync, randomBytes } from "node:crypto";
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });

const hash = (pw: string) => { const s = randomBytes(16).toString("hex"); return `${s}:${scryptSync(pw, s, 64).toString("hex")}`; };

// Admin
const email = process.env.ADMIN_EMAIL!, pw = process.env.ADMIN_PASSWORD!;
await sql`insert into users (name, email, role, password_hash) values ('Owner', ${email}, 'owner', ${hash(pw)})
          on conflict (email) do nothing`;

const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from vehicles`;
if (n > 0) { console.log("Sample data already present. Admin ensured."); await sql.end(); process.exit(0); }

// Fleet (Assumption in the brief: 2 x 20, 35, 50, 70 seats). Replace with the real fleet in the admin panel.
const fleet = [
  ["Tempo Traveller A", "KL-07-TT-2001", 20, ["Pushback seats", "Music system"]],
  ["Tempo Traveller B", "KL-07-TT-2002", 20, ["Pushback seats", "Music system"]],
  ["Mini Coach A", "KL-07-MC-3501", 35, ["Pushback seats", "Mic and speakers", "Luggage boot"]],
  ["Mini Coach B", "KL-07-MC-3502", 35, ["Pushback seats", "Mic and speakers", "Luggage boot"]],
  ["Coach A", "KL-07-CO-5001", 50, ["Air suspension", "LED screen", "Mic and speakers", "Luggage hold"]],
  ["Coach B", "KL-07-CO-5002", 50, ["Air suspension", "LED screen", "Mic and speakers", "Luggage hold"]],
  ["Double Axle Coach A", "KL-07-DA-7001", 70, ["Air suspension", "LED screens", "PA system", "Large luggage hold"]],
  ["Double Axle Coach B", "KL-07-DA-7002", 70, ["Air suspension", "LED screens", "PA system", "Large luggage hold"]],
] as const;
for (const [i, [name, reg, seats, features]] of fleet.entries())
  await sql`insert into vehicles (name, registration_no, seats, features, sort_order) values (${name}, ${reg}, ${seats}, ${features as unknown as string[]}, ${i})`;

const dest = async (name: string, state: string, slug: string, blurb: string) =>
  (await sql<{ id: number }[]>`insert into destinations (name, state, slug, blurb) values (${name}, ${state}, ${slug}, ${blurb}) returning id`)[0].id;
const alp = await dest("Alappuzha", "Kerala", "alappuzha", "Backwaters, houseboats and long quiet beaches.");
const mun = await dest("Munnar", "Kerala", "munnar", "Tea estates, cool air and the Western Ghats.");
const koc = await dest("Kochi", "Kerala", "kochi", "Port city, industry and old Fort Kochi.");
const hyd = await dest("Hyderabad", "Telangana", "hyderabad", "Forts, film city and the tech corridor.");

type Item = [string, string | null, string, string, string?, boolean?];
async function pkg(p: {
  dest: number; slug: string; title: string; summary: string; days: number; themes: string[]; featured?: boolean;
  inc: string[]; exc: string[]; perHead: { name: string; amount: number; enabled: boolean }[];
  prices: Record<number, number>; itinerary: { title: string; items: Item[] }[];
}) {
  const [{ id }] = await sql<{ id: number }[]>`
    insert into packages (destination_id, slug, title, summary, duration_days, themes, inclusions, exclusions, per_head_items, featured, status)
    values (${p.dest}, ${p.slug}, ${p.title}, ${p.summary}, ${p.days}, ${p.themes}, ${p.inc}, ${p.exc}, ${sql.json(p.perHead)}, ${p.featured ?? false}, 'published')
    returning id`;
  for (const [seats, rate] of Object.entries(p.prices)) await sql`insert into package_prices values (${id}, ${Number(seats)}, ${rate})`;
  for (const [d, day] of p.itinerary.entries()) {
    const [{ id: dayId }] = await sql<{ id: number }[]>`insert into itinerary_days (package_id, day_number, title) values (${id}, ${d + 1}, ${day.title}) returning id`;
    for (const [i, [start, end, title, type, notes, optional]] of day.items.entries())
      await sql`insert into itinerary_items (day_id, start_time, end_time, title, type, location_name, notes, is_optional, sort_order)
                values (${dayId}, ${start}, ${end}, ${title}, ${type}, ${title}, ${notes ?? null}, ${optional ?? false}, ${i})`;
  }
}

await pkg({
  dest: alp, slug: "alappuzha-backwater-day-trip", title: "Alappuzha Backwater Day Trip", featured: true,
  summary: "Beach, temple and three hours on a houseboat through Kuttanad, back home the same night.",
  days: 1, themes: ["Backwaters", "Beach"],
  inc: ["Vehicle with driver, fuel, toll and parking", "Houseboat cruise with Kerala lunch on board", "Trip coordinator on call"],
  exc: ["Lighthouse and monument entry tickets", "Personal shopping", "Anything not listed under inclusions"],
  perHead: [{ name: "Houseboat lunch", amount: 350, enabled: true }],
  prices: { 20: 9000, 35: 14000, 50: 20000, 70: 26000 },
  itinerary: [{ title: "Backwaters and beaches", items: [
    ["07:30", null, "Departure and pickup", "travel"],
    ["09:00", "09:30", "Breakfast", "food"],
    ["09:30", "10:30", "Alappuzha Beach and Lighthouse", "sightseeing", "Lighthouse entry is extra"],
    ["10:45", "11:45", "Ambalappuzha Sri Krishna Temple", "sightseeing"],
    ["12:00", "12:30", "Boarding at Punnamada jetty, safety briefing", "activity"],
    ["12:30", "15:30", "Houseboat cruise through the backwaters", "activity", "Lunch is included"],
    ["15:30", "16:30", "Kuttanad village and coir-making demo", "sightseeing", "", true],
    ["16:30", "17:30", "Marari Beach sunset, free time", "free"],
    ["17:30", "18:00", "Snacks and souvenir shopping", "free"],
    ["18:00", null, "Return journey, arrival around 20:30", "travel"],
  ] }],
});

await pkg({
  dest: mun, slug: "munnar-hills-3-day", title: "Munnar Hills, 3 Days", featured: true,
  summary: "Tea museum, Eravikulam, Mattupetty and Top Station, with two nights in the hills.",
  days: 3, themes: ["Hills", "Nature"],
  inc: ["Vehicle with driver for 3 days", "Driver night halt and allowance", "Trip coordinator on call"],
  exc: ["Hotel stay (we can arrange on request)", "Park and boating tickets", "Meals"],
  perHead: [{ name: "Park entry bundle", amount: 250, enabled: false }],
  prices: { 20: 26000, 35: 38000, 50: 52000, 70: 66000 },
  itinerary: [
    { title: "Up the ghat road", items: [["06:00", null, "Departure and pickup", "travel"], ["09:00", "09:45", "Breakfast at Adimali", "food"], ["10:30", "11:15", "Cheeyappara and Valara waterfalls", "sightseeing"], ["13:00", "14:00", "Lunch in Munnar town", "food"], ["15:00", "16:30", "Tata Tea Museum", "sightseeing"], ["17:00", null, "Check in, evening free", "free"]] },
    { title: "Eravikulam and Mattupetty", items: [["07:30", "08:15", "Breakfast", "food"], ["08:30", "11:30", "Eravikulam National Park", "sightseeing", "Book park tickets early in season"], ["12:30", "13:30", "Lunch", "food"], ["14:00", "16:00", "Mattupetty Dam and Echo Point", "sightseeing"], ["16:30", "17:30", "Kundala Lake boating", "activity", "", true]] },
    { title: "Top Station and home", items: [["06:30", "09:00", "Top Station viewpoint", "sightseeing"], ["09:30", "10:00", "Breakfast", "food"], ["10:30", null, "Return journey", "travel"]] },
  ],
});

await pkg({
  dest: koc, slug: "kochi-industrial-visit-2-day", title: "Kochi Industrial Visit, 2 Days", featured: true,
  summary: "An IV built for engineering and management students: one industry visit per day plus Fort Kochi.",
  days: 2, themes: ["Industrial Visit", "Heritage"],
  inc: ["Vehicle with driver for 2 days", "IV permission letters prepared for your college", "Trip coordinator on call"],
  exc: ["Hotel stay", "Meals", "Entry tickets"],
  perHead: [{ name: "IV coordination fee", amount: 150, enabled: true }],
  prices: { 20: 16000, 35: 24000, 50: 33000, 70: 42000 },
  itinerary: [
    { title: "Industry day", items: [["07:00", null, "Departure and pickup", "travel"], ["09:30", "12:30", "Industry visit 1 (confirmed per batch)", "activity", "Company is confirmed once your college letter is in"], ["13:00", "14:00", "Lunch", "food"], ["15:00", "17:00", "Marine Drive walk", "free"]] },
    { title: "Industry and Fort Kochi", items: [["09:00", "12:00", "Industry visit 2 (confirmed per batch)", "activity"], ["12:30", "13:30", "Lunch", "food"], ["14:00", "16:30", "Fort Kochi, Chinese fishing nets, Mattancherry", "sightseeing"], ["17:00", null, "Return journey", "travel"]] },
  ],
});

await pkg({
  dest: hyd, slug: "hyderabad-city-tour-2-day", title: "Hyderabad City Tour, 2 Days",
  summary: "Charminar, Golconda and a full day at Ramoji Film City.",
  days: 2, themes: ["Heritage", "City"],
  inc: ["Vehicle with driver for 2 days", "Trip coordinator on call"],
  exc: ["Hotel stay", "Meals", "Entry tickets"],
  perHead: [],
  prices: { 35: 30000, 50: 40000, 70: 52000 },
  itinerary: [
    { title: "Old city", items: [["08:00", null, "Pickup from hotel or station", "travel"], ["09:00", "11:00", "Charminar and Laad Bazaar", "sightseeing"], ["11:30", "13:00", "Chowmahalla Palace", "sightseeing"], ["13:00", "14:00", "Lunch", "food"], ["15:00", "18:00", "Golconda Fort and light show", "sightseeing"]] },
    { title: "Film City", items: [["08:30", null, "Drive to Ramoji Film City", "travel"], ["09:30", "17:30", "Ramoji Film City", "activity"], ["18:00", null, "Drop at hotel or station", "travel"]] },
  ],
});

// Offers by vehicle size (section 10.2). Example values, change in Admin > Offers.
await sql`insert into vehicle_offers (seats, label, kind, discount_pct, days_of_week, min_days_before, min_group, perks) values
  (20, 'Flat price for small groups', 'flat', 0, '{}', null, null, null),
  (35, '5% off weekday travel', 'weekday', 5, '{1,2,3,4,5}', null, null, null),
  (50, 'Early bird 8% off', 'early_bird', 8, '{}', 30, null, 'Free guide on 50-seaters'),
  (70, 'Bulk group 10% off', 'bulk', 10, '{}', null, 60, 'Split-payment link included')`;
await sql`insert into coupons (code, discount_type, value, min_group) values ('WELCOME10', 'pct', 10, 10)`;

console.log("Sample data loaded.");
await sql.end();

// Sample data for phases 2-3 (skipped if partners already exist). Change everything in the admin panel.
import "./env";
import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from partners`;
if (n === 0) {
  const dest = async (slug: string) => (await sql<{ id: number }[]>`select id from destinations where slug = ${slug}`)[0]?.id ?? null;
  const pkg = async (slug: string) => (await sql<{ id: number }[]>`select id from packages where slug = ${slug}`)[0]?.id;
  const alp = await dest("alappuzha"), mun = await dest("munnar");
  await sql`insert into partners (name, kind, destination_id, location, capacity, price, price_unit, description) values
    ('Kayal Queen (2-bedroom)', 'houseboat', ${alp}, 'Punnamada', 6, 9500, 'per night', 'Two air-conditioned bedrooms, Kerala meals cooked on board.'),
    ('Vembanad Group Boat', 'houseboat', ${alp}, 'Finishing Point', 40, 28000, 'per day cruise', 'Day cruise for large groups with lunch.'),
    ('Tea Valley Hostel', 'hotel', ${mun}, 'Chithirapuram', 60, 650, 'per bed per night', 'Dorm rooms for student groups, breakfast included.')`;
  await sql`insert into pricing_rules (label, kind, adjust_pct, date_from, date_to) values ('Peak IV season', 'season', 10, '2027-01-05', '2027-02-28')`;
  await sql`insert into pricing_rules (label, kind, adjust_pct, days_before, active) values ('Last-minute fill', 'last_minute', -5, 5, false)`;
  for (const s of ["alappuzha-backwater-day-trip", "munnar-hills-3-day", "kochi-industrial-visit-2-day"]) {
    const id = await pkg(s);
    if (id) await sql`insert into package_pickups (package_id, city, surcharge, extra_days) values (${id}, 'Coimbatore', 6000, 0), (${id}, 'Hyderabad', 45000, 2)`;
  }
  await sql`update packages set translations = ${sql.json({ ml: { title: "ആലപ്പുഴ കായൽ ഏകദിന യാത്ര", summary: "ബീച്ച്, ക്ഷേത്രം, കുട്ടനാട്ടിലൂടെ മൂന്ന് മണിക്കൂർ ഹൗസ്‌ബോട്ട് യാത്ര." }, ta: { title: "ஆலப்புழா காயல் ஒரு நாள் பயணம்" }, hi: { title: "अलप्पुझा बैकवॉटर एक दिन की यात्रा" } })}
            where slug = 'alappuzha-backwater-day-trip'`;
  console.log("Phase 2-3 sample data loaded.");
}
await sql.end();

import { sql } from "./db";
import { getLang, localize } from "./i18n";

export type PackageCard = {
  id: number; slug: string; title: string; summary: string | null; duration_days: number; themes: string[];
  image: string | null; destination: string; dest_slug: string; state: string; from_price: number | null; max_seats: number | null; featured: boolean;
  translations?: Record<string, { title?: string; summary?: string }>;
};

export async function listPackages(f: { dest?: string; days?: string; group?: number; budget?: number; theme?: string; featured?: boolean } = {}) {
  const rows = await sql<PackageCard[]>`
    select p.id, p.slug, p.title, p.summary, p.duration_days, p.themes, p.image, p.featured, p.translations,
           d.name destination, d.slug dest_slug, d.state,
           (select min(rate) from package_prices pp where pp.package_id = p.id) from_price,
           (select sum(v.seats)::int from vehicles v where v.active and exists
              (select 1 from package_prices pp where pp.package_id = p.id and pp.seats = v.seats)) max_seats
    from packages p join destinations d on d.id = p.destination_id
    where p.status = 'published' and d.status = 'published'
      ${f.dest ? sql`and d.slug = ${f.dest}` : sql``}
      ${f.theme ? sql`and ${f.theme} = any(p.themes)` : sql``}
      ${f.featured ? sql`and p.featured` : sql``}
      ${f.days === "1" ? sql`and p.duration_days = 1` : f.days === "2-3" ? sql`and p.duration_days between 2 and 3` : f.days === "4+" ? sql`and p.duration_days >= 4` : sql``}
    order by p.featured desc, p.created_at`;
  const lang = await getLang();
  return rows.map((p) => localize(p, lang)).filter((p) => (!f.group || (p.max_seats ?? 0) >= f.group) && (!f.budget || (p.from_price ?? Infinity) <= f.budget));
}

export const destinations = () =>
  sql<{ id: number; name: string; slug: string; state: string; blurb: string | null; image: string | null }[]>`
    select id, name, slug, state, blurb, image from destinations where status = 'published' order by state, name`;

export const themes = async () =>
  (await sql<{ t: string }[]>`select distinct unnest(themes) t from packages where status = 'published' order by 1`).map((r) => r.t);

export type Item = { id: number; start_time: string; end_time: string | null; title: string; type: string; location_name: string | null; lat: number | null; lng: number | null; notes: string | null; image: string | null; is_optional: boolean };
export type Day = { id: number; day_number: number; title: string | null; items: Item[] };

export async function itinerary(packageId: number): Promise<Day[]> {
  const days = await sql<Day[]>`select id, day_number, title from itinerary_days where package_id = ${packageId} order by day_number`;
  const items = await sql<(Item & { day_id: number })[]>`
    select i.* from itinerary_items i join itinerary_days d on d.id = i.day_id where d.package_id = ${packageId} order by i.sort_order, i.start_time`;
  return days.map((d) => ({ ...d, items: items.filter((i) => i.day_id === d.id) }));
}

export async function packageBySlug(slug: string, includeDraft = false) {
  const [p] = await sql<(PackageCard & { inclusions: string[]; exclusions: string[]; per_head_items: { name: string; amount: number; enabled: boolean }[]; advance_pct: number; seo_title: string | null; seo_description: string | null; status: string })[]>`
    select p.*, d.name destination, d.slug dest_slug, d.state from packages p join destinations d on d.id = p.destination_id
    where p.slug = ${slug} ${includeDraft ? sql`` : sql`and p.status = 'published'`}`;
  if (!p) return null;
  const prices = await sql<{ seats: number; rate: number }[]>`select seats, rate from package_prices where package_id = ${p.id} order by seats`;
  return { ...localize(p, await getLang()), prices };
}

export const fleetSizes = () =>
  sql<{ seats: number; count: number; features: string[]; image: string | null; ac: boolean }[]>`
    select seats, count(*)::int count, (array_agg(features order by id))[1] features, (array_agg(image order by id))[1] image, bool_and(ac) ac
    from vehicles where active group by seats order by seats`;

export const activeOffers = () =>
  sql<{ id: number; seats: number; label: string; kind: string; discount_pct: number; perks: string | null; min_days_before: number | null; min_group: number | null; days_of_week: number[] }[]>`
    select * from vehicle_offers where active and (valid_to is null or valid_to >= current_date) order by seats`;

export const approvedReviews = (packageId?: number) =>
  sql<{ id: number; rating: number; body: string; author: string; title: string; created_at: Date }[]>`
    select r.id, r.rating, r.body, coalesce(r.author, 'Group leader') author, p.title, r.created_at
    from reviews r join packages p on p.id = r.package_id
    where r.status = 'approved' and r.body is not null ${packageId ? sql`and r.package_id = ${packageId}` : sql``}
    order by r.created_at desc limit 12`;

export const pickupsFor = (packageId: number) =>
  sql<{ id: number; city: string; surcharge: number; extra_days: number }[]>`select * from package_pickups where package_id = ${packageId} order by city`;

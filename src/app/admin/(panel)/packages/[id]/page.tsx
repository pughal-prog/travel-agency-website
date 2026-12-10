import Link from "next/link";
import { notFound } from "next/navigation";
import AForm from "@/components/admin/AForm";
import ItineraryBuilder from "@/components/admin/ItineraryBuilder";
import { savePackage, saveDestination, savePickups, saveTranslations } from "../../../actions";
import { sql } from "@/lib/db";
import { itinerary } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function EditPackage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const isNew = id === "new";
  const [p] = isNew ? [] : await sql`select * from packages where id = ${Number(id) || 0}`;
  if (!isNew && !p) notFound();
  const [dests, sizes, prices, days] = await Promise.all([
    sql<{ id: number; name: string; state: string }[]>`select id, name, state from destinations order by state, name`,
    sql<{ seats: number }[]>`select distinct seats from vehicles where active order by seats`,
    isNew ? [] : sql<{ seats: number; rate: number }[]>`select seats, rate from package_prices where package_id = ${p.id}`,
    isNew ? [] : itinerary(p.id),
  ]);
  const priceRows = [...new Set([...sizes.map((s) => s.seats), ...prices.map((x) => x.seats)])].sort((a, b) => a - b)
    .map((seats) => ({ seats, rate: prices.find((x) => x.seats === seats)?.rate ?? null }));
  const initDays = days.map((d) => ({ title: d.title ?? "", items: d.items.map(({ id: _i, ...it }) => ({ ...it, end_time: it.end_time ?? "", notes: it.notes ?? "", image: it.image ?? "", location_name: it.location_name ?? "" })) }));
  return (
    <>
      <Link href="/admin/packages" className="text-sm underline">← Packages</Link>
      <h1 className="display mt-2 text-4xl">{isNew ? "New package" : p.title}</h1>
      {saved && <p className="mt-2 text-sm font-semibold text-ok">Created.</p>}
      <div className="mt-6 rounded-xl border border-line bg-white p-5">
        <AForm action={savePackage} submit={isNew ? "Create package" : "Save package"}>
          {!isNew && <input type="hidden" name="id" value={p.id} />}
          <div className="grid gap-3 md:grid-cols-3">
            <label className="field md:col-span-2">Title<input name="title" required defaultValue={p?.title} className="input" /></label>
            <label className="field">Destination
              <select name="destination_id" required defaultValue={p?.destination_id} className="input">{dests.map((d) => <option key={d.id} value={d.id}>{d.name}, {d.state}</option>)}</select>
            </label>
            <label className="field md:col-span-3">Short summary<textarea name="summary" rows={2} defaultValue={p?.summary ?? ""} className="input" /></label>
            <label className="field">Themes (comma separated)<input name="themes" defaultValue={p?.themes?.join(", ")} placeholder="Backwaters, Beach, Industrial Visit" className="input" /></label>
            <label className="field">Advance %<input name="advance_pct" type="number" min={10} max={100} defaultValue={p?.advance_pct ?? 30} className="input" /></label>
            <label className="field">Cover photo URL<input name="image" defaultValue={p?.image ?? ""} className="input" /></label>
            <label className="field">Included (one per line)<textarea name="inclusions" rows={4} defaultValue={p?.inclusions?.join("\n")} className="input" /></label>
            <label className="field">Not included (one per line)<textarea name="exclusions" rows={4} defaultValue={p?.exclusions?.join("\n")} className="input" /></label>
            <div className="grid content-start gap-3">
              <label className="field">URL slug<input name="slug" defaultValue={p?.slug} placeholder="made from the title" className="input" /></label>
              <label className="field">Status<select name="status" defaultValue={p?.status ?? "draft"} className="input"><option value="draft">Draft (hidden)</option><option value="published">Published</option></select></label>
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="featured" defaultChecked={p?.featured} /> Feature on the home page</label>
            </div>
            <label className="field">SEO title<input name="seo_title" defaultValue={p?.seo_title ?? ""} className="input" /></label>
            <label className="field md:col-span-2">SEO description<input name="seo_description" defaultValue={p?.seo_description ?? ""} className="input" /></label>
          </div>
          <hr className="my-4 border-line" />
          <ItineraryBuilder initDays={initDays} initPerHead={p?.per_head_items ?? []} initPrices={priceRows} />
        </AForm>
      </div>
      {!isNew && <PickupsAndTranslations id={p.id} tr={p.translations ?? {}} />}
      <details className="mt-6 rounded-xl border border-line bg-white p-5">
        <summary className="cursor-pointer font-bold">Add a destination (for example a new Hyderabad area)</summary>
        <div className="mt-4"><AForm action={saveDestination} submit="Add destination" reset>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="field">Name<input name="name" required className="input" /></label>
            <label className="field">State<input name="state" required className="input" /></label>
            <label className="field md:col-span-2">One-line description<input name="blurb" className="input" /></label>
          </div>
        </AForm></div>
      </details>
    </>
  );
}

async function PickupsAndTranslations({ id, tr }: { id: number; tr: Record<string, { title?: string; summary?: string }> }) {
  const pickups = await sql<{ city: string; surcharge: number; extra_days: number }[]>`select city, surcharge, extra_days from package_pickups where package_id = ${id} order by id`;
  const rows = [...pickups, ...Array(4).fill(null)].slice(0, 4);
  const langs = [["ml", "Malayalam"], ["ta", "Tamil"], ["te", "Telugu"], ["hi", "Hindi"]];
  return (
    <>
      <details className="mt-6 rounded-xl border border-line bg-white p-5">
        <summary className="cursor-pointer font-bold">Pickup cities ({pickups.length})</summary>
        <p className="mt-2 text-sm text-muted">For groups joining from another city, e.g. Hyderabad. The surcharge is per bus; extra days extend how long the buses are held (travel days).</p>
        <div className="mt-3"><AForm action={savePickups}><input type="hidden" name="package_id" value={id} />
          {rows.map((r, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <input name={`city_${i}`} defaultValue={r?.city ?? ""} placeholder="City" className="input !w-48" />
              <input name={`sur_${i}`} type="number" min={0} defaultValue={r?.surcharge ?? ""} placeholder="₹ per bus" className="input !w-32" />
              <input name={`days_${i}`} type="number" min={0} max={6} defaultValue={r?.extra_days ?? ""} placeholder="Extra days" className="input !w-28" />
            </div>
          ))}
        </AForm></div>
      </details>
      <details className="mt-6 rounded-xl border border-line bg-white p-5">
        <summary className="cursor-pointer font-bold">Translations ({Object.keys(tr).length} of 4)</summary>
        <p className="mt-2 text-sm text-muted">Title and summary in other languages. Empty fields fall back to English. Have a native speaker check them.</p>
        <div className="mt-3"><AForm action={saveTranslations}><input type="hidden" name="package_id" value={id} />
          {langs.map(([c, l]) => (
            <div key={c} className="grid gap-2 md:grid-cols-[8rem_1fr_2fr] md:items-center">
              <b className="text-sm">{l}</b>
              <input name={`${c}_title`} defaultValue={tr[c]?.title ?? ""} placeholder="Title" className="input" lang={c} />
              <input name={`${c}_summary`} defaultValue={tr[c]?.summary ?? ""} placeholder="Summary" className="input" lang={c} />
            </div>
          ))}
        </AForm></div>
      </details>
    </>
  );
}

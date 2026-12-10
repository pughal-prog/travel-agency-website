import AForm from "@/components/admin/AForm";
import { saveOffer } from "../../actions";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
type O = { id: number; seats: number; label: string; kind: string; discount_pct: number; days_of_week: number[]; min_days_before: number | null; min_group: number | null; perks: string | null; valid_from: string | null; valid_to: string | null; active: boolean };
const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Fields({ o, sizes }: { o?: O; sizes: number[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      {o && <input type="hidden" name="id" value={o.id} />}
      <label className="field">Bus size<select name="seats" defaultValue={o?.seats} className="input">{sizes.map((s) => <option key={s} value={s}>{s}-seater</option>)}</select></label>
      <label className="field">Kind<select name="kind" defaultValue={o?.kind ?? "weekday"} className="input"><option value="flat">Flat price</option><option value="weekday">Weekday</option><option value="early_bird">Early bird</option><option value="bulk">Bulk group</option></select></label>
      <label className="field">Label shown to customers<input name="label" defaultValue={o?.label} required className="input" /></label>
      <label className="field">Discount %<input name="discount_pct" type="number" step="0.5" min={0} max={50} defaultValue={o ? Number(o.discount_pct) : 0} className="input" /></label>
      <fieldset className="field">Weekdays (for weekday offers)<div className="flex flex-wrap gap-2 font-normal">{dow.map((d, i) => <label key={d} className="flex items-center gap-1"><input type="checkbox" name="dow" value={i} defaultChecked={o?.days_of_week.includes(i)} />{d}</label>)}</div></fieldset>
      <label className="field">Book at least N days ahead<input name="min_days_before" type="number" min={0} defaultValue={o?.min_days_before ?? ""} className="input" /></label>
      <label className="field">Minimum group size<input name="min_group" type="number" min={1} defaultValue={o?.min_group ?? ""} className="input" /></label>
      <label className="field">Perks (free guide, split-payment link…)<input name="perks" defaultValue={o?.perks ?? ""} className="input" /></label>
      <label className="field">Valid for travel from<input name="valid_from" type="date" defaultValue={o?.valid_from ?? ""} className="input" /></label>
      <label className="field">to<input name="valid_to" type="date" defaultValue={o?.valid_to ?? ""} className="input" /></label>
      <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={o?.active ?? true} /> Active</label>
      {o && <label className="flex items-center gap-2 self-end pb-3 text-sm text-full"><input type="checkbox" name="delete" value="1" /> Delete on save</label>}
    </div>
  );
}

export default async function Offers() {
  const [offers, sizes] = await Promise.all([sql<O[]>`select * from vehicle_offers order by seats, id`, sql<{ seats: number }[]>`select distinct seats from vehicles order by seats`]);
  const sz = sizes.map((s) => s.seats);
  return (
    <>
      <h1 className="display text-4xl">Offers by bus size</h1>
      <p className="mt-1 text-sm text-muted">Applied automatically in quotes. If several match one bus, the biggest discount wins; perks from all matching offers are shown. Coupons never stack with these: the customer gets the better of the two.</p>
      <div className="mt-6 grid gap-2">
        {offers.map((o) => (
          <details key={o.id} className="rounded-xl border border-line bg-white">
            <summary className="flex cursor-pointer flex-wrap gap-4 p-4"><b className="w-24">{o.seats}-seater</b><span className="flex-1">{o.label}</span><span>{Number(o.discount_pct)}%</span>{!o.active && <span className="chip s-full">Paused</span>}</summary>
            <div className="border-t border-line p-4"><AForm action={saveOffer}><Fields o={o} sizes={sz} /></AForm></div>
          </details>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-bold">New offer</h2>
      <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={saveOffer} submit="Add offer" reset><Fields sizes={sz} /></AForm></div>
    </>
  );
}

import AForm from "@/components/admin/AForm";
import { saveRule } from "../../actions";
import { sql } from "@/lib/db";
import type { PricingRule } from "@/lib/engine";

export const dynamic = "force-dynamic";
const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type Rr = PricingRule & { active: boolean };

function Fields({ r }: { r?: Rr }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      {r && <input type="hidden" name="id" value={r.id} />}
      <label className="field">Label (shown in quotes)<input name="label" defaultValue={r?.label} required className="input" placeholder="Peak IV season" /></label>
      <label className="field">Kind<select name="kind" defaultValue={r?.kind ?? "season"} className="input"><option value="season">Season (date range)</option><option value="weekend">Weekend</option><option value="weekday">Chosen weekdays</option><option value="early_bird">Early bird (N+ days ahead)</option><option value="last_minute">Last minute (within N days)</option></select></label>
      <label className="field">Adjust bus rate by %<input name="adjust_pct" type="number" step="0.5" defaultValue={r ? Number(r.adjust_pct) : 10} className="input" /></label>
      <label className="field">N days (early bird / last minute)<input name="days_before" type="number" min={0} defaultValue={r?.days_before ?? ""} className="input" /></label>
      <label className="field">From<input name="date_from" type="date" defaultValue={r?.date_from ?? ""} className="input" /></label>
      <label className="field">To<input name="date_to" type="date" defaultValue={r?.date_to ?? ""} className="input" /></label>
      <fieldset className="field">Weekdays<div className="flex flex-wrap gap-2 font-normal">{dow.map((d, i) => <label key={d} className="flex items-center gap-1"><input type="checkbox" name="dow" value={i} defaultChecked={r?.days_of_week.includes(i)} />{d}</label>)}</div></fieldset>
      <div className="flex gap-4 self-end pb-3 text-sm"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" name="active" defaultChecked={r?.active ?? true} /> Active</label>
        {r && <label className="flex items-center gap-2 text-full"><input type="checkbox" name="delete" value="1" /> Delete</label>}</div>
    </div>
  );
}

export default async function Pricing() {
  const rules = await sql<Rr[]>`select * from pricing_rules order by kind, id`;
  return (
    <>
      <h1 className="display text-4xl">Dynamic pricing</h1>
      <p className="mt-1 max-w-3xl text-sm text-muted">Rules move the bus rate up or down before offers are applied. Every matching rule adds up: a +15% peak season on a weekend with +5% weekend pricing gives +20%. Use negative values for cheaper days. The quote shows customers which rules applied.</p>
      <div className="mt-6 grid gap-2">{rules.map((r) => (
        <details key={r.id} className="rounded-xl border border-line bg-white">
          <summary className="flex cursor-pointer flex-wrap gap-4 p-4"><b className="flex-1">{r.label}</b><span className="text-muted">{r.kind.replace("_", " ")}</span><span className={Number(r.adjust_pct) > 0 ? "text-full" : "text-ok"}>{Number(r.adjust_pct) > 0 ? "+" : ""}{Number(r.adjust_pct)}%</span>{!r.active && <span className="chip s-full">Off</span>}</summary>
          <div className="border-t border-line p-4"><AForm action={saveRule}><Fields r={r} /></AForm></div>
        </details>))}</div>
      <h2 className="mt-10 text-lg font-bold">New rule</h2>
      <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={saveRule} submit="Add rule" reset><Fields /></AForm></div>
    </>
  );
}

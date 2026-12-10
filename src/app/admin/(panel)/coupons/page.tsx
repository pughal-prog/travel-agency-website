import AForm from "@/components/admin/AForm";
import { saveCoupon } from "../../actions";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
type C = { id: number; code: string; discount_type: string; value: number; applies_seats: number[]; applies_packages: number[]; valid_from: string | null; valid_to: string | null; travel_from: string | null; travel_to: string | null; usage_limit: number | null; per_customer_limit: number | null; min_group: number | null; used_count: number; status: string };

function Fields({ c }: { c?: C }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      {c && <input type="hidden" name="id" value={c.id} />}
      <label className="field">Code<input name="code" defaultValue={c?.code} required className="input uppercase" /></label>
      <label className="field">Type<select name="discount_type" defaultValue={c?.discount_type ?? "pct"} className="input"><option value="pct">Percent off</option><option value="flat">Rupees off</option></select></label>
      <label className="field">Value<input name="value" type="number" min={1} defaultValue={c?.value} required className="input" /></label>
      <label className="field">Status<select name="status" defaultValue={c?.status ?? "active"} className="input"><option value="active">Active</option><option value="paused">Paused</option></select></label>
      <label className="field">Bus sizes (comma, empty = all)<input name="applies_seats" defaultValue={c?.applies_seats.join(",")} placeholder="50,70" className="input" /></label>
      <label className="field">Package ids (comma, empty = all)<input name="applies_packages" defaultValue={c?.applies_packages.join(",")} className="input" /></label>
      <label className="field">Book from<input name="valid_from" type="date" defaultValue={c?.valid_from ?? ""} className="input" /></label>
      <label className="field">Book until<input name="valid_to" type="date" defaultValue={c?.valid_to ?? ""} className="input" /></label>
      <label className="field">Travel from<input name="travel_from" type="date" defaultValue={c?.travel_from ?? ""} className="input" /></label>
      <label className="field">Travel until<input name="travel_to" type="date" defaultValue={c?.travel_to ?? ""} className="input" /></label>
      <label className="field">Total uses<input name="usage_limit" type="number" min={1} defaultValue={c?.usage_limit ?? ""} className="input" /></label>
      <label className="field">Uses per customer<input name="per_customer_limit" type="number" min={1} defaultValue={c?.per_customer_limit ?? ""} className="input" /></label>
      <label className="field">Minimum group<input name="min_group" type="number" min={1} defaultValue={c?.min_group ?? ""} className="input" /></label>
      {c && <label className="flex items-center gap-2 self-end pb-3 text-sm text-full"><input type="checkbox" name="delete" value="1" /> Delete on save</label>}
    </div>
  );
}

export default async function Coupons() {
  const cs = await sql<C[]>`select * from coupons order by status, code`;
  const site = process.env.SITE_URL ?? "";
  return (
    <>
      <h1 className="display text-4xl">Coupons</h1>
      <div className="mt-6 grid gap-2">
        {cs.map((c) => (
          <details key={c.id} className="rounded-xl border border-line bg-white">
            <summary className="flex cursor-pointer flex-wrap gap-4 p-4"><b className="w-32 font-mono">{c.code}</b><span>{c.discount_type === "pct" ? `${c.value}%` : `₹${c.value}`} off</span><span className="text-muted">used {c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</span><span className={`chip ${c.status === "active" ? "s-available" : "s-full"}`}>{c.status}</span></summary>
            <div className="border-t border-line p-4"><AForm action={saveCoupon}><Fields c={c} /></AForm>
              <p className="mt-3 text-xs text-muted">Share link: {site}/packages?coupon={c.code} (customers type it at checkout)</p></div>
          </details>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-bold">New coupon</h2>
      <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={saveCoupon} submit="Add coupon" reset><Fields /></AForm></div>
    </>
  );
}

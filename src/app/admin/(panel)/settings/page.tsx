import AForm from "@/components/admin/AForm";
import { addStaff, saveDestination, saveSettings } from "../../actions";
import { currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export default async function Settings() {
  const [s, me, dests, staff, log] = await Promise.all([
    getSettings(), currentUser(),
    sql<{ id: number; name: string; state: string; slug: string; blurb: string | null; image: string | null; status: string }[]>`select * from destinations order by state, name`,
    sql<{ email: string; name: string | null; role: string }[]>`select email, name, role from users where role in ('owner','staff') order by role, email`,
    sql<{ at: Date; action: string; entity: string; entity_id: string | null; email: string | null }[]>`select a.at, a.action, a.entity, a.entity_id, u.email from audit_log a left join users u on u.id = a.user_id order by a.at desc limit 40`,
  ]);
  const owner = me?.role === "owner";
  const tiers = [...s.refundTiers, ...Array(5).fill(null)].slice(0, 5);
  return (
    <>
      <h1 className="display text-4xl">Settings</h1>
      {!owner && <p className="mt-2 text-sm text-warn">Only the owner can change settings and staff.</p>}
      <div className="mt-6 rounded-xl border border-line bg-white p-5">
        <AForm action={saveSettings}>
          <h2 className="font-bold">Agency (printed on invoices)</h2>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="field">Name<input name="a_name" defaultValue={s.agency.name} className="input" /></label>
            <label className="field">GSTIN<input name="a_gstin" defaultValue={s.agency.gstin} className="input uppercase" /></label>
            <label className="field">State<input name="a_state" defaultValue={s.agency.state} className="input" /></label>
            <label className="field">SAC code<input name="a_sac" defaultValue={s.agency.sac} className="input" /></label>
            <label className="field md:col-span-2">Address<input name="a_address" defaultValue={s.agency.address} className="input" /></label>
            <label className="field">Phone<input name="a_phone" defaultValue={s.agency.phone} className="input" /></label>
            <label className="field">Email<input name="a_email" defaultValue={s.agency.email} className="input" /></label>
          </div>
          <h2 className="mt-4 font-bold">Booking rules</h2>
          <div className="grid gap-3 md:grid-cols-5">
            <label className="field">GST %<input name="gstPct" type="number" step="0.5" defaultValue={s.gstPct} className="input" /></label>
            <label className="field">Hold while paying (min)<input name="holdMinutes" type="number" min={5} max={30} defaultValue={s.holdMinutes} className="input" /></label>
            <label className="field">Max buses per booking<input name="maxVehicles" type="number" min={1} max={8} defaultValue={s.maxVehicles} className="input" /></label>
            <label className="field">"Available" above % seats free<input name="availableThreshold" type="number" min={5} max={95} defaultValue={Math.round(s.availableThreshold * 100)} className="input" /></label>
            <label className="field">Balance due (days before)<input name="balanceDueDays" type="number" min={0} defaultValue={s.balanceDueDays} className="input" /></label>
          </div>
          <h2 className="mt-4 font-bold">Growth and add-ons</h2>
          <div className="grid gap-3 md:grid-cols-5">
            <label className="field">Repeat discount after N trips<input name="repeatMinBookings" type="number" min={0} defaultValue={s.repeatMinBookings} className="input" /></label>
            <label className="field">Repeat discount %<input name="repeatPct" type="number" min={0} max={50} defaultValue={s.repeatPct} className="input" /></label>
            <label className="field">Insurance ₹ per person (0 = off)<input name="insurancePerHead" type="number" min={0} defaultValue={s.insurancePerHead} className="input" /></label>
            <label className="field">Insurance description<input name="insuranceProvider" defaultValue={s.insuranceProvider} className="input" /></label>
            <label className="field">Ambassador credit ₹ per trip<input name="referralCredit" type="number" min={0} defaultValue={s.referralCredit} className="input" /></label>
          </div>
          <h2 className="mt-4 font-bold">Refund schedule</h2>
          <p className="text-xs text-muted">Cancelling at least N days before travel refunds P% of what was paid. Leave a row empty to drop it.</p>
          <div className="grid gap-2 md:grid-cols-5">
            {tiers.map((t, i) => (
              <div key={i} className="flex gap-1">
                <input name={`tier_days_${i}`} type="number" min={0} defaultValue={t?.minDays ?? ""} placeholder="days" className="input !py-1.5" aria-label="Days before" />
                <input name={`tier_pct_${i}`} type="number" min={0} max={100} defaultValue={t?.pct ?? ""} placeholder="%" className="input !py-1.5" aria-label="Refund percent" />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">GST rate, SAC code and refund wording are placeholders: confirm them with your CA and legal adviser before launch.</p>
        </AForm>
      </div>

      <h2 className="mt-10 text-lg font-bold">Destinations</h2>
      <div className="mt-3 grid gap-2">
        {dests.map((d) => (
          <details key={d.id} className="rounded-xl border border-line bg-white">
            <summary className="cursor-pointer p-4"><b>{d.name}</b>, {d.state} {d.status === "draft" && <span className="chip s-limited">hidden</span>}</summary>
            <div className="border-t border-line p-4"><AForm action={saveDestination}>
              <input type="hidden" name="id" value={d.id} />
              <div className="grid gap-3 md:grid-cols-3">
                <label className="field">Name<input name="name" defaultValue={d.name} className="input" /></label>
                <label className="field">State<input name="state" defaultValue={d.state} className="input" /></label>
                <label className="field">Slug<input name="slug" defaultValue={d.slug} className="input" /></label>
                <label className="field">Description<input name="blurb" defaultValue={d.blurb ?? ""} className="input" /></label>
                <label className="field">Photo URL<input name="image" defaultValue={d.image ?? ""} className="input" /></label>
                <label className="field">Status<select name="status" defaultValue={d.status} className="input"><option value="published">Visible</option><option value="draft">Hidden</option></select></label>
              </div>
            </AForm></div>
          </details>
        ))}
      </div>

      {owner && <>
        <h2 className="mt-10 text-lg font-bold">Staff</h2>
        <ul className="mt-2 text-sm">{staff.map((x) => <li key={x.email}>{x.email} · {x.role}</li>)}</ul>
        <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={addStaff} submit="Add staff" reset>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="field">Name<input name="name" className="input" /></label>
            <label className="field">Email<input name="email" type="email" required className="input" /></label>
            <label className="field">Temporary password<input name="password" type="password" minLength={10} required className="input" /></label>
            <label className="field">Role<select name="role" className="input"><option value="staff">Staff (bookings, calendar)</option><option value="owner">Owner (everything)</option></select></label>
          </div>
          <p className="text-xs text-muted">They set up their authenticator app at first sign-in.</p>
        </AForm></div>
      </>}

      <h2 className="mt-10 text-lg font-bold">Recent changes</h2>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-white text-sm">
        <table className="w-full"><tbody>{log.map((l, i) => <tr key={i} className="border-t border-line"><td className="p-2 whitespace-nowrap">{new Date(l.at).toLocaleString("en-IN")}</td><td className="p-2">{l.email ?? "customer"}</td><td className="p-2">{l.action} {l.entity}</td><td className="p-2 text-muted">{l.entity_id}</td></tr>)}</tbody></table>
      </div>
    </>
  );
}

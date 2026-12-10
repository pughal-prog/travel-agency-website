import AForm from "@/components/admin/AForm";
import { savePartner, setPartnerDays, setPartnerRequest } from "../../actions";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";

export const dynamic = "force-dynamic";
type P = { id: number; name: string; kind: string; destination_id: number | null; location: string | null; capacity: number; price: number; price_unit: string; description: string | null; image: string | null; contact_phone: string | null; active: boolean };

function Fields({ p, dests }: { p?: P; dests: { id: number; name: string }[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <label className="field">Name<input name="name" defaultValue={p?.name} required className="input" /></label>
      <label className="field">Type<select name="kind" defaultValue={p?.kind ?? "houseboat"} className="input"><option value="houseboat">Houseboat</option><option value="hotel">Hotel</option><option value="homestay">Homestay</option></select></label>
      <label className="field">Destination<select name="destination_id" defaultValue={p?.destination_id ?? ""} className="input">{dests.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label className="field">Location<input name="location" defaultValue={p?.location ?? ""} className="input" /></label>
      <label className="field">Sleeps / capacity<input name="capacity" type="number" min={1} defaultValue={p?.capacity ?? 2} className="input" /></label>
      <label className="field">Price ₹<input name="price" type="number" min={0} defaultValue={p?.price ?? 0} className="input" /></label>
      <label className="field">Price unit<input name="price_unit" defaultValue={p?.price_unit ?? "per night"} className="input" /></label>
      <label className="field">Partner phone<input name="contact_phone" defaultValue={p?.contact_phone ?? ""} className="input" /></label>
      <label className="field md:col-span-2">Description<input name="description" defaultValue={p?.description ?? ""} className="input" /></label>
      <label className="field">Photo URL<input name="image" defaultValue={p?.image ?? ""} className="input" /></label>
      <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Listed</label>
    </div>
  );
}

export default async function Partners() {
  const [ps, dests, reqs, days] = await Promise.all([
    sql<P[]>`select * from partners order by name`, sql<{ id: number; name: string }[]>`select id, name from destinations order by name`,
    sql<{ id: number; partner: string; date: string; nights: number; guests: number; name: string; phone: string; note: string | null; status: string }[]>`
      select r.*, p.name partner from partner_requests r join partners p on p.id = r.partner_id where r.status = 'new' or r.date >= current_date order by r.date`,
    sql<{ partner_id: number; date: string; status: string }[]>`select partner_id, date, status from partner_days where date >= current_date order by date`,
  ]);
  return (
    <>
      <h1 className="display text-4xl">Hotels and houseboats</h1>
      <h2 className="mt-6 text-lg font-bold">Requests</h2>
      <div className="mt-2 grid gap-2">{reqs.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4 text-sm">
          <b>{r.partner}</b><span>{fmtDate(r.date)} · {r.nights} night{r.nights > 1 ? "s" : ""} · {r.guests} guests</span><span>{r.name} · <a href={`tel:+91${r.phone}`} className="underline">{r.phone}</a></span>{r.note && <span className="text-muted">{r.note}</span>}
          <span className="ml-auto">{r.status === "new" ? <form action={setPartnerRequest} className="flex gap-2"><input type="hidden" name="id" value={r.id} />
            <button name="status" value="confirmed" className="btn btn-dark !py-1 text-xs">Confirm and block dates</button><button name="status" value="declined" className="btn btn-ghost !py-1 text-xs">Decline</button></form> : r.status}</span>
        </div>))}{!reqs.length && <p className="text-sm text-muted">No requests.</p>}</div>

      <h2 className="mt-10 text-lg font-bold">Partners</h2>
      <div className="mt-2 grid gap-2">{ps.map((p) => {
        const booked = days.filter((d) => d.partner_id === p.id);
        return (
          <details key={p.id} className="rounded-xl border border-line bg-white">
            <summary className="flex cursor-pointer flex-wrap gap-4 p-4"><b className="flex-1">{p.name}</b><span className="capitalize text-muted">{p.kind}</span><span>{booked.length} upcoming dates taken</span>{!p.active && <span className="chip s-full">Hidden</span>}</summary>
            <div className="grid gap-4 border-t border-line p-4">
              <AForm action={savePartner}><Fields p={p} dests={dests} /></AForm>
              <div className="rounded-lg bg-paper p-3">
                <p className="text-sm font-bold">Availability</p>
                <p className="text-xs text-muted">Taken: {booked.map((d) => `${d.date.slice(5)}${d.status === "blocked" ? "×" : ""}`).join(", ") || "none"}</p>
                <AForm action={setPartnerDays} submit="Update dates"><input type="hidden" name="partner_id" value={p.id} />
                  <div className="flex flex-wrap gap-2"><input type="date" name="from" required className="input !w-auto" /><input type="date" name="to" className="input !w-auto" />
                    <select name="status" className="input !w-auto"><option value="booked">Booked</option><option value="blocked">Blocked by partner</option><option value="available">Make available</option></select><input name="note" placeholder="Note" className="input !w-40" /></div></AForm>
              </div>
            </div>
          </details>);
      })}</div>
      <h2 className="mt-10 text-lg font-bold">Add a partner</h2>
      <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={savePartner} submit="Add partner" reset><Fields dests={dests} /></AForm></div>
    </>
  );
}

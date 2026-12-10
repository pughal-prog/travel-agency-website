import AForm from "@/components/admin/AForm";
import { saveVehicle } from "../../actions";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
type V = { id: number; name: string; registration_no: string | null; seats: number; ac: boolean; features: string[]; image: string | null; active: boolean };

function Fields({ v }: { v?: V }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      {v && <input type="hidden" name="id" value={v.id} />}
      <label className="field">Name<input name="name" defaultValue={v?.name} required className="input" /></label>
      <label className="field">Registration no.<input name="registration_no" defaultValue={v?.registration_no ?? ""} className="input uppercase" /></label>
      <label className="field">Seats<input name="seats" type="number" min={1} defaultValue={v?.seats} required className="input" /></label>
      <label className="field">Photo URL<input name="image" defaultValue={v?.image ?? ""} className="input" placeholder="https://…" /></label>
      <label className="field md:col-span-2">Features (one per line)<textarea name="features" rows={3} defaultValue={v?.features.join("\n")} className="input" /></label>
      <div className="flex gap-6 self-center text-sm font-semibold">
        <label className="flex items-center gap-2"><input type="checkbox" name="ac" defaultChecked={v?.ac ?? true} /> AC</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={v?.active ?? true} /> In service</label>
      </div>
    </div>
  );
}

export default async function Vehicles() {
  const vs = await sql<V[]>`select * from vehicles order by sort_order, seats, id`;
  return (
    <>
      <h1 className="display text-4xl">Vehicles</h1>
      <p className="mt-1 text-sm text-muted">A vehicle taken out of service disappears from quotes and the public calendar. Its existing bookings stay.</p>
      <div className="mt-6 grid gap-2">
        {vs.map((v) => (
          <details key={v.id} className="rounded-xl border border-line bg-white">
            <summary className="flex cursor-pointer flex-wrap items-center gap-4 p-4">
              <b className="w-48">{v.name}</b><span className="w-28 text-muted">{v.registration_no}</span><span>{v.seats} seats</span>
              {!v.active && <span className="chip s-full">Out of service</span>}
            </summary>
            <div className="border-t border-line p-4"><AForm action={saveVehicle}><Fields v={v} /></AForm></div>
          </details>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-bold">Add a vehicle</h2>
      <div className="mt-3 rounded-xl border border-line bg-white p-4"><AForm action={saveVehicle} submit="Add vehicle" reset><Fields /></AForm></div>
    </>
  );
}

"use client";
import { useState } from "react";

type Item = { start_time: string; end_time?: string; title: string; type: string; location_name?: string; lat?: number | null; lng?: number | null; notes?: string; image?: string; is_optional?: boolean };
type Day = { title?: string; items: Item[] };
type PH = { name: string; amount: number; enabled: boolean };
const types = [["travel", "Travel"], ["food", "Food"], ["sightseeing", "Sightseeing"], ["activity", "Activity"], ["free", "Free time"]];
const blank = (): Item => ({ start_time: "09:00", title: "", type: "sightseeing" });

export default function ItineraryBuilder({ initDays, initPerHead, initPrices }: { initDays: Day[]; initPerHead: PH[]; initPrices: { seats: number; rate: number | null }[] }) {
  const [days, setDays] = useState<Day[]>(initDays.length ? initDays : [{ items: [blank()] }]);
  const [ph, setPh] = useState<PH[]>(initPerHead);
  const [prices, setPrices] = useState(initPrices);
  const [drag, setDrag] = useState<[number, number] | null>(null);
  const upd = (d: number, i: number, patch: Partial<Item>) => setDays((ds) => ds.map((day, x) => (x !== d ? day : { ...day, items: day.items.map((it, y) => (y === i ? { ...it, ...patch } : it)) })));
  const move = (d: number, from: number, to: number) => setDays((ds) => ds.map((day, x) => {
    if (x !== d || to < 0 || to >= day.items.length) return day;
    const items = [...day.items]; const [m] = items.splice(from, 1); items.splice(to, 0, m); return { ...day, items };
  }));
  return (
    <div className="grid gap-8">
      <input type="hidden" name="days" value={JSON.stringify(days)} />
      <input type="hidden" name="per_head" value={JSON.stringify(ph)} />
      <input type="hidden" name="prices" value={JSON.stringify(prices)} />

      <section>
        <h2 className="text-lg font-bold">Price per bus size</h2>
        <p className="text-sm text-muted">Leave a size empty if this package can't run on it. Covers bus, driver and fuel for the whole package.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {prices.map((p, i) => (
            <label key={p.seats} className="field w-36">{p.seats}-seater (₹)
              <input type="number" min={0} className="input" value={p.rate ?? ""} onChange={(e) => setPrices(prices.map((x, j) => (j === i ? { ...x, rate: e.target.value === "" ? null : Number(e.target.value) } : x)))} />
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">Per-person charges</h2>
        <div className="mt-3 grid gap-2">
          {ph.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input className="input !w-60" placeholder="e.g. Houseboat lunch" value={p.name} onChange={(e) => setPh(ph.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input className="input !w-32" type="number" min={0} placeholder="₹ per person" value={p.amount} onChange={(e) => setPh(ph.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x)))} />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={p.enabled} onChange={(e) => setPh(ph.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))} /> Charge it</label>
              <button type="button" className="text-sm text-full underline" onClick={() => setPh(ph.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="justify-self-start text-sm font-semibold underline" onClick={() => setPh([...ph, { name: "", amount: 0, enabled: true }])}>+ Add a per-person charge</button>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">Itinerary</h2>
        <p className="text-sm text-muted">Drag stops to reorder them. The number of days here sets the package length.</p>
        {days.map((day, d) => (
          <div key={d} className="mt-4 rounded-xl border border-line bg-paper/40 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <b>Day {d + 1}</b>
              <input className="input !w-72 !py-1.5" placeholder="Day title (optional)" value={day.title ?? ""} onChange={(e) => setDays(days.map((x, j) => (j === d ? { ...x, title: e.target.value } : x)))} />
              {days.length > 1 && <button type="button" className="ml-auto text-sm text-full underline" onClick={() => confirm("Remove this whole day?") && setDays(days.filter((_, j) => j !== d))}>Remove day</button>}
            </div>
            <ol className="mt-3 grid gap-2">
              {day.items.map((it, i) => (
                <li key={i} draggable onDragStart={() => setDrag([d, i])} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag && drag[0] === d) move(d, drag[1], i); setDrag(null); }}
                  className={`grid gap-2 rounded-lg border bg-white p-3 md:grid-cols-[auto_5.5rem_5.5rem_1fr_8rem_auto] md:items-center ${drag?.[0] === d && drag[1] === i ? "opacity-40" : ""} ${it.is_optional ? "border-dashed" : "border-line"}`}>
                  <span className="hidden cursor-grab px-1 text-muted md:block" title="Drag to reorder">⋮⋮</span>
                  <input className="input !py-1.5" type="time" value={it.start_time} onChange={(e) => upd(d, i, { start_time: e.target.value })} aria-label="Start" />
                  <input className="input !py-1.5" type="time" value={it.end_time ?? ""} onChange={(e) => upd(d, i, { end_time: e.target.value })} aria-label="End" />
                  <input className="input !py-1.5" placeholder="What happens" value={it.title} onChange={(e) => upd(d, i, { title: e.target.value })} />
                  <select className="input !py-1.5" value={it.type} onChange={(e) => upd(d, i, { type: e.target.value })}>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  <span className="flex gap-1">
                    <button type="button" className="px-1" onClick={() => move(d, i, i - 1)} aria-label="Move up">↑</button>
                    <button type="button" className="px-1" onClick={() => move(d, i, i + 1)} aria-label="Move down">↓</button>
                    <button type="button" className="px-1 text-full" onClick={() => setDays(days.map((x, j) => (j === d ? { ...x, items: x.items.filter((_, y) => y !== i) } : x)))} aria-label="Remove">✕</button>
                  </span>
                  <details className="md:col-span-6">
                    <summary className="cursor-pointer text-xs font-semibold text-muted">Notes, photo, map and optional</summary>
                    <div className="mt-2 grid gap-2 md:grid-cols-4">
                      <input className="input !py-1.5 md:col-span-2" placeholder="Notes shown under the title" value={it.notes ?? ""} onChange={(e) => upd(d, i, { notes: e.target.value })} />
                      <input className="input !py-1.5 md:col-span-2" placeholder="Photo URL" value={it.image ?? ""} onChange={(e) => upd(d, i, { image: e.target.value })} />
                      <input className="input !py-1.5" placeholder="Place name" value={it.location_name ?? ""} onChange={(e) => upd(d, i, { location_name: e.target.value })} />
                      <input className="input !py-1.5" placeholder="Latitude e.g. 9.4981" value={it.lat ?? ""} onChange={(e) => upd(d, i, { lat: e.target.value ? Number(e.target.value) : null })} />
                      <input className="input !py-1.5" placeholder="Longitude e.g. 76.3388" value={it.lng ?? ""} onChange={(e) => upd(d, i, { lng: e.target.value ? Number(e.target.value) : null })} />
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(it.is_optional)} onChange={(e) => upd(d, i, { is_optional: e.target.checked })} /> Optional stop</label>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
            <button type="button" className="mt-2 text-sm font-semibold underline" onClick={() => setDays(days.map((x, j) => (j === d ? { ...x, items: [...x.items, blank()] } : x)))}>+ Add stop</button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost mt-4 !py-2 text-sm" onClick={() => setDays([...days, { items: [blank()] }])}>+ Add day</button>
      </section>
    </div>
  );
}

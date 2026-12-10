"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { setCalendar } from "@/app/admin/actions";

type Cell = { status: "held" | "booked" | "blocked"; ref: string | null; note: string | null };
type Props = { vehicles: { id: number; name: string; seats: number }[]; days: string[]; cells: Record<string, Cell>; today: string };
const tone = { held: "bg-warn/25 text-warn", booked: "bg-moss text-paper", blocked: "bg-[repeating-linear-gradient(45deg,#d6ccb9_0_4px,#efe8da_4px_8px)] text-ink" };
const letter = { held: "H", booked: "B", blocked: "X" };

export default function AdminCalendar({ vehicles, days, cells, today }: Props) {
  const [filter, setFilter] = useState<number | "all">("all");
  const [anchor, setAnchor] = useState<[number, number] | null>(null);
  const [end, setEnd] = useState<[number, number] | null>(null);
  const [dragging, setDragging] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const rows = filter === "all" ? vehicles : vehicles.filter((v) => v.id === filter);
  useEffect(() => { const up = () => setDragging(false); addEventListener("pointerup", up); return () => removeEventListener("pointerup", up); }, []);

  const sel = anchor && end ? { r0: Math.min(anchor[0], end[0]), r1: Math.max(anchor[0], end[0]), c0: Math.min(anchor[1], end[1]), c1: Math.max(anchor[1], end[1]) } : null;
  const inSel = (r: number, c: number) => sel && r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1;
  const apply = (status: "available" | "blocked" | "booked") => {
    if (!sel) return;
    const vehicleIds = rows.slice(sel.r0, sel.r1 + 1).map((v) => v.id), dates = days.slice(sel.c0, sel.c1 + 1);
    start(async () => {
      const r = await setCalendar({ vehicleIds, dates, status, note });
      setMsg(r ?? null);
      if (r?.ok) { setAnchor(null); setEnd(null); setNote(""); }
    });
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <select className="input !w-auto !py-1.5 text-sm" value={filter} onChange={(e) => { setFilter(e.target.value === "all" ? "all" : Number(e.target.value)); setAnchor(null); setEnd(null); }}>
          <option value="all">All vehicles</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.seats})</option>)}
        </select>
        <span className="flex gap-3 text-xs"><span><b className="inline-block size-3 rounded bg-moss align-middle" /> Booked</span><span><b className="inline-block size-3 rounded bg-warn/40 align-middle" /> Held (paying)</span><span><b className={`inline-block size-3 rounded align-middle ${tone.blocked}`} /> Blocked</span><span><b className="inline-block size-3 rounded border border-line bg-white align-middle" /> Available</span></span>
      </div>
      <p className="mt-2 text-sm text-muted">Click a cell, or drag across dates and vehicles, then choose what to do. Customer bookings can't be overwritten here.</p>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white select-none">
        <table className="text-xs">
          <thead><tr><th className="sticky left-0 z-10 bg-white p-2 text-left">Vehicle</th>
            {days.map((d) => { const wd = new Date(d + "T00:00:00Z").getUTCDay(); return <th key={d} className={`min-w-9 p-1 text-center font-semibold ${d === today ? "text-laterite" : wd === 0 ? "text-full" : ""}`}>{Number(d.slice(8))}<br /><span className="font-normal text-muted">{"SMTWTFS"[wd]}</span></th>; })}
          </tr></thead>
          <tbody>
            {rows.map((v, r) => (
              <tr key={v.id} className="border-t border-line">
                <th className="sticky left-0 z-10 bg-white p-2 text-left font-semibold whitespace-nowrap">{v.name}<span className="ml-1 font-normal text-muted">{v.seats}</span></th>
                {days.map((d, c) => {
                  const cell = cells[`${v.id}:${d}`];
                  return (
                    <td key={d} title={cell ? `${cell.status}${cell.ref ? " · " + cell.ref : ""}${cell.note ? " · " + cell.note : ""}` : "Available"}
                      onPointerDown={() => { setAnchor([r, c]); setEnd([r, c]); setDragging(true); setMsg(null); }}
                      onPointerEnter={() => dragging && setEnd([r, c])}
                      className={`h-9 cursor-cell border-l border-line p-0 text-center font-bold ${cell ? tone[cell.status] : ""} ${inSel(r, c) ? "outline-2 -outline-offset-2 outline-laterite" : ""} ${d < today ? "opacity-40" : ""}`}>
                      {cell?.ref ? <Link href={`/admin/bookings/${cell.ref}`} onPointerDown={(e) => e.stopPropagation()} className="block leading-9">{letter[cell.status]}</Link> : cell ? letter[cell.status] : ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sel && (
        <div className="sticky bottom-4 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-ink bg-white p-3 shadow-lg">
          <span className="text-sm font-semibold">{(sel.r1 - sel.r0 + 1) * (sel.c1 - sel.c0 + 1)} cells: {days[sel.c0].slice(5)}{sel.c1 > sel.c0 && ` to ${days[sel.c1].slice(5)}`}</span>
          <input className="input !w-48 !py-1.5 text-sm" placeholder="Note (e.g. FC renewal)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button disabled={pending} onClick={() => apply("blocked")} className="btn btn-ghost !py-1.5 text-sm">Block for maintenance</button>
          <button disabled={pending} onClick={() => apply("booked")} className="btn btn-ghost !py-1.5 text-sm">Mark booked offline</button>
          <button disabled={pending} onClick={() => apply("available")} className="btn btn-dark !py-1.5 text-sm">Release (available)</button>
          <button onClick={() => { setAnchor(null); setEnd(null); }} className="ml-auto text-sm underline">Clear</button>
        </div>
      )}
      {msg?.error && <p className="mt-3 rounded-lg bg-full/10 p-3 text-sm font-semibold text-full">{msg.error}</p>}
      {msg?.ok && <p className="mt-3 text-sm font-semibold text-ok">Saved. The public calendar shows it now.</p>}
      <p className="mt-4 text-xs text-muted">For a phone or WhatsApp booking with a customer and money attached, use <Link href="/admin/bookings/new" className="underline">New manual booking</Link> instead, so it gets a booking number and an invoice.</p>
    </div>
  );
}

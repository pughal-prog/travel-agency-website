"use client";
import { useEffect, useState } from "react";
import { statusLabel } from "@/lib/tripStatus";

type D = { status: string; lat: number | null; lng: number | null; seen: string | null; events: { status: string; note: string | null; at: string }[] };
const ago = (iso: string) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };

export default function TrackView({ token }: { token: string }) {
  const [d, setD] = useState<D | null>(null);
  useEffect(() => {
    const load = () => fetch(`/api/track/${token}`).then((r) => r.json()).then(setD).catch(() => {});
    load(); const i = setInterval(load, 30000); return () => clearInterval(i);
  }, [token]);
  if (!d) return <p className="text-muted">Loading…</p>;
  const fresh = d.seen && Date.now() - Date.parse(d.seen) < 15 * 60000;
  return (
    <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
      <div className="overflow-hidden rounded-2xl border border-line bg-paper-2">
        {d.lat != null && d.lng != null ? (
          <iframe title="Bus location" className="h-96 w-full"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${d.lng - 0.04},${d.lat - 0.025},${d.lng + 0.04},${d.lat + 0.025}&marker=${d.lat},${d.lng}`} />
        ) : <div className="grid h-96 place-items-center p-6 text-center text-muted">The bus hasn't shared its location yet. It appears here once the driver starts the trip.</div>}
        {d.seen && <p className={`px-4 py-2 text-sm ${fresh ? "text-ok" : "text-warn"}`}>Last position {ago(d.seen)}{!fresh && " (signal may be weak, updates resume automatically)"}</p>}
      </div>
      <div>
        <p className="eyebrow">Now</p>
        <p className="display text-4xl">{statusLabel(d.status)}</p>
        <ol className="mt-6 grid gap-3 border-l-2 border-line pl-4">
          {d.events.map((e, i) => (
            <li key={i} className="relative"><span className="absolute top-1.5 -left-[1.4rem] size-3 rounded-full bg-moss" />
              <b>{statusLabel(e.status)}</b> <span className="text-sm text-muted">{new Date(e.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
              {e.note && <p className="text-sm">{e.note}</p>}</li>
          ))}
          {!d.events.length && <li className="text-sm text-muted">No updates yet.</li>}
        </ol>
        <p className="mt-6 text-xs text-muted">Refreshes every 30 seconds.</p>
      </div>
    </div>
  );
}

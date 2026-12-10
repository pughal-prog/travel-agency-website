"use client";
import { useEffect, useRef, useState } from "react";
import { TRIP_STATUSES, statusLabel } from "@/lib/tripStatus";

export default function DriverControls({ tripId, initial }: { tripId: number; initial: string }) {
  const [status, setStatus] = useState(initial);
  const [sharing, setSharing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const pos = useRef<{ lat: number; lng: number } | null>(null);
  const watch = useRef<number | null>(null);
  const post = (body: object) => fetch("/api/track", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tripId, ...body }) });

  useEffect(() => {
    if (!sharing) return;
    if (!navigator.geolocation) { setMsg("This phone can't share location"); setSharing(false); return; }
    watch.current = navigator.geolocation.watchPosition((p) => { pos.current = { lat: p.coords.latitude, lng: p.coords.longitude }; },
      () => setMsg("Location permission is off. Turn it on in the browser settings."), { enableHighAccuracy: true, maximumAge: 20000 });
    const send = () => pos.current && post(pos.current).then(() => setMsg(`Location sent ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`)).catch(() => setMsg("No signal, will retry"));
    const i = setInterval(send, 30000); setTimeout(send, 3000);
    let lock: { release: () => void } | undefined;
    (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<{ release: () => void }> } }).wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => { clearInterval(i); if (watch.current != null) navigator.geolocation.clearWatch(watch.current); lock?.release(); };
  }, [sharing]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = async (s: string) => {
    const r = await post({ status: s, ...(pos.current ?? {}) });
    if (r.ok) { setStatus(s); setMsg(`Status: ${statusLabel(s)}`); if (s !== "completed" && !sharing) setSharing(true); if (s === "completed") setSharing(false); }
  };
  return (
    <div className="ticket grid gap-4 p-5">
      <p className="text-sm">Now: <b>{statusLabel(status)}</b></p>
      <div className="grid grid-cols-2 gap-2">
        {TRIP_STATUSES.map(([k, l]) => <button key={k} onClick={() => set(k)} className={`btn !rounded-xl !py-4 ${status === k ? "btn-dark" : "btn-ghost"}`}>{l}</button>)}
      </div>
      <button onClick={() => setSharing(!sharing)} className={`btn !py-4 ${sharing ? "bg-ok text-white" : "btn-primary"}`}>{sharing ? "Sharing live location · tap to stop" : "Start sharing live location"}</button>
      <p className="text-xs text-muted">Keep this page open on the dashboard phone. Parents and faculty see the bus on the tracking link. {msg}</p>
    </div>
  );
}

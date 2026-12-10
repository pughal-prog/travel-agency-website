"use client";
import { useActionState, useEffect, useState } from "react";
import { manualBooking } from "@/app/admin/actions";
import { inr } from "@/lib/format";
import type { Quote } from "@/lib/engine";

type Opt = { tag: string; vehicleIds: number[]; quote: Quote };
export default function ManualBooking({ packages }: { packages: { id: number; title: string }[] }) {
  const [state, run, pending] = useActionState(manualBooking, undefined);
  const [pkg, setPkg] = useState(String(packages[0]?.id ?? ""));
  const [date, setDate] = useState("");
  const [group, setGroup] = useState("");
  const [opts, setOpts] = useState<Opt[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState(0);
  useEffect(() => {
    if (!pkg || !date || !Number(group)) return setOpts(null);
    fetch(`/api/quote?pkg=${pkg}&date=${date}&group=${group}`).then((r) => r.json()).then((j) => { setOpts(j.options ?? []); setErr(j.error); setPick(0); });
  }, [pkg, date, group]);
  const o = opts?.[pick];
  return (
    <form action={run} className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-3">
        <label className="field">Package<select name="pkg" value={pkg} onChange={(e) => setPkg(e.target.value)} className="input">{packages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        <label className="field">Travel date<input name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" /></label>
        <label className="field">Group size<input name="group" type="number" min={1} required value={group} onChange={(e) => setGroup(e.target.value)} className="input" /></label>
      </div>
      {opts && !opts.length && <p className="text-sm font-semibold text-full">{err}</p>}
      {opts && opts.length > 0 && (
        <div className="grid gap-2 md:grid-cols-3">
          {opts.map((x, i) => (
            <label key={i} className={`cursor-pointer rounded-lg border-2 p-3 text-sm ${i === pick ? "border-ink" : "border-line"}`}>
              <input type="radio" className="sr-only" checked={i === pick} onChange={() => setPick(i)} />
              <b>{x.tag}</b>: {x.quote.lines.map((l) => `${l.name} (${l.seats})`).join(" + ")}<br />{inr(x.quote.total)} · advance {inr(x.quote.advance)}
            </label>
          ))}
        </div>
      )}
      {o && <input type="hidden" name="v" value={o.vehicleIds.join(",")} />}
      <div className="grid gap-3 md:grid-cols-3">
        <label className="field">Customer name<input name="name" required className="input" /></label>
        <label className="field">Mobile<input name="phone" required className="input" inputMode="tel" /></label>
        <label className="field">Email<input name="email" type="email" className="input" /></label>
        <label className="field">College<input name="college" className="input" /></label>
        <label className="field">Pickup<input name="pickup" className="input" /></label>
        <label className="field">Coupon<input name="coupon" className="input uppercase" /></label>
        <label className="field">Amount already received (₹)<input name="paid" type="number" min={0} className="input" /></label>
        <label className="field">How<select name="method" className="input"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="upi_direct">UPI (direct)</option><option value="cheque">Cheque</option></select></label>
        <label className="field">Notes<input name="notes" className="input" /></label>
      </div>
      {state?.error && <p className="text-sm font-semibold text-full">{state.error}</p>}
      <button className="btn btn-primary justify-self-start" disabled={pending || !o}>{pending ? "Booking…" : "Create booking and block the buses"}</button>
    </form>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MonthCalendar from "./MonthCalendar";
import QuoteBreakdown from "./QuoteBreakdown";
import { inr } from "@/lib/format";
import type { Quote } from "@/lib/engine";

type Opt = { tag: string; vehicleIds: number[]; quote: Quote };

type T = Record<string, string>;
export default function BookingPanel({ pkgId, min, days, initDate, initGroup, pickups, insurance, t }: {
  pkgId: number; min: string; days: number; initDate?: string; initGroup?: string;
  pickups: { id: number; city: string; extra_days: number }[]; insurance: number; t: T;
}) {
  const [pickup, setPickup] = useState("");
  const [ins, setIns] = useState(false);
  const router = useRouter();
  const [date, setDate] = useState(initDate && initDate >= min ? initDate : "");
  const [group, setGroup] = useState(initGroup ?? "");
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState("");
  const [res, setRes] = useState<{ options: Opt[]; error: string | null } | null>(null);
  const [pick, setPick] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const g = Number(group);
    if (!date || !(g >= 1)) { setRes(null); return; }
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/quote?pkg=${pkgId}&date=${date}&group=${g}&coupon=${encodeURIComponent(applied)}&pickup=${pickup}&insurance=${ins ? 1 : 0}`)
        .then((r) => r.json()).then((j) => { setRes({ options: j.options ?? [], error: j.error }); setPick(0); })
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [date, group, applied, pkgId, pickup, ins]);

  const chosen = res?.options[pick];
  const go = () => {
    if (!chosen) return;
    const p = new URLSearchParams({ pkg: String(pkgId), date, group, v: chosen.vehicleIds.join(",") });
    if (applied) p.set("coupon", applied);
    if (pickup) p.set("pickup", pickup);
    if (ins) p.set("insurance", "1");
    router.push(`/book?${p}`);
  };

  return (
    <div className="ticket p-5 md:p-6">
      <p className="display text-2xl">{t.checkDate}</p>
      <p className="text-sm text-muted">{days > 1 ? `${t.allDaysFree.replace("{n}", String(days))} ` : ""}{t.coloursShow}</p>
      <div className="mt-4"><MonthCalendar value={date} onSelect={setDate} min={min} /></div>
      <label className="field mt-4">{t.howMany}
        <input className="input" type="number" min={1} max={1000} inputMode="numeric" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="e.g. 100" />
      </label>
      {pickups.length > 0 && (
        <label className="field mt-3">{t.pickupFrom}
          <select className="input" value={pickup} onChange={(e) => setPickup(e.target.value)}>
            <option value="">{t.pickupDefault}</option>
            {pickups.map((p) => <option key={p.id} value={p.id}>{p.city}{p.extra_days ? ` (+${p.extra_days} ${t.travelDays})` : ""}</option>)}
          </select>
        </label>
      )}
      {insurance > 0 && (
        <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4 accent-[var(--color-moss)]" checked={ins} onChange={(e) => setIns(e.target.checked)} />
          <span>{t.addInsurance} <b>{inr(insurance)}</b> {t.perPerson}</span></label>
      )}
      {!date && <p className="mt-3 text-sm text-muted">{t.pickDate}</p>}

      {loading && <p className="mt-4 text-sm text-muted">{t.checking}</p>}
      {res && !loading && (res.options.length === 0 ? (
        <div className="mt-4 rounded-xl bg-full/10 p-3 text-sm text-full">{res.error}
          <div className="mt-2 flex flex-wrap gap-3"><a href={`/waitlist?pkg=${pkgId}&date=${date}&group=${group}`} className="font-bold underline">{t.joinWaitlist}</a><a href={`/contact?kind=quote&group=${group}&date=${date}`} className="font-bold underline">{t.customQuote}</a></div></div>
      ) : (
        <fieldset className="mt-5 grid gap-2">
          <legend className="mb-2 text-sm font-bold">{t.busesForGroup}</legend>
          {res.options.map((o, i) => (
            <label key={i} className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 p-3 ${i === pick ? "border-ink bg-paper-2/60" : "border-line"}`}>
              <input type="radio" name="opt" className="sr-only" checked={i === pick} onChange={() => setPick(i)} />
              <span>
                <span className="text-[0.65rem] font-extrabold tracking-wider text-laterite uppercase">{o.tag}</span>
                <span className="block font-bold">{o.quote.lines.map((l) => l.seats).join(" + ")} seats</span>
                <span className="text-xs text-muted">{o.quote.emptySeats === 0 ? "Every seat used" : `${o.quote.emptySeats} spare seats`}</span>
              </span>
              <b className="tabular-nums">{inr(o.quote.total)}</b>
            </label>
          ))}
        </fieldset>
      ))}

      {chosen && (
        <>
          <div className="ticket-cut -mx-5 my-5 md:-mx-6" />
          <QuoteBreakdown q={chosen.quote} />
          <div className="mt-4 flex gap-2">
            <input className="input !py-2 uppercase" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" />
            <button type="button" className="btn btn-ghost !py-2" onClick={() => setApplied(coupon.trim())}>Apply</button>
          </div>
          <button type="button" onClick={go} className="btn btn-primary mt-4 w-full" data-cursor="Book">{t.bookPay.replace("{amt}", inr(chosen.quote.advance))}</button>
          <p className="mt-2 text-center text-xs text-muted">{t.heldWhilePay}</p>
        </>
      )}
    </div>
  );
}

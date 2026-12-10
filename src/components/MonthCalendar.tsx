"use client";
import { useEffect, useState } from "react";

type Day = { date: string; status: "available" | "limited" | "full"; freeSeats: number; freeVehicles: number };
const short = { available: "Free", limited: "Few", full: "Full" };
const tone = { available: "bg-ok/10 text-ok", limited: "bg-warn/15 text-warn", full: "bg-full/10 text-full line-through" };

export default function MonthCalendar({ value, onSelect, min, big }: { value?: string; onSelect?: (d: string) => void; min?: string; big?: boolean }) {
  const [month, setMonth] = useState((value || min || new Date().toISOString()).slice(0, 7));
  const [days, setDays] = useState<Day[] | null>(null);
  useEffect(() => {
    setDays(null);
    fetch(`/api/availability?month=${month}`).then((r) => r.json()).then(setDays);
  }, [month]);
  const shift = (n: number) => {
    const [y, m] = month.split("-").map(Number);
    setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  };
  const lead = (new Date(month + "-01T00:00:00Z").getUTCDay() + 6) % 7;
  const label = new Date(month + "-01T00:00:00Z").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} className="grid size-9 place-items-center rounded-full hover:bg-paper-2" aria-label="Previous month">‹</button>
        <p className={`display ${big ? "text-3xl" : "text-lg"}`}>{label}</p>
        <button type="button" onClick={() => shift(1)} className="grid size-9 place-items-center rounded-full hover:bg-paper-2" aria-label="Next month">›</button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[0.7rem] font-bold text-muted">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className={`mt-1 grid grid-cols-7 gap-1 ${days ? "" : "animate-pulse opacity-50"}`}>
        {Array.from({ length: lead }, (_, i) => <span key={"x" + i} />)}
        {(days ?? []).map((d) => {
          const past = Boolean(min && d.date < min);
          const sel = d.date === value;
          return (
            <button key={d.date} type="button" disabled={past || !onSelect || d.status === "full"} onClick={() => onSelect?.(d.date)}
              title={`${d.freeVehicles} buses, ${d.freeSeats} seats free`}
              className={`rounded-lg py-1.5 text-center ${big ? "md:py-4" : ""} ${past ? "opacity-30" : tone[d.status]} ${sel ? "!bg-ink !text-paper ring-2 ring-laterite" : ""} ${onSelect && !past && d.status !== "full" ? "hover:ring-2 hover:ring-ink" : "cursor-default"}`}>
              <span className={`block font-bold ${big ? "md:text-xl" : "text-sm"}`}>{Number(d.date.slice(8))}</span>
              <span className="block text-[0.6rem] font-bold uppercase no-underline">{past ? "" : short[d.status]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

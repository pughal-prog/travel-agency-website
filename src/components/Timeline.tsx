"use client";
import { useEffect, useRef, useState } from "react";
import Icon, { typeLabel } from "./Icon";
import type { Day } from "@/lib/queries";

export default function Timeline({ days }: { days: Day[] }) {
  const [day, setDay] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const items = days[day]?.items ?? [];
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.id))), { rootMargin: "-45% 0px -50% 0px" });
    list.current?.querySelectorAll("li[data-id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [day]);
  const mapItem = items.find((i) => i.id === active && i.lat != null) ?? items.find((i) => i.lat != null);
  return (
    <div>
      {days.length > 1 && (
        <div role="tablist" className="flex gap-2 overflow-x-auto">
          {days.map((d, i) => (
            <button key={d.id} role="tab" aria-selected={i === day} onClick={() => setDay(i)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${i === day ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}>
              Day {d.day_number}{d.title && <span className="font-medium opacity-70">: {d.title}</span>}
            </button>
          ))}
        </div>
      )}
      <div className={`mt-8 grid gap-8 ${mapItem ? "lg:grid-cols-[1fr_280px]" : ""}`}>
        <ol ref={list} className="relative">
          <span aria-hidden className="absolute top-2 bottom-2 left-[4.6rem] w-px bg-line" />
          {items.map((it) => (
            <li key={it.id} data-id={it.id} className={`reveal relative grid grid-cols-[4rem_1.2rem_1fr] gap-x-3 pb-8 ${it.is_optional ? "opacity-70" : ""}`}>
              <time className="pt-0.5 text-right text-sm font-bold tabular-nums">{it.start_time}{it.end_time && <span className="block font-medium text-muted">{it.end_time}</span>}</time>
              <span className={`relative z-10 mt-1 grid size-[1.2rem] place-items-center rounded-full border-2 transition-colors ${active === it.id ? "border-laterite bg-laterite" : "border-ink bg-paper"}`} />
              <div className={`rounded-xl border p-4 transition-colors ${active === it.id ? "border-ink bg-[#fffdf8]" : "border-transparent"} ${it.is_optional ? "border-dashed !border-line" : ""}`}>
                <p className="flex items-center gap-2 text-xs font-bold text-muted"><Icon name={it.type} size={15} />{typeLabel[it.type]}{it.is_optional && <span className="rounded-full bg-paper-2 px-2 py-0.5 text-ink">Optional</span>}</p>
                <p className="mt-1 text-lg font-bold">{it.title}</p>
                {it.notes && <p className="mt-1 text-sm text-muted">{it.notes}</p>}
                {it.image && <img src={it.image} alt={it.title} loading="lazy" className="mt-3 aspect-[16/9] w-full rounded-lg object-cover" />}
              </div>
            </li>
          ))}
        </ol>
        {mapItem && (
          <div className="hidden lg:block">
            <iframe key={mapItem.id} title={`Map: ${mapItem.title}`} className="sticky top-24 h-80 w-full rounded-2xl border border-line"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${mapItem.lng! - 0.03},${mapItem.lat! - 0.02},${mapItem.lng! + 0.03},${mapItem.lat! + 0.02}&marker=${mapItem.lat},${mapItem.lng}`} />
          </div>
        )}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import PackageCard from "@/components/PackageCard";
import Status from "@/components/Status";
import { calendar } from "@/lib/engine";
import { fmtDate, isISODate } from "@/lib/dates";
import { destinations, listPackages, themes } from "@/lib/queries";

export const metadata: Metadata = { title: "Tour and IV packages", description: "Day trips, hill tours and industrial visits for colleges, with live bus availability." };

type SP = Promise<Record<string, string | undefined>>;
export default async function Packages({ searchParams }: { searchParams: SP }) {
  const q = await searchParams;
  const group = Number(q.group) || undefined;
  const [dests, allThemes, list, day] = await Promise.all([
    destinations(), themes(),
    listPackages({ dest: q.dest, days: q.days, group, budget: Number(q.budget) || undefined, theme: q.theme }),
    isISODate(q.date) ? calendar(q.date, q.date).then((d) => d[0]) : null,
  ]);
  const carry = new URLSearchParams(Object.entries({ date: q.date, group: q.group }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl md:text-7xl">Packages</h1>
      <form className="mt-8 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-paper-2/50 p-4 md:grid-cols-[repeat(5,1fr)_auto]">
        <label className="field">Destination<select name="dest" defaultValue={q.dest ?? ""} className="input"><option value="">All</option>{dests.map((d) => <option key={d.id} value={d.slug}>{d.name}</option>)}</select></label>
        <label className="field">Days<select name="days" defaultValue={q.days ?? ""} className="input"><option value="">Any</option><option value="1">Day trip</option><option value="2-3">2 to 3 days</option><option value="4+">4 days or more</option></select></label>
        <label className="field">Group size<input name="group" type="number" min={1} defaultValue={q.group} placeholder="People" className="input" /></label>
        <label className="field">Bus budget<select name="budget" defaultValue={q.budget ?? ""} className="input"><option value="">Any</option><option value="10000">Up to ₹10,000</option><option value="20000">Up to ₹20,000</option><option value="40000">Up to ₹40,000</option></select></label>
        <label className="field">Theme<select name="theme" defaultValue={q.theme ?? ""} className="input"><option value="">All</option>{allThemes.map((t) => <option key={t}>{t}</option>)}</select></label>
        {q.date && <input type="hidden" name="date" value={q.date} />}
        <button className="btn btn-dark col-span-2 self-end md:col-span-1">Filter</button>
      </form>
      {day && (
        <p className="mt-5 flex flex-wrap items-center gap-2 text-sm">
          On <b>{fmtDate(day.date)}</b> our fleet is <Status s={day.status} /> with {day.freeSeats} of {day.totalSeats} seats free.
          {group && day.freeSeats < group && <Link href="/contact?kind=quote" className="font-semibold text-laterite underline">That's fewer than your group, ask for a custom quote</Link>}
        </p>
      )}
      {list.length === 0 ? (
        <p className="mt-16 text-lg text-muted">Nothing matches these filters. <Link href="/packages" className="underline">Clear filters</Link> or <Link href="/contact?kind=quote" className="underline">ask for a custom trip</Link>.</p>
      ) : (
        <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => <div key={p.id}><PackageCard p={{ ...p, slug: carry ? `${p.slug}?${carry}` : p.slug }} /></div>)}
        </div>
      )}
    </div>
  );
}

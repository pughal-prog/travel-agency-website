import Link from "next/link";
import PackageCard from "@/components/PackageCard";
import Status from "@/components/Status";
import { calendar } from "@/lib/engine";
import { addDays, fmtDate, todayIST } from "@/lib/dates";
import { activeOffers, destinations, fleetSizes, listPackages, approvedReviews } from "@/lib/queries";
import { getT } from "@/lib/i18n";

export const revalidate = 60;

export default async function Home() {
  const start = addDays(todayIST(), 1);
  const [dests, featured, days, fleet, offers, t, reviews] = await Promise.all([
    destinations(), listPackages({ featured: true }), calendar(start, addDays(start, 20)), fleetSizes(), activeOffers(), getT(), approvedReviews(),
  ]);
  return (
    <>
      <section className="mx-auto grid max-w-7xl items-end gap-12 px-5 pt-10 pb-16 md:grid-cols-[1.25fr_1fr] md:px-8 md:pt-20">
        <div>
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="display mt-5 text-[clamp(2.8rem,7.2vw,6.2rem)] leading-[0.95] font-medium">
            {t.h1a}<br />{t.h1b}<br /><em className="text-laterite">{t.h1c}</em>
          </h1>
          <p className="mt-7 max-w-lg text-lg text-muted">
            {t.heroSub}
          </p>
        </div>
        <form action="/packages" className="ticket reveal p-6 md:p-7">
          <p className="display text-2xl">{t.planTrip}</p>
          <div className="mt-5 grid gap-4">
            <label className="field">{t.whereTo}
              <select name="dest" className="input"><option value="">{t.anywhere}</option>
                {dests.map((d) => <option key={d.id} value={d.slug}>{d.name}, {d.state}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="field">{t.travelDate}<input type="date" name="date" min={start} className="input" /></label>
              <label className="field">{t.people}<input type="number" name="group" min={1} max={400} placeholder="e.g. 60" className="input" /></label>
            </div>
          </div>
          <div className="ticket-cut -mx-6 mt-6 md:-mx-7" />
          <button className="btn btn-primary mt-5 w-full" data-cursor="Go">{t.seeTrips}</button>
        </form>
      </section>

      <section className="border-y border-line bg-paper-2/60">
        <div className="mx-auto max-w-7xl px-5 py-8 md:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-bold">{t.fleetWeeks}</p>
            <Link href="/calendar" className="text-sm font-semibold underline underline-offset-4">{t.fullCalendar}</Link>
          </div>
          <ol className="mt-4 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
            {days.map((d) => (
              <li key={d.date} className="min-w-[5.6rem] rounded-xl border border-line bg-paper px-3 py-2.5">
                <p className="text-xs text-muted">{fmtDate(d.date, { weekday: "short" })}</p>
                <p className="display text-2xl leading-tight">{fmtDate(d.date, { day: "numeric", month: "short" })}</p>
                <div className="mt-1"><Status s={d.status} /></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="display max-w-xl text-4xl md:text-5xl">{t.popular}</h2>
          <Link href="/packages" className="btn btn-ghost">{t.allPackages}</Link>
        </div>
        <div className="mt-12 grid gap-x-8 gap-y-14 md:grid-cols-3">
          {featured.slice(0, 6).map((p, i) => <PackageCard key={p.id} p={p} i={i} />)}
        </div>
      </section>

      <section className="bg-moss text-paper">
        <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
          <h2 className="display max-w-2xl text-4xl md:text-5xl">No phone calls to find out if a bus is free</h2>
          <ol className="mt-14 grid gap-10 md:grid-cols-3">
            {[
              ["Pick the trip and date", "Each date shows whether our buses are free, filling up, or fully booked. The colours come from the live fleet calendar."],
              ["Enter your headcount", "We suggest the right bus, or a pair of buses for big groups, and show the full price with every offer applied."],
              ["Pay 30% to lock it", "Pay by UPI, card or net banking. The buses are held for you while you pay and confirmed the moment payment lands."],
            ].map(([t, d], i) => (
              <li key={t} className="reveal border-t border-paper/25 pt-6">
                <span className="display text-6xl text-laterite">{i + 1}</span>
                <h3 className="mt-4 text-xl font-bold">{t}</h3>
                <p className="mt-2 text-paper/70">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
        <p className="eyebrow">Our own fleet</p>
        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
          {fleet.map((f) => {
            const offer = offers.find((o) => o.seats === f.seats);
            return (
              <Link key={f.seats} href="/fleet" className="reveal bg-paper p-6 transition-colors hover:bg-paper-2">
                <p className="display text-6xl md:text-7xl">{f.seats}</p>
                <p className="mt-1 font-semibold">seater × {f.count}</p>
                <p className="mt-4 min-h-10 text-sm text-muted">{offer && Number(offer.discount_pct) > 0 ? offer.label : offer?.perks ?? offer?.label ?? f.features.slice(0, 2).join(", ")}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pb-20 md:px-8">
          <h2 className="display text-4xl md:text-5xl">{t.reviews}</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {reviews.slice(0, 3).map((r) => (
              <figure key={r.id} className="reveal rounded-2xl border border-line p-6">
                <p className="text-laterite" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></p>
                <blockquote className="display mt-3 text-xl leading-snug">{r.body}</blockquote>
                <figcaption className="mt-4 text-sm text-muted">{r.author} · {r.title} · verified trip</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="reveal grid gap-8 rounded-3xl bg-laterite p-8 text-white md:grid-cols-[1.5fr_1fr] md:items-center md:p-14">
          <div>
            <h2 className="display text-4xl md:text-5xl">Planning something we don't list?</h2>
            <p className="mt-4 max-w-xl text-white/85">Several batches, a custom route, or a group bigger than one day's fleet. Tell us what you need and we'll send a quote, usually the same day.</p>
          </div>
          <Link href="/contact?kind=quote" className="btn bg-paper text-ink hover:bg-white md:justify-self-end">Ask for a custom quote</Link>
        </div>
      </section>
    </>
  );
}

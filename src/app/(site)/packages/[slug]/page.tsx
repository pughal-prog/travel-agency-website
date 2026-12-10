import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BookingPanel from "@/components/BookingPanel";
import Photo from "@/components/Photo";
import Timeline from "@/components/Timeline";
import { addDays, todayIST } from "@/lib/dates";
import { inr } from "@/lib/format";
import { activeOffers, approvedReviews, itinerary, packageBySlug, pickupsFor } from "@/lib/queries";
import { getT } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await packageBySlug((await params).slug);
  if (!p) return {};
  return { title: p.seo_title || p.title, description: p.seo_description || p.summary || undefined, alternates: { canonical: `/packages/${p.slug}` }, openGraph: { images: p.image ? [p.image] : [] } };
}

export default async function PackagePage({ params, searchParams }: P) {
  const p = await packageBySlug((await params).slug);
  if (!p) notFound();
  const [days, offers, q, t, reviews, pickups, settings] = await Promise.all([itinerary(p.id), activeOffers(), searchParams, getT(), approvedReviews(p.id), pickupsFor(p.id), getSettings()]);
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const site = process.env.SITE_URL ?? "";
  const ld = {
    "@context": "https://schema.org", "@type": "TouristTrip", name: p.title, description: p.summary,
    touristType: p.themes, url: `${site}/packages/${p.slug}`,
    itinerary: { "@type": "ItemList", itemListElement: days.flatMap((d) => d.items).map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.title })) },
    aggregateRating: reviews.length ? { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: reviews.length } : undefined,
    offers: p.prices.length ? { "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: p.prices[0].rate, highPrice: p.prices[p.prices.length - 1].rate } : undefined,
  };
  return (
    <article>
      <a href="#book" className="btn btn-primary no-print fixed right-20 bottom-4 left-4 z-40 lg:hidden">Check dates and price</a>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <header className="mx-auto max-w-7xl px-5 pt-8 md:px-8">
        <p className="eyebrow">{p.destination}, {p.state} · {p.duration_days === 1 ? "Day trip" : `${p.duration_days} days`}</p>
        <h1 className="display mt-3 max-w-4xl text-[clamp(2.4rem,6vw,5rem)] leading-[1]">{p.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{p.summary}</p>
        <Photo src={p.image} label={p.destination} className="mt-8 aspect-[21/9] w-full rounded-3xl" />
      </header>

      <div className="mx-auto mt-12 grid max-w-7xl gap-12 px-5 md:px-8 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <section>
            <h2 className="display text-4xl">{t.hourByHour}</h2>
            <p className="mt-1 text-sm text-muted">Timings are approximate and confirmed with your coordinator before the trip.</p>
            <div className="mt-6"><Timeline days={days} /></div>
          </section>

          <section className="mt-12 grid gap-8 md:grid-cols-2">
            <div className="reveal">
              <h3 className="text-lg font-bold">{t.included}</h3>
              <ul className="mt-3 grid gap-2">{p.inclusions.map((x) => <li key={x} className="flex gap-2"><span className="text-ok">✓</span>{x}</li>)}</ul>
            </div>
            <div className="reveal">
              <h3 className="text-lg font-bold">{t.notIncluded}</h3>
              <ul className="mt-3 grid gap-2 text-muted">{p.exclusions.map((x) => <li key={x} className="flex gap-2"><span>–</span>{x}</li>)}</ul>
            </div>
          </section>

          <section className="mt-14">
            <h2 className="display text-4xl">{t.priceBySize}</h2>
            <p className="mt-1 text-sm text-muted">Each bus is priced on its own. Big groups get two or more buses added together, each with its own offer.</p>
            <div className="mt-6 overflow-hidden rounded-2xl border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-paper-2"><tr><th className="p-3">Bus</th><th className="p-3">Price</th><th className="p-3">Offer</th></tr></thead>
                <tbody>
                  {p.prices.map((r) => {
                    const o = offers.find((x) => x.seats === r.seats);
                    return <tr key={r.seats} className="border-t border-line"><td className="p-3 font-bold">{r.seats}-seater</td><td className="p-3 tabular-nums">{inr(r.rate)}</td><td className="p-3 text-muted">{o ? [Number(o.discount_pct) > 0 && o.label, o.perks].filter(Boolean).join(" · ") || o.label : "None"}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            {p.per_head_items.some((i) => i.enabled) && (
              <p className="mt-3 text-sm">Per person: {p.per_head_items.filter((i) => i.enabled).map((i) => `${i.name} ${inr(i.amount)}`).join(", ")}. GST is added at checkout.</p>
            )}
          </section>

          {pickups.length > 0 && (
            <p className="mt-6 rounded-xl bg-paper-2 p-4 text-sm">Joining from another city? We pick up from {pickups.map((x) => `${x.city} (${inr(x.surcharge)} per bus${x.extra_days ? `, +${x.extra_days} day${x.extra_days > 1 ? "s" : ""}` : ""})`).join(", ")}. Choose it in the booking panel.</p>
          )}

          {reviews.length > 0 && (
            <section className="mt-14">
              <h2 className="display text-4xl">{t.reviews} <span className="text-2xl text-muted">{avg.toFixed(1)} ★ · {reviews.length}</span></h2>
              <div className="mt-6 grid gap-4">
                {reviews.map((r) => (
                  <figure key={r.id} className="reveal rounded-2xl border border-line p-5">
                    <p className="text-laterite">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></p>
                    <blockquote className="mt-2">{r.body}</blockquote>
                    <figcaption className="mt-2 text-sm text-muted">{r.author} · verified trip · {new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start" id="book">
          <BookingPanel pkgId={p.id} min={addDays(todayIST(), 1)} days={p.duration_days} initDate={q.date} initGroup={q.group} pickups={pickups} insurance={settings.insurancePerHead} t={t} />
        </aside>
      </div>
    </article>
  );
}

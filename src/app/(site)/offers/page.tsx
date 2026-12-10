import type { Metadata } from "next";
import Link from "next/link";
import { activeOffers } from "@/lib/queries";

export const metadata: Metadata = { title: "Offers", description: "Weekday, early-bird and bulk group offers by bus size." };
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function Offers() {
  const offers = await activeOffers();
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl md:text-7xl">Offers</h1>
      <p className="mt-4 max-w-2xl text-muted">Offers belong to the bus size and are applied automatically when you get a quote. A coupon code never stacks with them: you get whichever saves you more.</p>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {offers.map((o) => (
          <div key={o.id} className="reveal flex gap-6 rounded-3xl border border-line p-7">
            <p className="display text-6xl leading-none text-laterite">{Number(o.discount_pct) > 0 ? `${Number(o.discount_pct)}%` : "₹"}</p>
            <div>
              <p className="eyebrow">{o.seats}-seater</p>
              <h2 className="mt-1 text-2xl font-bold">{o.label}</h2>
              <p className="mt-2 text-sm text-muted">
                {o.kind === "weekday" && `Travel on ${o.days_of_week.map((d) => days[d]).join(", ")}.`}
                {o.kind === "early_bird" && `Book at least ${o.min_days_before} days before travel.`}
                {o.kind === "bulk" && `For groups of ${o.min_group} or more.`}
                {o.kind === "flat" && "One simple package price."}
                {o.perks && ` ${o.perks}.`}
              </p>
            </div>
          </div>
        ))}
      </div>
      <Link href="/packages" className="btn btn-primary mt-10">Find a trip</Link>
    </div>
  );
}

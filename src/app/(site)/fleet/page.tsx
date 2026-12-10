import type { Metadata } from "next";
import Link from "next/link";
import Photo from "@/components/Photo";
import { activeOffers, fleetSizes } from "@/lib/queries";

export const metadata: Metadata = { title: "Our fleet", description: "20, 35, 50 and 70 seat buses, our own, with our own drivers." };
export const revalidate = 300;

export default async function Fleet() {
  const [fleet, offers] = await Promise.all([fleetSizes(), activeOffers()]);
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl md:text-7xl">Our fleet</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">Every bus here is ours, driven by our own drivers. When you book a date, you get one of these, not a vehicle hired on the day.</p>
      <div className="mt-14 grid gap-16">
        {fleet.map((f, i) => {
          const o = offers.filter((x) => x.seats === f.seats);
          return (
            <section key={f.seats} className={`reveal grid items-center gap-8 md:grid-cols-2 ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}>
              <Photo src={f.image} label={`${f.seats} seater`} className="aspect-[4/3] w-full rounded-3xl" />
              <div>
                <p className="display text-8xl leading-none">{f.seats}<span className="text-3xl"> seats</span></p>
                <p className="mt-2 font-semibold">{f.count} {f.count === 1 ? "bus" : "buses"} · {f.ac ? "Air-conditioned" : "Non-AC"}</p>
                <ul className="mt-5 flex flex-wrap gap-2">{f.features.map((x) => <li key={x} className="rounded-full border border-line px-3 py-1 text-sm">{x}</li>)}</ul>
                {o.map((x) => <p key={x.id} className="mt-5 rounded-xl bg-laterite/10 p-4 font-semibold text-laterite-2">{x.label}{x.perks && <span className="block text-sm font-medium">{x.perks}</span>}</p>)}
                <Link href={`/packages?group=${f.seats}`} className="btn btn-ghost mt-6">Trips for {f.seats} people</Link>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";
import DriverControls from "@/components/DriverControls";
import Icon from "@/components/Icon";
import { requireUser } from "@/lib/auth";
import { addDays, fmtDate } from "@/lib/dates";
import { itinerary } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { sql } from "@/lib/db";
import { tripById } from "@/lib/trips";
import type { Quote } from "@/lib/engine";

export const metadata = { title: "Trip sheet", robots: { index: false } };

export default async function TripSheet({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const u = await requireUser(`/driver/${id}`);
  const t = await tripById(id);
  if (!t || !(t.driver_id === u.id || u.role === "owner" || u.role === "staff")) notFound();
  const [days, s, [b], [{ n }]] = await Promise.all([
    itinerary(t.package_id), getSettings(),
    sql<{ quote: Quote; notes: string | null; pickup_city: string | null }[]>`select quote, notes, pickup_city from bookings where id = ${t.booking_id}`,
    sql<{ n: number }[]>`select count(*)::int n from students where trip_id = ${t.id}`,
  ]);
  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <p className="eyebrow">Trip sheet · {t.ref}</p>
      <h1 className="display mt-1 text-3xl">{t.title}</h1>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-paper-2 p-3"><dt className="text-muted">Date</dt><dd className="font-bold">{fmtDate(t.start_date)}{t.end_date !== t.start_date && ` – ${fmtDate(t.end_date)}`}</dd></div>
        <div className="rounded-xl bg-paper-2 p-3"><dt className="text-muted">Headcount</dt><dd className="font-bold">{t.group_size}{n > 0 && ` (${n} on list)`}</dd></div>
        <div className="col-span-2 rounded-xl bg-paper-2 p-3"><dt className="text-muted">Pickup</dt><dd className="font-bold">{t.pickup_point ?? "Ask coordinator"}{b.pickup_city && ` · from ${b.pickup_city}`}</dd></div>
        <div className="rounded-xl bg-paper-2 p-3"><dt className="text-muted">Coordinator</dt><dd className="font-bold">{t.contact_name}<br /><a href={`tel:+91${t.contact_phone}`} className="text-laterite underline">{t.contact_phone}</a></dd></div>
        <div className="rounded-xl bg-paper-2 p-3"><dt className="text-muted">Office</dt><dd className="font-bold"><a href={`tel:${s.agency.phone.replace(/\s/g, "")}`} className="text-laterite underline">{s.agency.phone}</a></dd></div>
        <div className="col-span-2 rounded-xl bg-paper-2 p-3"><dt className="text-muted">Buses on this trip</dt><dd className="font-bold">{b.quote.lines.map((l) => l.name).join(", ")}</dd></div>
        {b.notes && <div className="col-span-2 rounded-xl border border-warn p-3"><dt className="text-muted">Notes</dt><dd>{b.notes}</dd></div>}
      </dl>
      <div className="mt-6"><DriverControls tripId={t.id} initial={t.status} /></div>
      <h2 className="mt-8 text-lg font-bold">Route and timings</h2>
      {days.map((d) => (
        <section key={d.id} className="mt-4">
          <p className="font-bold">Day {d.day_number} · {fmtDate(addDays(t.start_date, d.day_number - 1), { weekday: "short", day: "numeric", month: "short" })}</p>
          <ol className="mt-2 grid gap-2">{d.items.map((it) => (
            <li key={it.id} className="flex gap-3 rounded-lg border border-line p-3 text-sm"><b className="w-12 tabular-nums">{it.start_time}</b><Icon name={it.type} size={16} /><span>{it.title}{it.location_name && it.location_name !== it.title && <span className="block text-muted">{it.location_name}</span>}</span>
              {it.lat != null && <a className="ml-auto text-laterite underline" target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${it.lat},${it.lng}`}>Navigate</a>}</li>
          ))}</ol>
        </section>
      ))}
    </div>
  );
}

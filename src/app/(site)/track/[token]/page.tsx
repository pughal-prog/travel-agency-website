import { notFound } from "next/navigation";
import TrackView from "@/components/TrackView";
import { tripByTracking } from "@/lib/trips";
import { fmtDate } from "@/lib/dates";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Live trip tracking", robots: { index: false } };

export default async function Track({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t, s] = await Promise.all([tripByTracking(token), getSettings()]);
  if (!t) notFound();
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
      <p className="eyebrow">Live tracking · {t.college_name ?? t.ref}</p>
      <h1 className="display mt-2 text-4xl md:text-5xl">{t.title}</h1>
      <p className="mt-1 mb-8">{fmtDate(t.start_date)}{t.end_date !== t.start_date && ` to ${fmtDate(t.end_date)}`} · Questions on the day: <a className="underline" href={`tel:${s.agency.phone.replace(/\s/g, "")}`}>{s.agency.phone}</a></p>
      <TrackView token={token} />
    </div>
  );
}

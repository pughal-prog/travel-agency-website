import { notFound } from "next/navigation";
import Icon, { typeLabel } from "@/components/Icon";
import PrintButton from "@/components/PrintButton";
import { currentUser, requireUser } from "@/lib/auth";
import { bookingByRef } from "@/lib/bookings";
import { addDays, fmtDate } from "@/lib/dates";
import { itinerary } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Itinerary", robots: { index: false } };

export default async function Itinerary({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const u = (await currentUser()) ?? (await requireUser(`/account/bookings/${ref}/itinerary`));
  const b = await bookingByRef(ref, u.role === "owner" || u.role === "staff" ? undefined : u.id);
  if (!b) notFound();
  const [days, s] = await Promise.all([itinerary(b.package_id), getSettings()]);
  return (
    <div className="mx-auto max-w-3xl bg-white px-8 py-10 print:p-0">
      <div className="no-print mb-6 flex justify-end"><PrintButton /></div>
      <p className="eyebrow">{s.agency.name} · {b.ref}</p>
      <h1 className="display text-4xl">{b.title}</h1>
      <p className="mt-1">{b.group_size} people · {b.quote.lines.map((l) => `${l.seats}-seater (${l.name})`).join(", ")}{b.pickup_point && ` · Pickup: ${b.pickup_point}`}</p>
      {days.map((d) => (
        <section key={d.id} className="mt-8 break-inside-avoid">
          <h2 className="border-b-2 border-ink pb-1 text-lg font-bold">Day {d.day_number}, {fmtDate(addDays(b.start_date, d.day_number - 1), { weekday: "long", day: "numeric", month: "long" })}{d.title && `: ${d.title}`}</h2>
          <table className="mt-2 w-full text-sm"><tbody>
            {d.items.map((it) => (
              <tr key={it.id} className="border-b border-line align-top">
                <td className="w-28 py-2 font-bold tabular-nums">{it.start_time}{it.end_time && `–${it.end_time}`}</td>
                <td className="py-2"><span className="inline-flex items-center gap-1 text-xs text-muted"><Icon name={it.type} size={12} />{typeLabel[it.type]}{it.is_optional && " · Optional"}</span><br /><b>{it.title}</b>{it.notes && <span className="block text-muted">{it.notes}</span>}</td>
              </tr>
            ))}
          </tbody></table>
        </section>
      ))}
      <p className="mt-10 text-xs text-muted">Timings are approximate. Trip coordinator: {s.agency.phone}</p>
    </div>
  );
}

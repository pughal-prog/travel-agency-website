import Photo from "@/components/Photo";
import SForm from "@/components/SForm";
import { requestStay } from "./actions";
import { sql } from "@/lib/db";
import { addDays, dateRange, fmtDate, isISODate, todayIST } from "@/lib/dates";
import { inr } from "@/lib/format";

export const metadata = { title: "Hotels and houseboats", description: "Partner houseboats, hotels and homestays with live availability, to pair with your trip." };

export default async function Stays({ searchParams }: { searchParams: Promise<{ date?: string; nights?: string; dest?: string }> }) {
  const q = await searchParams;
  const date = isISODate(q.date) && q.date > todayIST() ? q.date : addDays(todayIST(), 14);
  const nights = Math.min(14, Math.max(1, Number(q.nights) || 1));
  const [ps, dests] = await Promise.all([
    sql<{ id: number; name: string; kind: string; location: string | null; capacity: number; price: number; price_unit: string; description: string | null; image: string | null; destination: string | null; dslug: string | null; taken: number }[]>`
      select p.*, d.name destination, d.slug dslug,
        (select count(*)::int from partner_days x where x.partner_id = p.id and x.date = any(${dateRange(date, nights)}::date[])) taken
      from partners p left join destinations d on d.id = p.destination_id where p.active ${q.dest ? sql`and d.slug = ${q.dest}` : sql``} order by d.name, p.kind, p.price`,
    sql<{ slug: string; name: string }[]>`select distinct d.slug, d.name from destinations d join partners p on p.destination_id = d.id where p.active order by d.name`,
  ]);
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl md:text-7xl">Hotels and houseboats</h1>
      <p className="mt-4 max-w-2xl text-muted">Partner stays we've checked ourselves, with their own live availability. Send a request and we confirm with the partner, usually the same day.</p>
      <form className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-paper-2/50 p-4">
        <label className="field">Check-in<input type="date" name="date" defaultValue={date} min={addDays(todayIST(), 1)} className="input" /></label>
        <label className="field">Nights<input type="number" name="nights" min={1} max={14} defaultValue={nights} className="input !w-24" /></label>
        <label className="field">Where<select name="dest" defaultValue={q.dest ?? ""} className="input"><option value="">Everywhere</option>{dests.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
        <button className="btn btn-dark">Check availability</button>
      </form>
      <div className="mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
        {ps.map((p) => (
          <article key={p.id} className="reveal">
            <Photo src={p.image} label={p.name} className="aspect-[4/3] w-full rounded-2xl" />
            <div className="mt-4 flex items-start justify-between gap-3">
              <div><p className="eyebrow capitalize">{p.kind} · {p.destination ?? p.location}</p><h2 className="display mt-1 text-2xl">{p.name}</h2></div>
              <p className="text-right text-sm"><b className="text-lg">{inr(p.price)}</b><br /><span className="text-muted">{p.price_unit}</span></p>
            </div>
            <p className="mt-1 text-sm text-muted">{p.description} Sleeps {p.capacity}.</p>
            {p.taken ? <p className="mt-3"><span className="chip s-full">Not free {fmtDate(date)}{nights > 1 && ` for ${nights} nights`}</span></p> : (
              <details className="mt-3 rounded-xl border border-line p-4">
                <summary className="cursor-pointer font-semibold"><span className="chip s-available mr-2">Free</span>Request {fmtDate(date)}{nights > 1 && `, ${nights} nights`}</summary>
                <div className="mt-3"><SForm action={requestStay} submit="Send request" btn="btn-primary" success={<p className="font-semibold text-ok">Request sent. We'll call you to confirm.</p>}>
                  <input type="hidden" name="partner_id" value={p.id} /><input type="hidden" name="date" value={date} /><input type="hidden" name="nights" value={nights} />
                  <div className="grid grid-cols-2 gap-2"><input name="name" placeholder="Your name" required className="input" /><input name="phone" placeholder="Mobile" required inputMode="tel" className="input" /></div>
                  <input name="guests" type="number" min={1} placeholder="Guests" required className="input" /><input name="note" placeholder="Anything else (optional)" className="input" />
                </SForm></div>
              </details>
            )}
          </article>
        ))}
        {!ps.length && <p className="text-muted">No partner stays listed yet.</p>}
      </div>
    </div>
  );
}

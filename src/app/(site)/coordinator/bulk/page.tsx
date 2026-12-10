import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { quoteOptions } from "@/lib/engine";
import { fmtDate, isISODate } from "@/lib/dates";
import { inr } from "@/lib/format";

export const metadata = { title: "Quote several batches" };
const ROWS = 5;

export default async function Bulk({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const [pkgs, u] = await Promise.all([sql<{ id: number; title: string }[]>`select id, title from packages where status = 'published' order by title`, currentUser()]);
  const rows = Array.from({ length: ROWS }, (_, i) => ({ pkg: Number(q[`p${i}`]), date: q[`d${i}`], group: Number(q[`g${i}`]) }));
  const results = await Promise.all(rows.map((r) => (r.pkg && isISODate(r.date) && r.group > 0 ? quoteOptions(r.pkg, r.date, r.group, { userId: u?.id }) : null)));
  const grand = results.reduce((a, r) => a + (r && "options" in r && r.options?.[0] ? r.options[0].quote.total : 0), 0);
  const repeat = results.some((r) => r && "options" in r && r.options?.[0]?.quote.repeat?.applied);
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl">Quote several batches</h1>
      <p className="mt-3 max-w-2xl text-muted">For colleges sending more than one batch: enter each batch and see the live price and free buses for all of them together.{u ? "" : " Sign in first if your college has booked with us before, to see your repeat-college discount."}</p>
      <form className="mt-8 grid gap-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[2fr_1fr_1fr] gap-2">
            <select name={`p${i}`} defaultValue={r.pkg || ""} className="input" aria-label={`Batch ${i + 1} package`}><option value="">Batch {i + 1}: choose a package</option>{pkgs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
            <input type="date" name={`d${i}`} defaultValue={r.date} className="input" aria-label="Date" />
            <input type="number" min={1} name={`g${i}`} defaultValue={r.group || ""} placeholder="People" className="input" aria-label="People" />
          </div>
        ))}
        <button className="btn btn-dark justify-self-start">Get quotes</button>
      </form>
      {results.some(Boolean) && (
        <div className="mt-10 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper-2"><tr>{["Batch", "Package", "Date", "People", "Buses", "Total", "Advance", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {results.map((r, i) => {
                if (!r) return null;
                const row = rows[i], o = "options" in r ? r.options?.[0] : undefined;
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="p-3 font-bold">{i + 1}</td><td className="p-3">{pkgs.find((p) => p.id === row.pkg)?.title}</td><td className="p-3">{fmtDate(row.date!)}</td><td className="p-3">{row.group}</td>
                    {o ? <>
                      <td className="p-3">{o.quote.lines.map((l) => l.seats).join(" + ")}</td><td className="p-3 font-bold">{inr(o.quote.total)}</td><td className="p-3">{inr(o.quote.advance)}</td>
                      <td className="p-3"><Link className="font-semibold text-laterite underline" href={`/book?pkg=${row.pkg}&date=${row.date}&group=${row.group}&v=${o.vehicles.map((v) => v.id).join(",")}`}>Book</Link></td>
                    </> : <td colSpan={4} className="p-3 text-full">{r.error}</td>}
                  </tr>
                );
              })}
              <tr className="border-t-2 border-ink"><td colSpan={5} className="p-3 font-bold">All batches</td><td className="p-3 font-bold">{inr(grand)}</td><td colSpan={2} /></tr>
            </tbody>
          </table>
        </div>
      )}
      {repeat && <p className="mt-3 text-sm font-semibold text-ok">Your repeat-college discount is included where it beats the other offers.</p>}
    </div>
  );
}

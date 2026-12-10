import Link from "next/link";
import BookForm from "@/components/BookForm";
import QuoteBreakdown from "@/components/QuoteBreakdown";
import { requireUser } from "@/lib/auth";
import { quoteFor } from "@/lib/engine";
import { fmtDate, isISODate } from "@/lib/dates";
import { sql } from "@/lib/db";

export const metadata = { title: "Book", robots: { index: false } };

export default async function Book({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
  const user = await requireUser(`/book?${qs}`);
  const pkg = Number(q.pkg), group = Number(q.group), ids = (q.v ?? "").split(",").map(Number).filter(Boolean);
  const r = isISODate(q.date) && pkg && group > 0 && ids.length ? await quoteFor(pkg, q.date, group, ids, { coupon: q.coupon, pickupId: Number(q.pickup) || null, insurance: q.insurance === "1", userId: user.id }) : null;
  const [slug] = r ? await sql<{ slug: string }[]>`select slug from packages where id = ${pkg}` : [];
  if (!r?.quote) return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="display text-4xl">Those buses were just taken</h1>
      <p className="mt-3 text-muted">Someone booked one of them a moment ago. Go back and pick another option for your date.</p>
      <Link href={slug ? `/packages/${slug.slug}?date=${q.date}&group=${q.group}#book` : "/packages"} className="btn btn-primary mt-6">Choose again</Link>
    </div>
  );
  const quote = r.quote;
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.3fr_1fr] md:px-8">
      <div>
        <ol className="mb-8 flex gap-2 text-xs font-bold">{["Trip", "Your details", "Payment", "Done"].map((s, i) => <li key={s} className={`flex-1 border-t-4 pt-2 ${i <= 1 ? "border-laterite" : "border-line text-muted"}`}>{s}</li>)}</ol>
        <h1 className="display text-4xl md:text-5xl">Your details</h1>
        <p className="mt-2 mb-8 text-muted">Signed in as {user.phone ? `+91 ${user.phone}` : user.email}. Confirmations go here.</p>
        <BookForm hidden={{ pkg: String(pkg), date: q.date!, group: String(group), v: ids.join(","), coupon: q.coupon ?? "", pickup_id: q.pickup ?? "", insurance: q.insurance ?? "" }} advance={quote.advance} total={quote.total} name={user.name} email={user.email} needPhone={!user.phone} />
      </div>
      <aside className="ticket h-fit p-6 md:sticky md:top-20">
        <p className="eyebrow">Your trip</p>
        <p className="display mt-1 text-2xl">{r.pkg.title}</p>
        <p className="mt-1 text-sm">{fmtDate(quote.startDate)}{quote.endDate !== quote.startDate && ` to ${fmtDate(quote.endDate)}`} · {group} people</p>
        <div className="ticket-cut -mx-6 my-5" />
        <QuoteBreakdown q={quote} />
      </aside>
    </div>
  );
}

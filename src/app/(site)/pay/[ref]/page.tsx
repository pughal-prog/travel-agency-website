import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import PayButton from "@/components/PayButton";
import QuoteBreakdown from "@/components/QuoteBreakdown";
import { requireUser } from "@/lib/auth";
import { amountDue } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import type { Quote } from "@/lib/engine";

export const metadata = { title: "Payment", robots: { index: false } };

export default async function Pay({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ kind?: string }> }) {
  const [{ ref }, { kind = "advance" }] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/pay/${ref}?kind=${kind}`);
  const [b] = await sql<{ ref: string; status: string; total: number; amount_paid: number; advance_due: number; hold_expires_at: Date | null; quote: Quote; title: string; slug: string }[]>`
    select b.*, p.title, p.slug from bookings b join packages p on p.id = b.package_id where b.ref = ${ref} and b.user_id = ${user.id}`;
  if (!b) notFound();
  const s = await getSettings();
  if (b.status === "expired" || (b.status === "held" && b.hold_expires_at! < new Date())) return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="display text-4xl">This hold has expired</h1>
      <p className="mt-3 text-muted">No money was taken. The buses were released after {s.holdMinutes} minutes. You can start again in a few seconds.</p>
      <Link href={`/packages/${b.slug}?date=${b.quote.startDate}&group=${b.quote.group}#book`} className="btn btn-primary mt-6">Start again</Link>
    </div>
  );
  const amount = await amountDue(b, kind);
  if (amount <= 0) redirect(`/account/bookings/${ref}`);
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[1fr_1fr] md:px-8">
      <div>
        <ol className="mb-8 flex gap-2 text-xs font-bold">{["Trip", "Your details", "Payment", "Done"].map((x, i) => <li key={x} className={`flex-1 border-t-4 pt-2 ${i <= 2 ? "border-laterite" : "border-line text-muted"}`}>{x}</li>)}</ol>
        <h1 className="display text-4xl md:text-5xl">{b.status === "held" ? "Pay to confirm" : "Pay the balance"}</h1>
        <p className="mt-2 mb-8 text-muted">Booking {b.ref} · {b.title} · {fmtDate(b.quote.startDate)}</p>
        <PayButton refNo={b.ref} kind={kind} amount={amount} expiresAt={b.status === "held" ? b.hold_expires_at!.toISOString() : null} agency={s.agency.name} />
      </div>
      <aside className="ticket h-fit p-6"><QuoteBreakdown q={b.quote} /></aside>
    </div>
  );
}

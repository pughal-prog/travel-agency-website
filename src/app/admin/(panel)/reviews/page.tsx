import { moderateReview } from "../../actions";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function Reviews() {
  const rs = await sql<{ id: number; rating: number; body: string | null; author: string | null; status: string; title: string; ref: string; created_at: Date }[]>`
    select r.*, p.title, b.ref from reviews r join packages p on p.id = r.package_id join bookings b on b.id = r.booking_id order by (r.status = 'pending') desc, r.created_at desc limit 200`;
  return (
    <>
      <h1 className="display text-4xl">Reviews</h1>
      <p className="mt-1 text-sm text-muted">Only customers whose trip is marked completed can review, so every review is from a real trip. Approve to show it on the site.</p>
      <div className="mt-6 grid gap-3">{rs.map((r) => (
        <article key={r.id} className="rounded-xl border border-line bg-white p-5 text-sm">
          <div className="flex flex-wrap items-center gap-3"><span className="text-laterite">{"★".repeat(r.rating)}</span><b>{r.author}</b><span className="text-muted">{r.title} · {r.ref}</span>
            <span className={`chip ml-auto ${r.status === "approved" ? "s-available" : r.status === "pending" ? "s-limited" : "s-full"}`}>{r.status}</span></div>
          {r.body && <p className="mt-2">{r.body}</p>}
          <form action={moderateReview} className="mt-3 flex gap-2"><input type="hidden" name="id" value={r.id} />
            {r.status !== "approved" && <button name="status" value="approved" className="btn btn-dark !py-1 text-xs">Approve</button>}
            {r.status !== "hidden" && <button name="status" value="hidden" className="btn btn-ghost !py-1 text-xs">Hide</button>}</form>
        </article>))}
        {!rs.length && <p className="text-muted">No reviews yet. Customers can review once a trip is marked completed.</p>}</div>
    </>
  );
}

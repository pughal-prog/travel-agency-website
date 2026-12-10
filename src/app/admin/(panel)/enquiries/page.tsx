import { setEnquiryStatus } from "../../actions";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";

export const dynamic = "force-dynamic";
export default async function Enquiries({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const st = (await searchParams).status ?? "new";
  const rows = await sql<{ id: number; kind: string; name: string; phone: string; email: string | null; college: string | null; group_size: number | null; travel_date: string | null; message: string | null; status: string; created_at: Date }[]>`
    select * from enquiries where ${st === "all" ? sql`true` : sql`status = ${st}`} order by created_at desc limit 200`;
  return (
    <>
      <h1 className="display text-4xl">Enquiries</h1>
      <div className="mt-4 flex gap-2 text-sm">{["new", "contacted", "closed", "all"].map((s) => <a key={s} href={`?status=${s}`} className={`rounded-full border px-3 py-1 capitalize ${s === st ? "border-ink bg-ink text-paper" : "border-line"}`}>{s}</a>)}</div>
      <div className="mt-5 grid gap-3">
        {rows.map((e) => (
          <article key={e.id} className="rounded-xl border border-line bg-white p-5 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`chip ${e.kind === "quote" ? "s-limited" : "s-available"}`}>{e.kind === "quote" ? "Quote request" : "Message"}</span>
              <b>{e.name}</b><a href={`tel:${e.phone}`} className="underline">{e.phone}</a>
              <a href={`https://wa.me/${e.phone.replace(/\D/g, "").replace(/^(?=\d{10}$)/, "91")}`} className="underline">WhatsApp</a>
              {e.email && <a href={`mailto:${e.email}`} className="underline">{e.email}</a>}
              <span className="ml-auto text-muted">{new Date(e.created_at).toLocaleString("en-IN")}</span>
            </div>
            <p className="mt-2 text-muted">{[e.college, e.group_size && `${e.group_size} people`, e.travel_date && fmtDate(e.travel_date)].filter(Boolean).join(" · ")}</p>
            {e.message && <p className="mt-2 whitespace-pre-line">{e.message}</p>}
            <form action={setEnquiryStatus} className="mt-3 flex gap-2"><input type="hidden" name="id" value={e.id} />
              {["new", "contacted", "closed"].filter((s) => s !== e.status).map((s) => <button key={s} name="status" value={s} className="btn btn-ghost !py-1 text-xs capitalize">Mark {s}</button>)}
            </form>
          </article>
        ))}
        {!rows.length && <p className="text-muted">Nothing here.</p>}
      </div>
    </>
  );
}

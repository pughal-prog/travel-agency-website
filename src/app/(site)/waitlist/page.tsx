import SForm from "@/components/SForm";
import { joinWaitlist } from "../coordinator/actions";
import { sql } from "@/lib/db";
import { fmtDate, isISODate } from "@/lib/dates";

export const metadata = { title: "Waitlist", robots: { index: false } };

export default async function Waitlist({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const [p] = await sql<{ id: number; title: string }[]>`select id, title from packages where id = ${Number(q.pkg) || 0}`;
  if (!p || !isISODate(q.date)) return <p className="mx-auto max-w-xl px-5 py-20">Open a package and pick a date first.</p>;
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <h1 className="display text-4xl">Join the waitlist</h1>
      <p className="mt-3 text-muted">{p.title} on {fmtDate(q.date)} for {q.group} people is full right now. If a bus frees up (a cancellation or a reschedule) we'll text you straight away.</p>
      <div className="ticket mt-8 p-6">
        <SForm action={joinWaitlist} submit="Notify me" btn="btn-primary" success={<p className="display text-2xl">You're on the list. We'll text you if buses free up.</p>}>
          <input type="hidden" name="pkg" value={p.id} /><input type="hidden" name="date" value={q.date} />
          <label className="field">People<input name="group" type="number" min={1} defaultValue={q.group} required className="input" /></label>
          <label className="field">Your name<input name="name" required className="input" /></label>
          <label className="field">Mobile<input name="phone" required inputMode="tel" className="input" /></label>
        </SForm>
      </div>
    </div>
  );
}

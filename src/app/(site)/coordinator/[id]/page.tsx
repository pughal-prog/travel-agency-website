import Link from "next/link";
import { notFound } from "next/navigation";
import CopyLink from "@/components/CopyLink";
import SForm from "@/components/SForm";
import { importStudents, remind, resplit, studentAction, uploadPermission, uploadConsent } from "../actions";
import { requireUser } from "@/lib/auth";
import { addDays, fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { studentsOf, tripForCoordinator } from "@/lib/trips";

export const metadata = { title: "Trip", robots: { index: false } };

export default async function CoordTrip({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const u = await requireUser(`/coordinator/${id}`);
  const t = await tripForCoordinator(id, u.id);
  if (!t) notFound();
  const [students, s] = await Promise.all([studentsOf(t.id), getSettings()]);
  const site = process.env.SITE_URL ?? "";
  const paid = students.filter((x) => x.paid), pending = students.filter((x) => !x.paid && !x.is_free);
  const owed = pending.reduce((a, x) => a + x.amount_due, 0), balance = t.total - t.amount_paid;
  const due = addDays(t.start_date, -s.balanceDueDays);
  const H = ({ name, value }: { name: string; value: string | number }) => <input type="hidden" name={name} value={value} />;
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
      <Link href="/coordinator" className="text-sm underline">← Your trips</Link>
      <h1 className="display mt-2 text-4xl md:text-5xl">{t.title}</h1>
      <p className="mt-1">{t.ref} · {fmtDate(t.start_date)} · {t.group_size} people · balance due by <b>{fmtDate(due)}</b></p>

      <div className="mt-8 grid gap-3 sm:grid-cols-4">
        {[["Paid so far", inr(t.amount_paid)], ["Balance", inr(balance)], ["Students paid", `${paid.length} / ${students.length}`], ["Pending shares", inr(owed)]].map(([l, v]) => (
          <div key={l} className="rounded-2xl border border-line p-4"><p className="text-xs text-muted">{l}</p><p className="display text-3xl">{v}</p></div>
        ))}
      </div>

      <section className="ticket mt-8 p-6">
        <h2 className="text-lg font-bold">Student payment link</h2>
        <p className="mt-1 text-sm text-muted">Post this in your class group. Each student signs in with their phone and pays their own share. Students not on your list can add themselves.</p>
        <div className="mt-3"><CopyLink url={`${site}/t/${t.share_token}`} wa={`Pay your share for ${t.title} (${fmtDate(t.start_date)}):`} /></div>
        <div className="mt-4 flex flex-wrap gap-3">
          <SForm action={remind} submit="Remind everyone pending" className="!flex"><H name="trip_id" value={t.id} /></SForm>
          {balance > 0 && <Link href={`/pay/${t.ref}?kind=balance`} className="btn btn-ghost !py-2 text-sm">Pay the remaining {inr(balance)} myself</Link>}
          <Link href={`/track/${t.tracking_token}`} className="btn btn-ghost !py-2 text-sm" target="_blank">Live tracking link (for parents)</Link>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="display text-3xl">Students</h2>
          <form action={resplit}><H name="trip_id" value={t.id} /><button className="text-sm font-semibold underline">Split the balance equally again</button></form>
        </div>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper-2"><tr>{["Name", "Phone", "Emergency contact", "Consent", "Share", "Status", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {students.map((x) => (
                <tr key={x.id} className="border-t border-line align-top">
                  <td className="p-3 font-semibold">{x.name}{x.parent_name && <span className="block text-xs font-normal text-muted">Parent: {x.parent_name}</span>}</td>
                  <td className="p-3">{x.phone}</td><td className="p-3">{x.emergency_contact}</td>
                  <td className="p-3">{x.consent_file_id ? <a href={`/api/files/${x.consent_file_id}`} target="_blank" className="text-ok underline">View</a> :
                    <SForm action={uploadConsent} submit="Upload" btn="btn-ghost"><H name="student_id" value={x.id} /><input type="file" name="file" accept=".pdf,image/*" className="w-40 text-xs" /></SForm>}</td>
                  <td className="p-3">
                    {x.paid || x.is_free ? inr(x.amount_due) : (
                      <form key={`${x.id}:${x.amount_due}`} action={studentAction} className="flex gap-1"><H name="trip_id" value={t.id} /><H name="student_id" value={x.id} /><H name="op" value="amount" />
                        <input name="amount" type="number" min={0} defaultValue={x.amount_due} className="input !w-24 !px-2 !py-1" aria-label="Share" /><button className="text-xs underline">Set</button></form>
                    )}
                  </td>
                  <td className="p-3">{x.paid ? <span className="chip s-available">Paid</span> : x.is_free ? <span className="chip bg-paper-2">Free seat</span> : <span className="chip s-limited">Pending</span>}</td>
                  <td className="p-3 whitespace-nowrap">{!x.paid && (
                    <form action={studentAction} className="flex gap-2"><H name="trip_id" value={t.id} /><H name="student_id" value={x.id} />
                      <button name="op" value="free" className="text-xs underline">{x.is_free ? "Make paying" : "Free seat"}</button>
                      <button name="op" value="remove" className="text-xs text-full underline">Remove</button></form>
                  )}</td>
                </tr>
              ))}
              {!students.length && <tr><td colSpan={7} className="p-6 text-center text-muted">No students yet. Paste your list below or share the link.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-line p-6">
          <h2 className="text-lg font-bold">Add students in bulk</h2>
          <p className="mt-1 text-sm text-muted">Copy rows from Excel or a CSV: <b>name, phone, emergency contact, parent name</b>. One student per line. Existing phone numbers are updated, not duplicated.</p>
          <div className="mt-3"><SForm action={importStudents} submit="Add students" reset><H name="trip_id" value={t.id} />
            <textarea name="list" rows={6} className="input font-mono text-sm" placeholder={"Anu Mathew, 9876543210, 9847000000, Mathew K\nRahul S, 9876501234, 9846000000"} /></SForm></div>
        </section>
        <section className="rounded-2xl border border-line p-6">
          <h2 className="text-lg font-bold">College permission letter</h2>
          {t.permission_file_id ? <p className="mt-2 text-sm">Uploaded. <a href={`/api/files/${t.permission_file_id}`} target="_blank" className="underline">View</a></p> : <p className="mt-1 text-sm text-muted">Signed letter from the principal or HOD (PDF or photo, under 3 MB).</p>}
          <div className="mt-3"><SForm action={uploadPermission} submit={t.permission_file_id ? "Replace letter" : "Upload letter"}><H name="trip_id" value={t.id} /><input type="file" name="file" accept=".pdf,image/*" required className="text-sm" /></SForm></div>
          <p className="mt-4 text-xs text-muted">Student phone numbers, consent forms and emergency contacts are personal data, and some students may be under 18. Only you and our staff can see them.</p>
        </section>
      </div>
    </div>
  );
}

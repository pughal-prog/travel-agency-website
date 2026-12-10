import Link from "next/link";
import { notFound } from "next/navigation";
import PayButton from "@/components/PayButton";
import SForm from "@/components/SForm";
import { joinTrip, uploadConsent } from "../../coordinator/actions";
import { currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { tripByShare, type Student } from "@/lib/trips";

export const metadata = { title: "Pay your share", robots: { index: false } };

export default async function StudentShare({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await tripByShare(token);
  if (!t || !["confirmed", "completed"].includes(t.booking_status)) notFound();
  const [u, s] = await Promise.all([currentUser(), getSettings()]);
  const [me] = u ? await sql<Student[]>`select * from students where trip_id = ${t.id} and (user_id = ${u.id} or (${u.phone}::text is not null and phone = ${u.phone}))` : [];
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="eyebrow">{t.college_name ?? "Group trip"} · {t.ref}</p>
      <h1 className="display mt-2 text-4xl">{t.title}</h1>
      <p className="mt-1">{fmtDate(t.start_date)}{t.end_date !== t.start_date && ` to ${fmtDate(t.end_date)}`}{t.pickup_point && ` · Pickup: ${t.pickup_point}`}</p>
      <p className="mt-1 text-sm text-muted">Organised by {t.contact_name}. Your advance is already paid by the college; this page is for your own share.</p>

      <div className="ticket mt-8 p-6">
        {!u ? (
          <>
            <p className="font-semibold">Sign in with your mobile number to see and pay your share.</p>
            <Link href={`/login?next=/t/${token}`} className="btn btn-primary mt-4 w-full">Sign in with OTP</Link>
          </>
        ) : !me ? (
          <>
            <p className="font-semibold">You're not on the class list yet. Add yourself:</p>
            <SForm action={joinTrip} submit="Join this trip" className="mt-4" btn="btn-primary">
              <input type="hidden" name="token" value={token} />
              <label className="field">Your full name<input name="name" required className="input" defaultValue={u.name ?? ""} /></label>
              {!u.phone && <label className="field">Your mobile number<input name="phone" className="input" inputMode="tel" required /></label>}
              <label className="field">Emergency contact number<input name="emergency" className="input" inputMode="tel" /></label>
              <label className="field">Parent or guardian name<input name="parent" className="input" /></label>
            </SForm>
          </>
        ) : me.paid ? (
          <p className="text-lg font-semibold text-ok">You've paid your share of {inr(me.amount_due)}. See you on {fmtDate(t.start_date)}!</p>
        ) : me.is_free || me.amount_due === 0 ? (
          <p className="text-lg font-semibold">Nothing to pay: your seat is covered.</p>
        ) : (
          <>
            <p className="text-sm text-muted">Hi {me.name}, your share is</p>
            <p className="display text-5xl">{inr(me.amount_due)}</p>
            <div className="mt-5"><PayButton refNo={t.ref} kind="student" studentId={me.id} amount={me.amount_due} agency={s.agency.name} doneUrl={`/t/${token}?paid=1`} /></div>
          </>
        )}
      </div>

      {me && (
        <div className="mt-6 rounded-2xl border border-line p-6">
          <h2 className="font-bold">Parent consent form</h2>
          {me.consent_file_id ? <p className="mt-2 text-sm text-ok">Uploaded. Thank you.</p> : (
            <>
              <p className="mt-1 text-sm text-muted">Upload a photo or PDF of the signed consent form (under 3 MB). Your college may require it to travel.</p>
              <div className="mt-3"><SForm action={uploadConsent} submit="Upload"><input type="hidden" name="student_id" value={me.id} /><input type="file" name="file" accept=".pdf,image/*" required className="text-sm" /></SForm></div>
            </>
          )}
        </div>
      )}
      <p className="mt-6 text-center text-sm"><Link href={`/track/${t.tracking_token}`} className="underline">Trip day: live bus location</Link></p>
    </div>
  );
}

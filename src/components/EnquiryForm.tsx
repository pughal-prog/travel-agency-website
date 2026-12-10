"use client";
import { useActionState } from "react";
import { submitEnquiry } from "@/app/(site)/actions";

export default function EnquiryForm({ kind, group, date }: { kind: "contact" | "quote"; group?: string; date?: string }) {
  const [state, action, pending] = useActionState(submitEnquiry, undefined);
  if (state?.ok) return <div className="ticket p-8"><p className="display text-3xl">Thanks, we have it.</p><p className="mt-2 text-muted">We'll call or WhatsApp you, usually within a few hours on working days.</p></div>;
  return (
    <form action={action} className="ticket grid gap-4 p-6 md:p-8">
      <input type="hidden" name="kind" value={kind} />
      <input name="website" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="field">Your name<input name="name" required className="input" autoComplete="name" /></label>
        <label className="field">Phone<input name="phone" required className="input" inputMode="tel" autoComplete="tel" /></label>
        <label className="field">Email (optional)<input name="email" type="email" className="input" autoComplete="email" /></label>
        <label className="field">College or organisation<input name="college" className="input" /></label>
        {kind === "quote" && <>
          <label className="field">Group size<input name="group_size" type="number" min={1} defaultValue={group} className="input" /></label>
          <label className="field">Travel date<input name="travel_date" type="date" defaultValue={date} className="input" /></label>
        </>}
      </div>
      <label className="field">{kind === "quote" ? "Where do you want to go, and anything else we should know" : "Message"}<textarea name="message" rows={4} className="input" /></label>
      {state?.error && <p className="text-sm font-semibold text-full">{state.error}</p>}
      <button className="btn btn-primary justify-self-start" disabled={pending}>{pending ? "Sending…" : kind === "quote" ? "Request quote" : "Send message"}</button>
    </form>
  );
}

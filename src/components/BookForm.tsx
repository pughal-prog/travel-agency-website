"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { createBooking } from "@/app/(site)/actions";
import { inr } from "@/lib/format";

export default function BookForm({ hidden, advance, total, name, email, needPhone }: { hidden: Record<string, string>; advance: number; total: number; name?: string | null; email?: string | null; needPhone?: boolean }) {
  const [state, action, pending] = useActionState(createBooking, undefined);
  const [pay, setPay] = useState("advance");
  return (
    <form action={action} className="grid gap-5">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="field">Name of the person in charge<input name="name" required defaultValue={name ?? ""} className="input" autoComplete="name" /></label>
        {needPhone && <label className="field">Mobile number (for the driver and trip updates)<input name="phone" required inputMode="tel" autoComplete="tel-national" className="input" placeholder="98765 43210" /></label>}
        <label className="field">Email for the invoice<input name="email" type="email" defaultValue={email ?? ""} className="input" autoComplete="email" /></label>
        <label className="field">College or organisation<input name="college" className="input" /></label>
        <label className="field">College GSTIN (optional)<input name="gstin" className="input uppercase" maxLength={15} /></label>
      </div>
      <label className="field">Pickup point<input name="pickup" className="input" placeholder="e.g. Main gate, ABC Engineering College, Kottayam" /></label>
      <label className="field">Anything we should know<textarea name="notes" rows={3} className="input" /></label>
      <fieldset className="grid gap-2 md:grid-cols-2">
        <legend className="mb-2 text-sm font-bold">How much do you want to pay now?</legend>
        {[["advance", `Advance ${inr(advance)}`, "Locks the date. Pay the rest later from your account."], ["full", `Full ${inr(total)}`, "Nothing left to pay."]].map(([v, t, d]) => (
          <label key={v} className={`cursor-pointer rounded-xl border-2 p-4 ${pay === v ? "border-ink bg-paper-2/60" : "border-line"}`}>
            <input type="radio" name="pay" value={v} checked={pay === v} onChange={() => setPay(v)} className="sr-only" />
            <b>{t}</b><span className="block text-sm text-muted">{d}</span>
          </label>
        ))}
      </fieldset>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="terms" required className="mt-1 size-4 accent-[var(--color-moss)]" />
        <span>I have read the <Link href="/terms" target="_blank" className="underline">cancellation and refund rules</Link>.</span></label>
      {state?.error && <p className="rounded-xl bg-full/10 p-3 text-sm font-semibold text-full">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Holding your buses…" : "Hold buses and go to payment"}</button>
    </form>
  );
}

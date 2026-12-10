"use client";
import { useState } from "react";
import Link from "next/link";
import { inr } from "@/lib/format";
import type { Quote } from "@/lib/engine";

type S = { slug: string; title: string; destination: string; days: number; quote: Quote; vehicles: string; reasons: string[]; fits: boolean };
type R = { brief: { group?: number; budget?: number; days?: number; themes: string[]; destination?: string }; date: string; suggestions: S[] };
const examples = [
  "100 second-year mechanical students, industrial visit plus some sightseeing, 2 days in February, budget around 2 lakh",
  "Day trip for 35 staff, something relaxing with backwaters and a beach",
  "60 students want hills and tea estates for 3 days in January",
];

export default function Planner() {
  const [text, setText] = useState("");
  const [res, setRes] = useState<R | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async (t = text) => {
    if (t.trim().length < 8) return setErr("Tell us a little more about the group");
    setBusy(true); setErr(null);
    const r = await fetch("/api/planner", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error); setRes(j);
  };
  const b = res?.brief;
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="ticket p-6">
        <label className="field text-base">Describe your group, what they'd enjoy, and your budget
          <textarea className="input text-lg" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={examples[0]} /></label>
        <div className="mt-3 flex flex-wrap gap-2">{examples.slice(1).map((x) => <button key={x} type="button" onClick={() => { setText(x); go(x); }} className="rounded-full border border-line px-3 py-1 text-left text-xs hover:border-ink">{x}</button>)}</div>
        <button className="btn btn-primary mt-5" disabled={busy}>{busy ? "Matching against live prices…" : "Suggest trips"}</button>
        {err && <p className="mt-2 text-sm font-semibold text-full">{err}</p>}
      </form>
      {res && (
        <div className="mt-10">
          <p className="text-sm text-muted">We read this as: <b className="text-ink">{b?.group} people</b>{b?.days ? `, ${b.days} day${b.days > 1 ? "s" : ""}` : ""}{b?.themes.length ? `, ${b.themes.join(", ").toLowerCase()}` : ""}{b?.destination ? `, ${b.destination}` : ""}{b?.budget ? `, budget ${inr(b.budget)}` : ""}, around {new Date(res.date + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}. Prices are live for that date.</p>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {res.suggestions.map((s, i) => (
              <article key={s.slug} className={`reveal in rounded-3xl border-2 p-6 ${i === 0 ? "border-ink" : "border-line"}`}>
                {i === 0 && <p className="text-xs font-extrabold tracking-wider text-laterite uppercase">Best match</p>}
                <p className="eyebrow mt-1">{s.destination} · {s.days === 1 ? "Day trip" : `${s.days} days`}</p>
                <h3 className="display mt-1 text-2xl">{s.title}</h3>
                <p className="display mt-4 text-4xl">{inr(s.quote.total)}</p>
                <p className="text-sm text-muted">{s.vehicles} · {inr(Math.round(s.quote.total / s.quote.group))} per person</p>
                <ul className="mt-4 grid gap-1 text-sm">{s.reasons.map((r) => <li key={r} className={r.startsWith("Over") ? "text-full" : ""}>{r.startsWith("Over") ? "✕" : "✓"} {r}</li>)}</ul>
                <Link href={`/packages/${s.slug}?date=${res.date}&group=${s.quote.group}#book`} className="btn btn-dark mt-5 w-full">Check dates and book</Link>
              </article>
            ))}
            {!res.suggestions.length && <p className="text-muted">Nothing on our list fits that on the date. <Link href="/contact?kind=quote" className="underline">Ask for a custom trip</Link>.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

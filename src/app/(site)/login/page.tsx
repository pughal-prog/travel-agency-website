"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function Login() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/account";
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const who = mode === "email" ? { email: id } : { phone: id };
    const r = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sent ? { ...who, code } : who) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg(j.error);
    if (!sent) { setSent(true); setMsg(j.devCode ? `Development mode: your code is ${j.devCode}` : mode === "email" ? `We emailed a code to ${id}. Check spam if it isn't there in a minute.` : null); return; }
    router.replace(next.startsWith("/") ? next : "/account");
    router.refresh();
  };
  const reset = (m: "email" | "phone") => { setMode(m); setSent(false); setCode(""); setId(""); setMsg(null); };
  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <h1 className="display text-5xl">Sign in</h1>
      <p className="mt-3 text-muted">New here? This also creates your account. We send you a 6-digit code. No password.</p>
      <div role="tablist" className="mt-8 grid grid-cols-2 rounded-full border border-line p-1 text-sm font-bold">
        {(["email", "phone"] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => reset(m)} className={`rounded-full py-2 ${mode === m ? "bg-ink text-paper" : ""}`}>{m === "email" ? "Email" : "Mobile number"}</button>)}
      </div>
      <form onSubmit={submit} className="ticket mt-4 grid gap-4 p-6">
        {mode === "email" ? (
          <label className="field">Email<input className="input" type="email" autoComplete="email" value={id} onChange={(e) => setId(e.target.value)} disabled={sent} required placeholder="you@college.edu" /></label>
        ) : (
          <label className="field">Mobile number
            <div className="flex items-center gap-2"><span className="font-bold">+91</span>
              <input className="input" inputMode="numeric" autoComplete="tel-national" value={id} onChange={(e) => setId(e.target.value)} disabled={sent} required placeholder="98765 43210" /></div>
          </label>
        )}
        {sent && <label className="field">Code<input className="input tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required autoFocus /></label>}
        {msg && <p className="text-sm font-semibold text-laterite-2">{msg}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Please wait…" : sent ? "Verify and continue" : "Send code"}</button>
        {sent && <button type="button" className="text-sm underline" onClick={() => reset(mode)}>Use a different {mode === "email" ? "email" : "number"}</button>}
      </form>
    </div>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }

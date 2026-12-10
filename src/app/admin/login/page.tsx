"use client";
import { useActionState } from "react";
import { adminLogin, type R } from "../actions";

export default function AdminLogin() {
  const [state, run, pending] = useActionState<R, FormData>(adminLogin, undefined);
  const step = (state?.step as string) ?? "password";
  return (
    <div className="grid min-h-dvh place-items-center bg-moss px-5">
      <form action={run} className="w-full max-w-sm rounded-2xl bg-paper p-7">
        <p className="display text-3xl">Admin</p>
        <input type="hidden" name="step" value={step === "password" ? "password" : "code"} />
        {step === "password" ? (
          <div className="mt-6 grid gap-3">
            <label className="field">Email<input name="email" type="email" required className="input" autoComplete="username" /></label>
            <label className="field">Password<input name="password" type="password" required className="input" autoComplete="current-password" /></label>
          </div>
        ) : (
          <div className="mt-6 grid gap-3">
            {step === "setup" && state?.qr ? (
              <>
                <p className="text-sm">Two-step check: scan this with Google Authenticator or Microsoft Authenticator, then enter the 6-digit code.</p>
                <img src={state.qr as string} alt="Authenticator QR code" className="mx-auto w-44" />
                <p className="text-center font-mono text-xs break-all">{state.secret as string}</p>
              </>
            ) : <p className="text-sm">Enter the 6-digit code from your authenticator app.</p>}
            <label className="field">Code<input name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus className="input tracking-[0.4em]" /></label>
          </div>
        )}
        {state?.error && <p className="mt-3 text-sm font-semibold text-full">{state.error as string}</p>}
        <button className="btn btn-primary mt-5 w-full" disabled={pending}>{pending ? "Checking…" : "Continue"}</button>
      </form>
    </div>
  );
}

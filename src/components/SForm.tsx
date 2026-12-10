"use client";
import { useActionState, useEffect, useRef } from "react";

type St = { ok?: boolean; error?: string; msg?: string } | undefined;
/** Small form wrapper for server actions on the public site. */
export default function SForm({ action, children, submit, className = "", reset, btn = "btn-dark", success }: {
  action: (s: St, fd: FormData) => Promise<St>; children: React.ReactNode; submit: string; className?: string; reset?: boolean; btn?: string; success?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && reset) ref.current?.reset(); }, [state, reset]);
  if (state?.ok && success) return <>{success}</>;
  return (
    <form ref={ref} action={run} className={`grid gap-3 ${className}`}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button className={`btn ${btn} !py-2 text-sm`} disabled={pending}>{pending ? "Please wait…" : submit}</button>
        {state?.msg && !pending && <span className="text-sm font-semibold text-ok">{state.msg}</span>}
        {state?.error && <span className="text-sm font-semibold text-full">{state.error}</span>}
      </div>
    </form>
  );
}

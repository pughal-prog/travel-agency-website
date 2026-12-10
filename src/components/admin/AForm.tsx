"use client";
import { useActionState, useEffect, useRef } from "react";
import type { R } from "@/app/admin/actions";

/** Form wrapper for admin server actions: shows errors and a saved tick, optionally resets. */
export default function AForm({ action, children, submit = "Save", className = "", reset, danger }: {
  action: (s: R, fd: FormData) => Promise<R>; children: React.ReactNode; submit?: string; className?: string; reset?: boolean; danger?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && reset) ref.current?.reset(); }, [state, reset]);
  return (
    <form ref={ref} action={run} className={`grid gap-3 ${className}`} onSubmit={(e) => { if (danger && !confirm(danger)) e.preventDefault(); }}>
      {children}
      <div className="flex items-center gap-3">
        <button className={`btn ${danger ? "border-2 border-full text-full hover:bg-full hover:text-white" : "btn-dark"} !py-2 text-sm`} disabled={pending}>{pending ? "Saving…" : submit}</button>
        {state?.ok && !pending && <span className="text-sm font-semibold text-ok">Saved</span>}
        {state?.error && <span className="text-sm font-semibold text-full">{state.error}</span>}
      </div>
    </form>
  );
}

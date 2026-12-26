"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { Result } from "@/lib/forms";

type Action = (prev: Result, form: FormData) => Promise<Result>;

/** A form that keeps what was typed when something needs fixing, and says what to fix. */
export function Form({ action, children, submit, tone = "", className = "form", clearOnOk = false }: {
  action: Action; children?: ReactNode; submit: string; tone?: string; className?: string; clearOnOk?: boolean;
}) {
  const [state, run, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.error) alert.current?.scrollIntoView({ block: "nearest" });
    else if (clearOnOk && state.ok !== undefined) form.current?.reset();
  }, [state, clearOnOk]);
  return (
    <form ref={form} className={className} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => run(data));
    }}>
      {children}
      {state.error && <p ref={alert} className="note bad" role="alert">{state.error}</p>}
      {state.ok && <p className="note" role="status">{state.ok}</p>}
      <div><button className={`btn ${tone}`} disabled={pending}>{pending ? "Working…" : submit}</button></div>
    </form>
  );
}

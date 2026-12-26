"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetForm({ token }: { token: string }) {
  const [state, setState] = useState<"ask" | "busy" | "done" | "bad">("ask");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    setState("busy");
    const { error } = await authClient.resetPassword({ newPassword, token });
    setState(error ? "bad" : "done");
  }
  if (state === "done") return <p className="note" role="status">Your password is changed and other devices are signed out. <Link href="/login">Sign in</Link></p>;
  return <form className="form" onSubmit={submit}>
    <label className="field"><span>New password</span><input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /><span className="hint">At least 10 characters.</span></label>
    {state === "bad" && <p className="note bad" role="alert">This link has expired or was already used. <Link href="/login">Ask for a new one</Link>.</p>}
    <button className="btn" disabled={state === "busy"}>Change password</button></form>;
}

"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

type Methods = { email: boolean; phone: boolean; google: boolean; apple: boolean };
type Answer = { error: { message?: string; status?: number; code?: string } | null };

const explain = (e: NonNullable<Answer["error"]>) => {
  if (e.status === 429) return "Too many attempts. Wait a few minutes and try again.";
  if (e.code === "EMAIL_NOT_VERIFIED") return "Confirm your email first. We have just sent you a new link.";
  if (e.code === "INVALID_EMAIL_OR_PASSWORD") return "That email and password do not match.";
  return e.message || "Something went wrong. Try again.";
};
const Google = () => <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6z" /><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" /></svg>;
const Apple = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M17.05 12.54c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.1-2.01-3.76-2.04-1.6-.16-3.13.94-3.94.94-.81 0-2.07-.92-3.4-.89-1.75.03-3.36 1.02-4.26 2.58-1.82 3.15-.47 7.82 1.3 10.38.87 1.25 1.9 2.66 3.26 2.61 1.31-.05 1.8-.85 3.38-.85s2.03.85 3.41.82c1.41-.02 2.3-1.28 3.16-2.54 1-1.45 1.4-2.86 1.43-2.93-.03-.01-2.74-1.05-2.8-4.17zM14.45 4.9c.72-.87 1.2-2.08 1.07-3.29-1.03.04-2.29.69-3.03 1.56-.66.77-1.25 2-1.09 3.18 1.15.09 2.33-.59 3.05-1.45z" /></svg>;

export function LoginPanel({ methods, startNew, as }: { methods: Methods; startNew: boolean; as?: "creator" | "brand" }) {
  const [by, setBy] = useState<"email" | "phone">(methods.email ? "email" : "phone");
  const [isNew, setNew] = useState(startNew);
  const [forgot, setForgot] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // The welcome page sends people who already have a profile to their dashboard.
  const next = as ? `/welcome?as=${as}` : "/dashboard";

  async function run(job: () => Promise<Answer>, done: () => void) {
    setBusy(true); setError(null); setInfo(null);
    try {
      const { error: e } = await job();
      if (e) setError(explain(e)); else done();
    } catch { setError("We could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }
  const enter = () => { window.location.assign(next); };
  // Each start replaces the cookie that proves this browser asked, so a second click would break the first.
  // The buttons stay off until the browser has left for Google or Apple.
  async function social(provider: "google" | "apple") {
    setBusy(true); setError(null); setInfo(null);
    try {
      const { error: e } = await authClient.signIn.social({ provider, callbackURL: next, errorCallbackURL: "/login" });
      if (!e) return;
      setError(explain(e));
    } catch { setError("We could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }
  // Coming back with the Back button can restore this page as it was left, with the buttons off.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  function email(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const address = String(d.get("email")).trim(), password = String(d.get("password") ?? "");
    if (forgot) return run(() => authClient.requestPasswordReset({ email: address, redirectTo: "/reset-password" }), () => setInfo("If that email has an account, a reset link is on its way."));
    if (isNew) return run(() => authClient.signUp.email({ email: address, password, name: "New member", callbackURL: next }), () => setInfo("Check your email and open the link to finish joining."));
    return run(() => authClient.signIn.email({ email: address, password, callbackURL: next }), enter);
  }
  function mobile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    if (phone) return run(() => authClient.phoneNumber.verify({ phoneNumber: phone, code: String(d.get("code")).trim() }), enter);
    const digits = String(d.get("phone")).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) return setError("Enter a 10-digit Indian mobile number.");
    return run(() => authClient.phoneNumber.sendOtp({ phoneNumber: `+91${digits}` }), () => setPhone(`+91${digits}`));
  }

  return (
    <div className="panel stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <h1 style={{ fontSize: "1.8rem" }}>{forgot ? "Reset your password" : isNew ? (as ? `Join as a ${as}` : "Join") : "Sign in"}</h1>
      {!forgot && (methods.google || methods.apple) && <>
        {methods.google && <button className="btn plain wide" disabled={busy} onClick={() => social("google")} style={{ gap: ".6rem" }}><Google />Continue with Google</button>}
        {methods.apple && <button className="btn plain wide" disabled={busy} onClick={() => social("apple")} style={{ gap: ".6rem" }}><Apple />Continue with Apple</button>}
        {(methods.email || methods.phone) && <p className="or">or</p>}</>}
      {!forgot && methods.email && methods.phone && <div className="tabs">
        <button type="button" aria-pressed={by === "email"} onClick={() => { setBy("email"); setError(null); }}>Email</button>
        <button type="button" aria-pressed={by === "phone"} onClick={() => { setBy("phone"); setError(null); setInfo(null); }}>Phone number</button></div>}
      {by === "email" && methods.email && <form className="form" onSubmit={email}>
        <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required /></label>
        {!forgot && <label className="field"><span>Password</span><input name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} minLength={isNew ? 10 : undefined} maxLength={128} required />{isNew && <span className="hint">At least 10 characters.</span>}</label>}
        <button className="btn wide" disabled={busy}>{busy ? "Working…" : forgot ? "Send reset link" : isNew ? "Join with email" : "Sign in"}</button></form>}
      {by === "phone" && methods.phone && !forgot && <form className="form" onSubmit={mobile} key={phone ?? "ask"}>
        {phone ? <label className="field"><span>Code sent to {phone}</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\s*[0-9]{4,8}\s*" required autoFocus /></label>
          : <label className="field"><span>Mobile number</span><input name="phone" type="tel" autoComplete="tel" placeholder="98765 43210" required /><span className="hint">Indian numbers only. We will text you a code.</span></label>}
        <button className="btn wide" disabled={busy}>{busy ? "Working…" : phone ? "Confirm code" : "Send code"}</button>
        {phone && <button type="button" className="btn link" onClick={() => setPhone(null)}>Use a different number</button>}</form>}
      {!methods.email && !methods.phone && !methods.google && !methods.apple && <p className="note">Sign-in is being set up. Please come back soon.</p>}
      {error && <p className="note bad" role="alert">{error}</p>}
      {info && <p className="note" role="status">{info}</p>}
      <p className="row small">
        {forgot ? <button className="btn link" onClick={() => { setForgot(false); setInfo(null); }}>Back to sign in</button> : <>
          <button className="btn link" onClick={() => { setNew(!isNew); setError(null); setInfo(null); }}>{isNew ? "I already have an account" : "I am new here"}</button>
          {!isNew && by === "email" && methods.email && <button className="btn link" onClick={() => { setForgot(true); setError(null); }}>I forgot my password</button>}</>}
      </p>
      <p className="small soft">You will be asked to accept our <Link href="/terms">terms</Link> before you can use your account.</p>
    </div>
  );
}

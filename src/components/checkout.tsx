"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { confirmPremium, startPremium } from "@/app/actions/creator";
import { confirmDealPayment, startDealPayment } from "@/app/actions/deals";

type Options = Record<string, unknown>;
declare global { interface Window { Razorpay?: new (o: Options) => { open(): void } } }

function loadCheckout() {
  return new Promise<void>((done, fail) => {
    if (window.Razorpay) return done();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => done();
    s.onerror = () => fail(new Error("checkout did not load"));
    document.head.append(s);
  });
}

function useCheckout(start: () => Promise<{ error?: string } & Options>, confirm: () => Promise<void>, siteName: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function pay() {
    setBusy(true); setError(null);
    try {
      const { error: problem, ...options } = await start();
      if (problem) { setError(problem); setBusy(false); return; }
      await loadCheckout();
      const finish = async () => { await confirm(); router.refresh(); setBusy(false); };
      new window.Razorpay!({ ...options, name: siteName, theme: { color: "#14442f" }, handler: finish, modal: { ondismiss: finish } }).open();
    } catch {
      setError("The payment window did not open. You have not been charged. Try again.");
      setBusy(false);
    }
  }
  return { busy, error, pay };
}

export function PayDeal({ dealId, label, siteName }: { dealId: string; label: string; siteName: string }) {
  const { busy, error, pay } = useCheckout(async () => {
    const r = await startDealPayment(dealId);
    return { error: r.error, key: r.keyId, order_id: r.orderId, amount: r.amountPaise, currency: "INR" };
  }, () => confirmDealPayment(dealId), siteName);
  return <div className="stack"><button className="btn wide" onClick={pay} disabled={busy}>{busy ? "Working…" : label}</button>{error && <p className="note bad" role="alert">{error}</p>}</div>;
}
export function BuyPremium({ label, siteName }: { label: string; siteName: string }) {
  const { busy, error, pay } = useCheckout(async () => {
    const r = await startPremium();
    return { error: r.error, key: r.keyId, subscription_id: r.subscriptionId };
  }, confirmPremium, siteName);
  return <div className="stack"><button className="btn" onClick={pay} disabled={busy}>{busy ? "Working…" : label}</button>{error && <p className="note bad" role="alert">{error}</p>}</div>;
}

/** Fetches new messages every 15 seconds while the page is on screen. */
export function KeepFresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 15_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}

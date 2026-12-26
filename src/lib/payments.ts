import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { settle } from "./deal-logic";
import { env } from "./env";

const { deal, dealEvent, launchPremium, payoutAccount, premiumSubscription, creatorProfile } = schema;

async function razorpay<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  if (!env.razorpay) throw new Error("Payments are not set up");
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      Authorization: "Basic " + Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Razorpay ${method} ${path} answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

export async function hasPayoutAccount(creatorId: string) {
  const [p] = await db.select({ id: payoutAccount.razorpayAccountId }).from(payoutAccount).where(eq(payoutAccount.creatorId, creatorId));
  return Boolean(p?.id);
}

/**
 * Opens a payment for an accepted deal. Razorpay sends the creator's share straight to the creator's own account
 * (Razorpay Route) and leaves the commission and platform fee with us, so we never hold the creator's money.
 */
export async function openDealPayment(dealId: string) {
  return db.transaction(async (tx) => {
    const [d] = await tx.select().from(deal).where(eq(deal.id, dealId)).for("update");
    if (!d || d.status !== "accepted" || d.commissionPaise === null || d.platformFeePaise === null) return null;
    const { brandPaysPaise: total, creatorGetsPaise } = settle({ ...d, premium: false }); // the fees were fixed on acceptance
    if (d.razorpayOrderId) return { orderId: d.razorpayOrderId, amountPaise: total };
    const [p] = await tx.select().from(payoutAccount).where(eq(payoutAccount.creatorId, d.creatorId));
    if (!p?.razorpayAccountId) return null;
    const order = await razorpay<{ id: string }>("POST", "/orders", {
      amount: total, currency: "INR", receipt: d.id, notes: { deal_id: d.id },
      payment: { capture: "automatic", capture_options: { automatic_expiry_period: 30, refund_speed: "normal" } },
      transfers: [{
        account: p.razorpayAccountId, amount: creatorGetsPaise, currency: "INR",
        notes: { deal_id: d.id }, linked_account_notes: ["deal_id"], on_hold: false,
      }],
    });
    await tx.update(deal).set({ razorpayOrderId: order.id }).where(eq(deal.id, d.id));
    return { orderId: order.id, amountPaise: total };
  });
}

/** Asks Razorpay whether an order is paid and records it. Safe to call any number of times. */
export async function syncOrder(orderId: string) {
  const [known] = await db.select({ id: deal.id }).from(deal).where(eq(deal.razorpayOrderId, orderId));
  if (!known) return;
  const order = await razorpay<{ status: string; amount_paid: number }>("GET", `/orders/${encodeURIComponent(orderId)}`);
  if (order.status !== "paid") return;
  const { items } = await razorpay<{ items: { id: string; status: string }[] }>("GET", `/orders/${encodeURIComponent(orderId)}/payments`);
  const payment = items.find((p) => p.status === "captured");
  await db.transaction(async (tx) => {
    const [d] = await tx.select().from(deal).where(eq(deal.id, known.id)).for("update");
    // A payment that was already on its way when the deal was cancelled still counts: the money has moved.
    if (!d || !["accepted", "cancelled"].includes(d.status)) return;
    if (order.amount_paid !== settle({ ...d, premium: false }).brandPaysPaise) {
      console.error(`Order ${orderId} was paid with an unexpected amount`);
      return;
    }
    await tx.update(deal).set({ status: "paid", razorpayPaymentId: payment?.id ?? null, updatedAt: new Date() }).where(eq(deal.id, d.id));
    await tx.insert(dealEvent).values({ dealId: d.id, actor: "system", type: "paid", amountPaise: order.amount_paid });
  });
}

type RzpSubscription = { id: string; status: string; current_end: number | null; paid_count: number };

export async function openPremium(creatorId: string) {
  const { premiumSubscription: s } = schema;
  const [open] = await db.select().from(s).where(sql`${s.creatorId} = ${creatorId} and ${s.status} = 'created' and ${s.createdAt} > now() - interval '1 day'`);
  if (open) return open.id;
  const sub = await razorpay<RzpSubscription>("POST", "/subscriptions", {
    plan_id: env.razorpay!.planId, total_count: 60, customer_notify: 1, notes: { creator_id: creatorId },
  });
  await db.insert(s).values({ id: sub.id, creatorId, status: sub.status });
  return sub.id;
}

export async function syncSubscription(id: string) {
  const { premiumSubscription: s } = schema;
  const [known] = await db.select().from(s).where(eq(s.id, id));
  if (!known) return;
  const sub = await razorpay<RzpSubscription>("GET", `/subscriptions/${encodeURIComponent(id)}`);
  const paidUntil = sub.paid_count > 0 && sub.current_end ? new Date(sub.current_end * 1000) : null;
  await db.transaction(async (tx) => {
    await tx.update(s).set({ status: sub.status, currentEnd: paidUntil }).where(eq(s.id, id));
    await tx.update(creatorProfile).set({
      premiumUntil: sql`greatest((select max(${s.currentEnd}) from ${s} where ${s.creatorId} = ${known.creatorId}),
        (select ${launchPremium.until} from ${launchPremium} where ${launchPremium.creatorId} = ${known.creatorId}))`,
    }).where(eq(creatorProfile.id, known.creatorId));
  });
}

/** Stops the next renewal. Premium stays on until the paid month ends. */
export async function cancelPremium(creatorId: string) {
  const rows = await db.select().from(premiumSubscription).where(eq(premiumSubscription.creatorId, creatorId));
  for (const r of rows.filter((x) => !x.stopping && ["authenticated", "active", "pending", "halted"].includes(x.status))) {
    await razorpay("POST", `/subscriptions/${encodeURIComponent(r.id)}/cancel`, { cancel_at_cycle_end: 1 });
    await db.update(premiumSubscription).set({ stopping: true }).where(eq(premiumSubscription.id, r.id));
  }
}

export function validSignature(rawBody: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

"use server";
import { and, eq, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { FREE } from "@/lib/config";
import { canPay } from "@/lib/deal-logic";
import { actOnDeal, applicationsThisMonth, getDealFor, startDeal } from "@/lib/deals";
import { env } from "@/lib/env";
import { amount, amountError, firstError, httpsUrl, messageForm, offerForm, read, reportForm, uuid, type Result } from "@/lib/forms";
import { today } from "@/lib/format";
import { withinLimit } from "@/lib/limit";
import { hasPayoutAccount, openDealPayment, syncOrder } from "@/lib/payments";
import { isPremium, requireBrand, requireCreator, requireMember } from "@/lib/viewer";

const { creatorProfile, campaign, brandProfile, message, report, user } = schema;

/** A brand makes an offer to a creator. */
export async function sendOffer(_: Result, form: FormData): Promise<Result> {
  const { brand } = await requireBrand();
  const creatorId = uuid.safeParse(form.get("creatorId"));
  const f = offerForm.safeParse(read(form));
  if (!creatorId.success) return { error: firstError(creatorId.error) };
  if (!f.success) return { error: firstError(f.error) };
  const { amount: rupees, ...rest } = f.data;
  const bad = amountError(rupees, rest.collabType);
  if (bad) return { error: bad };
  const [c] = await db.select({ id: creatorProfile.id }).from(creatorProfile).where(and(eq(creatorProfile.id, creatorId.data), eq(creatorProfile.published, true)));
  if (!c) return { error: "This profile is no longer available." };
  if (!(await withinLimit(`offer:${brand.id}`, 30, 86_400))) return { error: "You can send 30 offers a day. Try again tomorrow." };
  const d = await startDeal({ ...rest, creatorId: c.id, brandId: brand.id, amountPaise: rupees * 100, brandCoversCommission: form.get("cover") === "on" }, "brand");
  redirect(`/deals/${d!.id}`);
}

/** A creator applies to a campaign with a price. */
export async function applyToCampaign(_: Result, form: FormData): Promise<Result> {
  const { creator } = await requireCreator();
  const f = z.object({ campaignId: uuid, brief: offerForm.shape.brief, amount }).safeParse(read(form));
  if (!f.success) return { error: firstError(f.error) };
  const [row] = await db.select({ c: campaign }).from(campaign).innerJoin(brandProfile, eq(brandProfile.id, campaign.brandId))
    .where(and(eq(campaign.id, f.data.campaignId), eq(campaign.open, true), gte(campaign.applyBy, today()), eq(brandProfile.published, true)));
  if (!row) return { error: "This campaign is no longer taking applications." };
  const bad = amountError(f.data.amount, row.c.collabType);
  if (bad) return { error: bad };
  if (!isPremium(creator) && (await applicationsThisMonth(creator.id)) >= FREE.applicationsPerMonth)
    return { error: `You have used your ${FREE.applicationsPerMonth} free applications this month. Premium has no monthly limit.` };
  if (!(await withinLimit(`apply:${creator.id}`, 50, 86_400))) return { error: "You have sent a lot of applications today. Try again tomorrow." };
  const d = await startDeal({
    campaignId: row.c.id, creatorId: creator.id, brandId: row.c.brandId, collabType: row.c.collabType, title: row.c.title,
    brief: f.data.brief, amountPaise: f.data.amount * 100,
  }, "creator");
  if (!d) return { error: "You have already applied to this campaign." };
  redirect(`/deals/${d.id}`);
}

const stepForm = z.object({ dealId: uuid, step: z.enum(["counter", "accept", "decline", "cancel", "deliver", "complete", "cover"]) });
export async function dealStep(_: Result, form: FormData): Promise<Result> {
  const viewer = await requireMember();
  const f = stepForm.safeParse(read(form));
  if (!f.success) return { error: firstError(f.error) };
  const found = await getDealFor(viewer, f.data.dealId);
  if (!found) return { error: "Deal not found." };
  const { step } = f.data;
  const input: Parameters<typeof actOnDeal>[3] = {};
  if (step === "counter") {
    const a = amount.safeParse(form.get("amount"));
    if (!a.success) return { error: firstError(a.error) };
    const bad = amountError(a.data, found.deal.collabType);
    if (bad) return { error: bad };
    input.amountPaise = a.data * 100;
  }
  if (step === "accept") {
    if (form.get("understand") !== "on") return { error: "Tick the box to confirm what you are agreeing to." };
    input.expectedPaise = Number(form.get("expectedPaise"));
    input.expectedCommissionPaise = Number(form.get("expectedCommissionPaise"));
  }
  if (step === "deliver" && String(form.get("link") ?? "").trim()) {
    const l = httpsUrl.safeParse(form.get("link"));
    if (!l.success) return { error: firstError(l.error) };
    input.link = l.data;
  }
  const r = await actOnDeal(found.deal.id, found.side, step, input);
  revalidatePath(`/deals/${found.deal.id}`);
  return r;
}

export async function sendMessage(_: Result, form: FormData): Promise<Result> {
  const viewer = await requireMember();
  const found = await getDealFor(viewer, String(form.get("dealId")));
  if (!found) return { error: "Deal not found." };
  const body = messageForm.safeParse(form.get("body"));
  if (!body.success) return { error: firstError(body.error) };
  if (!(await withinLimit(`message:${viewer.user.id}`, 60, 3600))) return { error: "You are sending messages very quickly. Wait a while and try again." };
  await db.insert(message).values({ dealId: found.deal.id, sender: found.side, body: body.data });
  revalidatePath(`/deals/${found.deal.id}`);
  return { ok: "" };
}

export async function startDealPayment(dealId: string): Promise<{ error?: string; keyId?: string; orderId?: string; amountPaise?: number }> {
  const viewer = await requireBrand();
  const found = await getDealFor(viewer, String(dealId));
  if (!found || !canPay(found.deal, found.side)) return { error: "This deal cannot be paid right now. Refresh the page." };
  if (!env.razorpay) return { error: "Online payment is not switched on yet. Please check back soon." };
  if (!(await hasPayoutAccount(found.deal.creatorId))) return { error: "The creator has not finished setting up payouts yet. You can pay as soon as they have." };
  try {
    const p = await openDealPayment(found.deal.id);
    return p ? { keyId: env.razorpay.keyId, ...p } : { error: "This deal cannot be paid right now. Refresh the page." };
  } catch (e) {
    console.error(e);
    return { error: "We could not reach the payment service. You have not been charged. Try again in a minute." };
  }
}

/** Called when checkout closes. The answer comes from Razorpay, never from the browser. */
export async function confirmDealPayment(dealId: string): Promise<void> {
  const viewer = await requireMember();
  const found = await getDealFor(viewer, String(dealId));
  if (found?.deal.razorpayOrderId) await syncOrder(found.deal.razorpayOrderId).catch(console.error);
  revalidatePath(`/deals/${dealId}`);
}

export async function reportMember(_: Result, form: FormData): Promise<Result> {
  const viewer = await requireMember();
  const reason = reportForm.safeParse(form.get("reason"));
  if (!reason.success) return { error: firstError(reason.error) };
  const [t] = await db.select({ id: user.id }).from(user).where(eq(user.id, String(form.get("userId"))));
  if (!t || t.id === viewer.user.id) return { error: "This member cannot be reported." };
  if (!(await withinLimit(`report:${viewer.user.id}`, 10, 86_400))) return { error: "You have sent several reports today. Try again tomorrow." };
  await db.insert(report).values({ reporterId: viewer.user.id, targetUserId: t.id, reason: reason.data });
  return { ok: "Report sent. We will look at it." };
}

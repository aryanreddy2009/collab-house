"use server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { COLLAB_TYPES, keys } from "@/lib/catalogue";
import { FREE, PREMIUM } from "@/lib/config";
import { env } from "@/lib/env";
import { firstError, httpsUrl, uuid, type Result } from "@/lib/forms";
import { storeImage } from "@/lib/images";
import { readInsights, saveInsights } from "@/lib/insights";
import { cancelPremium, openPremium, syncSubscription } from "@/lib/payments";
import { isPremium, requireCreator } from "@/lib/viewer";

const { portfolioItem, media, socialAccount, payoutAccount, premiumSubscription } = schema;

export async function addPortfolio(_: Result, form: FormData): Promise<Result> {
  const { user, creator } = await requireCreator();
  const max = isPremium(creator) ? PREMIUM.portfolioItems : FREE.portfolioItems;
  const [n] = await db.select({ n: count() }).from(portfolioItem).where(eq(portfolioItem.creatorId, creator.id));
  if (n!.n >= max) return { error: max === FREE.portfolioItems ? `Free profiles show ${max} items. Premium shows ${PREMIUM.portfolioItems}.` : `You can show up to ${max} items.` };
  const title = String(form.get("title") ?? "").trim();
  if (title.length < 2 || title.length > 80) return { error: "Give this work a title of 2 to 80 characters." };
  const rawLink = String(form.get("link") ?? "").trim();
  const link = rawLink ? httpsUrl.safeParse(rawLink) : null;
  if (link && !link.success) return { error: firstError(link.error) };
  const brandName = String(form.get("brandName") ?? "").trim() || null;
  if (brandName && brandName.length > 80) return { error: "The brand name can be up to 80 characters." };
  const type = String(form.get("collabType") ?? ""), collabType = keys(COLLAB_TYPES).includes(type) ? type : null;
  const [views, likes] = ["views", "likes"].map((k) => String(form.get(k) ?? "").replace(/[,\s]/g, ""));
  if (![views, likes].every((n) => /^\d{0,10}$/.test(n!) && Number(n) <= 2_000_000_000)) return { error: "Enter views and likes as whole numbers, such as 12000." };
  const file = form.get("image");
  if (!(file instanceof File) || !file.size) return { error: "Choose an image." };
  const img = await storeImage(user.id, file);
  if (!img.id) return { error: img.error };
  await db.insert(portfolioItem).values({ creatorId: creator.id, mediaId: img.id, title, link: link?.data ?? null, brandName, collabType, views: views ? Number(views) : null, likes: likes ? Number(likes) : null });
  revalidatePath("/portfolio");
  return { ok: "Added to your portfolio." };
}

export async function removePortfolio(_: Result, form: FormData): Promise<Result> {
  const { user, creator } = await requireCreator();
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: firstError(id.error) };
  const [item] = await db.delete(portfolioItem).where(and(eq(portfolioItem.id, id.data), eq(portfolioItem.creatorId, creator.id))).returning();
  if (item) await db.delete(media).where(and(eq(media.id, item.mediaId), eq(media.ownerId, user.id)));
  revalidatePath("/portfolio");
  return {};
}

export async function updateInsights(_: Result, form: FormData): Promise<Result> {
  const { creator } = await requireCreator();
  const socials = await db.select({ platform: socialAccount.platform }).from(socialAccount).where(eq(socialAccount.creatorId, creator.id));
  const r = readInsights(form, socials.map((s) => s.platform));
  if (r.error !== undefined) return { error: r.error };
  await saveInsights(creator.id, r.data ?? null);
  revalidatePath("/portfolio");
  return { ok: r.data ? "Insights saved. Signed-in brands can see them on your portfolio." : "Your insights are empty, so brands see none." };
}

export async function requestPayout(): Promise<Result> {
  const { creator } = await requireCreator();
  await db.insert(payoutAccount).values({ creatorId: creator.id }).onConflictDoNothing();
  revalidatePath("/dashboard");
  return { ok: "Request sent. We will contact you to set up your Razorpay account." };
}

export async function startPremium(): Promise<{ error?: string; keyId?: string; subscriptionId?: string }> {
  const { creator } = await requireCreator();
  if (!env.razorpay?.planId) return { error: "Premium payments are not switched on yet. Please check back soon." };
  if (isPremium(creator)) return { error: "You already have Premium." };
  try {
    return { keyId: env.razorpay.keyId, subscriptionId: await openPremium(creator.id) };
  } catch (e) {
    console.error(e);
    return { error: "We could not reach the payment service. You have not been charged. Try again in a minute." };
  }
}

export async function confirmPremium(): Promise<void> {
  const { creator } = await requireCreator();
  const subs = await db.select().from(premiumSubscription).where(eq(premiumSubscription.creatorId, creator.id));
  await Promise.all(subs.map((s) => syncSubscription(s.id).catch(console.error)));
  revalidatePath("/premium");
}

export async function stopPremium(): Promise<Result> {
  const { creator } = await requireCreator();
  try { await cancelPremium(creator.id); }
  catch (e) { console.error(e); return { error: "We could not reach the payment service, so Premium is still renewing. Try again in a minute." }; }
  revalidatePath("/premium");
  return { ok: "Premium will not renew. It stays on until the month you paid for ends." };
}

"use server";
import { and, eq, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { TERMS_VERSION } from "@/lib/config";
import { brandForm, creatorForm, firstError, read, socialForm, type Result } from "@/lib/forms";
import { storeImage } from "@/lib/images";
import { giveLaunchPremium } from "@/lib/launch";
import { cancelPremium } from "@/lib/payments";
import { setOwnRate } from "@/lib/rates";
import { getViewer, type Viewer } from "@/lib/viewer";

const { user, creatorProfile, brandProfile, socialAccount, consent, deal, session, account, media, creatorInsight, creatorRate, portfolioItem, payoutAccount } = schema;

const slug = (name: string) =>
  (name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "member") +
  "-" + crypto.randomUUID().slice(0, 5);

function readSocials(form: FormData): { socials?: ReturnType<typeof socialForm.parse>[]; error?: string } {
  const socials = [];
  for (let i = 0; i < 4; i++) {
    const url = String(form.get(`url_${i}`) ?? "").trim();
    if (!url) continue;
    const s = socialForm.safeParse({ platform: form.get(`platform_${i}`), url, followers: form.get(`followers_${i}`) });
    if (!s.success) return { error: firstError(s.error) };
    socials.push(s.data);
  }
  if (new Set(socials.map((s) => s.platform)).size !== socials.length) return { error: "Add each platform only once." };
  return { socials };
}

async function readImage(ownerId: string, form: FormData): Promise<{ id?: string; error?: string }> {
  const file = form.get("image");
  return file instanceof File && file.size > 0 ? storeImage(ownerId, file) : {};
}

async function writeCreator(v: Viewer, form: FormData): Promise<Result> {
  const f = creatorForm.safeParse(read(form));
  if (!f.success) return { error: firstError(f.error) };
  const s = readSocials(form);
  if (!s.socials) return { error: s.error };
  const img = await readImage(v.user.id, form);
  if (img.error) return img;
  const { minRupees, maxRupees, ...fields } = f.data;
  const socials = s.socials;
  const values = {
    ...fields, topFollowers: Math.max(0, ...socials.map((x) => x.followers)), ...(img.id ? { avatarId: img.id } : {}),
    // A verified tick belongs to the accounts that were checked.
    ...(v.creator?.verified && !(await sameSocials(v.creator.id, socials)) ? { verified: false } : {}),
  };
  await db.transaction(async (tx) => {
    let id = v.creator?.id;
    if (id) await tx.update(creatorProfile).set(values).where(eq(creatorProfile.id, id));
    else {
      const [c] = await tx.insert(creatorProfile).values({ ...values, userId: v.user.id, handle: slug(fields.displayName) }).returning({ id: creatorProfile.id });
      id = c!.id;
      await tx.update(user).set({ role: "creator", name: fields.displayName }).where(eq(user.id, v.user.id));
      await giveLaunchPremium(tx, id);
    }
    await setOwnRate(tx, id, minRupees, maxRupees);
    await tx.delete(socialAccount).where(eq(socialAccount.creatorId, id));
    if (socials.length) await tx.insert(socialAccount).values(socials.map((x) => ({ ...x, creatorId: id })));
  });
  if (img.id && v.creator?.avatarId) await db.delete(media).where(eq(media.id, v.creator.avatarId));
  return {};
}
async function sameSocials(creatorId: string, next: { platform: string; url: string }[]) {
  const old = await db.select().from(socialAccount).where(eq(socialAccount.creatorId, creatorId));
  const key = (l: { platform: string; url: string }[]) => l.map((x) => `${x.platform} ${x.url}`).sort().join("\n");
  return key(old) === key(next);
}

async function writeBrand(v: Viewer, form: FormData): Promise<Result> {
  const f = brandForm.safeParse(read(form));
  if (!f.success) return { error: firstError(f.error) };
  const img = await readImage(v.user.id, form);
  if (img.error) return img;
  const changed = v.brand?.verified && (v.brand.name !== f.data.name || v.brand.website !== f.data.website);
  const values = { ...f.data, ...(img.id ? { logoId: img.id } : {}), ...(changed ? { verified: false } : {}) };
  if (v.brand) await db.update(brandProfile).set(values).where(eq(brandProfile.id, v.brand.id));
  else await db.transaction(async (tx) => {
    await tx.insert(brandProfile).values({ ...values, userId: v.user.id, handle: slug(f.data.name) });
    await tx.update(user).set({ role: "brand", name: f.data.name }).where(eq(user.id, v.user.id));
  });
  if (img.id && v.brand?.logoId) await db.delete(media).where(eq(media.id, v.brand.logoId));
  return {};
}

export async function finishWelcome(_: Result, form: FormData): Promise<Result> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (form.get("terms") !== "on") return { error: "To continue, confirm that you are 18 or over and accept the terms." };
  if (!v.creator && !v.brand) {
    const r = form.get("role") === "brand" ? await writeBrand(v, form) : form.get("role") === "creator" ? await writeCreator(v, form)
      : { error: "Choose whether you are a creator or a brand." };
    if (r.error) return r;
  }
  if (!v.acceptedTerms) await db.insert(consent).values({ userId: v.user.id, termsVersion: TERMS_VERSION });
  redirect("/dashboard");
}

export async function saveProfile(_: Result, form: FormData): Promise<Result> {
  const v = await getViewer();
  if (!v?.acceptedTerms || !(v.creator || v.brand)) redirect("/welcome");
  const r = v.creator ? await writeCreator(v, form) : await writeBrand(v, form);
  if (r.error) return r;
  revalidatePath("/profile");
  return { ok: "Profile saved." };
}

export async function setPublished(_: Result, form: FormData): Promise<Result> {
  const v = await getViewer();
  if (!v) redirect("/login");
  const published = form.get("published") === "1";
  if (v.creator) await db.update(creatorProfile).set({ published }).where(eq(creatorProfile.id, v.creator.id));
  if (v.brand) await db.update(brandProfile).set({ published }).where(eq(brandProfile.id, v.brand.id));
  revalidatePath("/settings");
  return { ok: published ? "Your profile is visible." : "Your profile is hidden." };
}

export async function signOutEverywhere(): Promise<Result> {
  const v = await getViewer();
  if (v) await db.delete(session).where(eq(session.userId, v.user.id));
  redirect("/login");
}

/** Removes personal details. Deal records stay, without a name, because the other party may need them. */
export async function deleteAccount(_: Result, form: FormData): Promise<Result> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (form.get("confirm") !== "DELETE") return { error: "Type DELETE in capital letters to confirm." };
  const mine = or(v.creator ? eq(deal.creatorId, v.creator.id) : undefined, v.brand ? eq(deal.brandId, v.brand.id) : undefined);
  if (mine) {
    const [busy] = await db.select({ id: deal.id }).from(deal).where(and(mine, inArray(deal.status, ["accepted", "paid", "delivered"]))).limit(1);
    if (busy) return { error: "You still have a deal in progress. Finish or cancel it first." };
  }
  if (v.creator) {
    try { await cancelPremium(v.creator.id); }
    catch { return { error: "We could not stop your Premium payments, so nothing was deleted. Try again in a few minutes." }; }
  }
  await db.transaction(async (tx) => {
    const id = v.user.id;
    if (mine) await tx.update(deal).set({ status: "cancelled" }).where(and(mine, eq(deal.status, "offered")));
    if (v.creator) {
      const c = v.creator.id;
      await tx.delete(creatorRate).where(eq(creatorRate.creatorId, c));
      await tx.delete(socialAccount).where(eq(socialAccount.creatorId, c));
      await tx.delete(creatorInsight).where(eq(creatorInsight.creatorId, c));
      await tx.delete(portfolioItem).where(eq(portfolioItem.creatorId, c));
      await tx.delete(payoutAccount).where(eq(payoutAccount.creatorId, c));
      await tx.update(creatorProfile).set({ published: false, displayName: "Deleted member", handle: `deleted-${c}`, headline: "", bio: "",
        city: "", state: "", gender: null, languages: [], niches: [], collabTypes: [], topFollowers: 0, verified: false }).where(eq(creatorProfile.id, c));
    }
    if (v.brand) {
      await tx.update(schema.campaign).set({ open: false }).where(eq(schema.campaign.brandId, v.brand.id));
      await tx.update(brandProfile).set({ published: false, name: "Deleted brand", handle: `deleted-${v.brand.id}`, about: "", website: null,
        city: "", state: "", verified: false }).where(eq(brandProfile.id, v.brand.id));
    }
    await tx.delete(media).where(eq(media.ownerId, id));
    await tx.delete(account).where(eq(account.userId, id));
    await tx.delete(session).where(eq(session.userId, id));
    await tx.update(user).set({ name: "Deleted member", email: `${id}@deleted.invalid`, image: null, phoneNumber: null, emailVerified: false })
      .where(eq(user.id, id));
  });
  redirect("/?deleted=1");
}

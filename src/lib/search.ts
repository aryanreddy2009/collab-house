import "server-only";
import { and, arrayContains, arrayOverlaps, count, desc, eq, exists, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { BUDGETS, COLLAB_TYPES, FOLLOWER_BANDS, GENDERS, keys, KINDS, LANGUAGES, NICHES, PLATFORMS, STATES } from "./catalogue";
import { today } from "./format";

const { creatorProfile: c, creatorRate, socialAccount, campaign, brandProfile } = schema;
const one = (list: Parameters<typeof keys>[0]) => z.enum(keys(list)).optional().catch(undefined);
const text = z.string().trim().max(80).optional().catch(undefined).transform((v) => v || undefined);
const page = z.coerce.number().int().min(1).max(500).catch(1);

/** Anything that is not on our lists is dropped, so a hand-edited address cannot reach the database. */
export const creatorFilters = z.object({
  q: text, city: text, state: one(STATES), kind: one(KINDS), niche: one(NICHES), collab: one(COLLAB_TYPES),
  platform: one(PLATFORMS), followers: one(FOLLOWER_BANDS), language: one(LANGUAGES), gender: one(GENDERS),
  budget: one(BUDGETS), travel: z.literal("1").optional().catch(undefined),
  verified: z.literal("1").optional().catch(undefined), sort: z.enum(["followers", "newest"]).catch("followers"), page,
});
export type CreatorFilters = z.infer<typeof creatorFilters>;

/** The public fields of a creator. There is no price here, and there must never be one. */
export const publicCreator = {
  id: c.id, handle: c.handle, displayName: c.displayName, kind: c.kind, headline: c.headline, city: c.city, state: c.state,
  willTravel: c.willTravel, niches: c.niches, topFollowers: c.topFollowers, avatarId: c.avatarId, verified: c.verified,
  featured: sql<boolean>`coalesce(${c.premiumUntil} > now(), false)`,
};
const like = (v: string) => `%${v.replace(/[\\%_]/g, "\\$&")}%`;
export const PAGE_SIZE = 20;

export async function searchCreators(f: CreatorFilters, viewerIsBrand: boolean) {
  const where: (SQL | undefined)[] = [eq(c.published, true)];
  if (f.q) where.push(or(ilike(c.displayName, like(f.q)), ilike(c.headline, like(f.q)), ilike(c.handle, like(f.q))));
  if (f.city) where.push(f.travel ? or(ilike(c.city, like(f.city)), eq(c.willTravel, true)) : ilike(c.city, like(f.city)));
  if (f.state) where.push(f.travel ? or(eq(c.state, f.state), eq(c.willTravel, true)) : eq(c.state, f.state));
  if (f.travel && !f.city && !f.state) where.push(eq(c.willTravel, true));
  if (f.kind) where.push(eq(c.kind, f.kind));
  if (f.niche) where.push(arrayContains(c.niches, [f.niche]));
  if (f.collab) where.push(arrayContains(c.collabTypes, [f.collab]));
  if (f.language) where.push(arrayOverlaps(c.languages, [f.language]));
  if (f.gender) where.push(eq(c.gender, f.gender));
  if (f.verified) where.push(eq(c.verified, true));
  if (f.platform) {
    where.push(exists(db.select({ x: sql`1` }).from(socialAccount).where(and(
      eq(socialAccount.creatorId, c.id), eq(socialAccount.platform, f.platform),
      f.followers ? gte(socialAccount.followers, Number(f.followers)) : undefined))));
  } else if (f.followers) where.push(gte(c.topFollowers, Number(f.followers)));
  // Only signed-in brands can search by budget. It decides who is listed; it is never returned or used for sorting.
  if (f.budget && viewerIsBrand) {
    where.push(exists(db.select({ x: sql`1` }).from(creatorRate)
      .where(and(eq(creatorRate.creatorId, c.id), lte(creatorRate.minRupees, Number(f.budget))))));
  }
  const cond = and(...where);
  const [rows, [n]] = await Promise.all([
    db.select(publicCreator).from(c).where(cond)
      .orderBy(desc(publicCreator.featured), desc(f.sort === "newest" ? c.createdAt : c.topFollowers), c.id)
      .limit(PAGE_SIZE).offset((f.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(c).where(cond),
  ]);
  return { rows, total: n!.n };
}

export const featuredCreators = (limit: number) =>
  db.select(publicCreator).from(c).where(and(eq(c.published, true), sql`${c.premiumUntil} > now()`))
    .orderBy(sql`random()`).limit(limit);

export const campaignFilters = z.object({
  q: text, state: one(STATES), niche: one(NICHES), collab: one(COLLAB_TYPES), page,
});
export async function searchCampaigns(f: z.infer<typeof campaignFilters>) {
  const cond = and(
    eq(campaign.open, true), gte(campaign.applyBy, today()), eq(brandProfile.published, true),
    f.q ? or(ilike(campaign.title, like(f.q)), ilike(brandProfile.name, like(f.q))) : undefined,
    f.state ? eq(campaign.state, f.state) : undefined,
    f.niche ? eq(campaign.niche, f.niche) : undefined,
    f.collab ? eq(campaign.collabType, f.collab) : undefined,
  );
  const base = { campaign, brand: { handle: brandProfile.handle, name: brandProfile.name, logoId: brandProfile.logoId, verified: brandProfile.verified } };
  const [rows, [n]] = await Promise.all([
    db.select(base).from(campaign).innerJoin(brandProfile, eq(brandProfile.id, campaign.brandId)).where(cond)
      .orderBy(desc(campaign.createdAt)).limit(PAGE_SIZE).offset((f.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(campaign).innerJoin(brandProfile, eq(brandProfile.id, campaign.brandId)).where(cond),
  ]);
  return { rows, total: n!.n };
}

export const brandFilters = z.object({ q: text, state: one(STATES), industry: z.string().max(60).optional().catch(undefined), page });
export async function searchBrands(f: z.infer<typeof brandFilters>) {
  const cond = and(eq(brandProfile.published, true),
    f.q ? ilike(brandProfile.name, like(f.q)) : undefined,
    f.state ? eq(brandProfile.state, f.state) : undefined,
    f.industry ? eq(brandProfile.industry, f.industry) : undefined);
  const [rows, [n]] = await Promise.all([
    db.select({ handle: brandProfile.handle, name: brandProfile.name, industry: brandProfile.industry, city: brandProfile.city,
      state: brandProfile.state, about: brandProfile.about, logoId: brandProfile.logoId, verified: brandProfile.verified })
      .from(brandProfile).where(cond).orderBy(desc(brandProfile.createdAt)).limit(PAGE_SIZE).offset((f.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(brandProfile).where(cond),
  ]);
  return { rows, total: n!.n };
}

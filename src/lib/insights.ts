import "server-only";
import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Insights } from "@/db/schema";
import { AGE_BANDS } from "./catalogue";
import type { Viewer } from "./viewer";

const { creatorInsight, deal } = schema;
export const PLACES = 3;

/** Insights are for the creator and for brands that are signed in and have accepted the terms. */
export const maySeeInsights = (v: Viewer | null, creatorId: string) =>
  Boolean(v?.acceptedTerms && (v.brand || v.creator?.id === creatorId));

export async function getInsights(v: Viewer | null, creatorId: string) {
  if (!maySeeInsights(v, creatorId)) return null;
  const [[row], [done]] = await Promise.all([
    db.select().from(creatorInsight).where(eq(creatorInsight.creatorId, creatorId)),
    db.select({ n: count() }).from(deal).where(and(eq(deal.creatorId, creatorId), eq(deal.status, "completed"))),
  ]);
  return { data: row?.data ?? null, updatedAt: row?.updatedAt ?? null, dealsDone: done!.n };
}

/** Reads the insights form. Every box is optional, and an empty form means "remove my insights". */
export function readInsights(form: FormData, platforms: string[]): { data?: Insights | null; error?: string } {
  let bad = "";
  const raw = (name: string) => String(form.get(name) ?? "").replace(/[,\s%]/g, "");
  const whole = (name: string) => {
    const v = raw(name);
    if (!v) return undefined;
    if (!/^\d{1,10}$/.test(v) || Number(v) > 2_000_000_000) bad ||= "Enter views and reach as whole numbers, such as 12000.";
    return Number(v);
  };
  const percent = (name: string) => {
    const v = raw(name);
    if (!v) return undefined;
    if (!/^\d{1,3}(\.\d+)?$/.test(v) || Number(v) > 100) bad ||= "Enter percentages between 0 and 100.";
    return Math.round(Number(v) * 10) / 10;
  };
  const filled = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

  const data: Insights = { platforms: {}, ages: {}, places: [], ...filled({ women: percent("women"), men: percent("men") }) };
  for (const p of platforms) {
    const one = filled({ views: whole(`views_${p}`), reach: whole(`reach_${p}`), engagement: percent(`engagement_${p}`) });
    if (Object.keys(one).length) data.platforms[p] = one;
  }
  data.ages = filled(Object.fromEntries(AGE_BANDS.map(([k]) => [k, percent(`age_${k}`)]))) as Record<string, number>;
  for (let i = 0; i < PLACES; i++) {
    const name = String(form.get(`place_${i}`) ?? "").trim(), share = percent(`share_${i}`);
    if (!name && share === undefined) continue;
    if (name.length < 2 || name.length > 40 || share === undefined) return { error: "Give each place a name and a percentage." };
    data.places.push({ name, share });
  }
  if (bad) return { error: bad };
  // Apps round their figures, so a total may be a little over 100.
  const total = (n: number[]) => n.reduce((a, b) => a + b, 0);
  if ((data.women ?? 0) + (data.men ?? 0) > 101) return { error: "Women and men add up to more than 100%." };
  if (total(Object.values(data.ages)) > 102) return { error: "The age groups add up to more than 100%." };
  if (total(data.places.map((p) => p.share)) > 101) return { error: "The places add up to more than 100%." };
  data.places.sort((a, b) => b.share - a.share);
  const empty = !Object.keys(data.platforms).length && !Object.keys(data.ages).length && !data.places.length && data.women === undefined && data.men === undefined;
  return { data: empty ? null : data };
}

export async function saveInsights(ownCreatorId: string, data: Insights | null) {
  if (!data) return void (await db.delete(creatorInsight).where(eq(creatorInsight.creatorId, ownCreatorId)));
  await db.insert(creatorInsight).values({ creatorId: ownCreatorId, data })
    .onConflictDoUpdate({ target: creatorInsight.creatorId, set: { data, updatedAt: new Date() } });
}

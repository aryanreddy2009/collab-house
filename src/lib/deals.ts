import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { allowedActions, feesFor, type DealAction, type Side } from "./deal-logic";
import { isPremium, type Viewer } from "./viewer";

const { creatorProfile, deal, dealEvent } = schema;

/** Loads a deal only if the viewer is one of its two parties. Strangers get the same answer as for a wrong id. */
export async function getDealFor(viewer: Viewer, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [d] = await db.select().from(deal).where(eq(deal.id, id));
  if (!d) return null;
  const side: Side | null = viewer.creator?.id === d.creatorId ? "creator" : viewer.brand?.id === d.brandId ? "brand" : null;
  return side ? { deal: d, side } : null;
}

type NewDeal = Pick<typeof deal.$inferInsert, "campaignId" | "creatorId" | "brandId" | "collabType" | "title" | "brief" | "dueOn" | "amountPaise" | "brandCoversCommission">;
export function startDeal(values: NewDeal, by: Side) {
  return db.transaction(async (tx) => {
    const [d] = await tx.insert(deal).values({ ...values, startedBy: by, lastOfferBy: by }).onConflictDoNothing().returning();
    if (!d) return null; // already applied to this campaign
    await tx.insert(dealEvent).values({ dealId: d.id, actor: by, type: "offer", amountPaise: d.amountPaise });
    return d;
  });
}

/** Changes a deal under a row lock, so two clicks at the same moment cannot both win. */
export function actOnDeal(
  id: string, side: Side, action: DealAction, input: { amountPaise?: number; expectedPaise?: number; expectedCommissionPaise?: number; link?: string | null } = {},
): Promise<{ error?: string }> {
  return db.transaction(async (tx) => {
    const [d] = await tx.select().from(deal).where(eq(deal.id, id)).for("update");
    if (!d || !allowedActions(d, side).includes(action))
      return { error: "This deal has changed since you opened it. Refresh the page to see where it stands." };
    // Accepting must mean the price that was on the screen, not one that changed a moment ago.
    if (action === "accept" && input.expectedPaise !== d.amountPaise)
      return { error: "The offer changed before you accepted. Check the new amount and try again." };

    const set: Partial<typeof deal.$inferInsert> = { updatedAt: new Date() };
    if (action === "counter") Object.assign(set, { amountPaise: input.amountPaise, lastOfferBy: side });
    if (action === "accept") {
      const [c] = await tx.select({ premiumUntil: creatorProfile.premiumUntil }).from(creatorProfile).where(eq(creatorProfile.id, d.creatorId));
      const fees = feesFor(d.amountPaise, isPremium(c!));
      // Premium may have started or ended since the page was opened, which changes the commission.
      if (input.expectedCommissionPaise !== undefined && input.expectedCommissionPaise !== fees.commissionPaise)
        return { error: "The commission on this deal has changed. Refresh the page and check the amounts before you accept." };
      Object.assign(set, { status: "accepted", ...fees });
    }
    if (action === "cover") set.brandCoversCommission = true;
    if (action === "decline") set.status = "declined";
    if (action === "cancel") set.status = "cancelled";
    if (action === "deliver") Object.assign(set, { status: "delivered", deliveryLink: input.link ?? null });
    if (action === "complete") set.status = "completed";

    await tx.update(deal).set(set).where(eq(deal.id, id));
    await tx.insert(dealEvent).values({
      dealId: id, actor: side, type: action, amountPaise: action === "counter" ? input.amountPaise : action === "accept" ? d.amountPaise : null,
    });
    return {};
  });
}

/** Applications this creator has sent since the 1st of the month, India time. */
export async function applicationsThisMonth(creatorId: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(deal).where(and(
    eq(deal.creatorId, creatorId), eq(deal.startedBy, "creator"),
    sql`${deal.createdAt} >= date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'`));
  return r!.n;
}

import "server-only";
import { count, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { LAUNCH_OFFER } from "./config";

const { creatorProfile, launchPremium } = schema;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function launchPlacesLeft(on: Tx | typeof db = db) {
  const [r] = await on.select({ n: count() }).from(launchPremium);
  return Math.max(0, LAUNCH_OFFER.creators - r!.n);
}

/** Gives a new creator free Premium while places last. The lock stops two people taking the last place. */
export async function giveLaunchPremium(tx: Tx, creatorId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(299)`);
  if (!(await launchPlacesLeft(tx))) return;
  const [row] = await tx.insert(launchPremium).values({ creatorId, until: sql`now() + make_interval(months => ${LAUNCH_OFFER.months})` }).returning();
  await tx.update(creatorProfile).set({ premiumUntil: row!.until }).where(eq(creatorProfile.id, creatorId));
}

import "server-only";
import { eq } from "drizzle-orm";
import { db, schema, type Db, type Tx } from "@/db";

/** The only code that reads or writes an asking range. Callers pass the signed-in creator's own id. */
export async function getOwnRate(ownCreatorId: string) {
  const [r] = await db.select().from(schema.creatorRate).where(eq(schema.creatorRate.creatorId, ownCreatorId));
  return r ?? null;
}
export async function setOwnRate(tx: Db | Tx, ownCreatorId: string, minRupees: number, maxRupees: number) {
  await tx.insert(schema.creatorRate).values({ creatorId: ownCreatorId, minRupees, maxRupees })
    .onConflictDoUpdate({ target: schema.creatorRate.creatorId, set: { minRupees, maxRupees } });
}

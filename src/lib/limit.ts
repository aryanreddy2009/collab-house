import "server-only";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Counts one use of `key`. Returns false once it has been used more than `max` times in the window. */
export async function withinLimit(key: string, max: number, windowSeconds: number) {
  const { actionLimit: t } = schema;
  const resetAt = sql`now() + make_interval(secs => ${windowSeconds})`;
  const [row] = await db.insert(t).values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        count: sql`case when ${t.resetAt} < now() then 1 else ${t.count} + 1 end`,
        resetAt: sql`case when ${t.resetAt} < now() then ${resetAt} else ${t.resetAt} end`,
      },
    }).returning({ count: t.count });
  return row!.count <= max;
}

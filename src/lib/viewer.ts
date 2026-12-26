import "server-only";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/db";
import { auth } from "./auth";
import { TERMS_VERSION } from "./config";
import { env } from "./env";

/** The signed-in person and their profile, read from the database on every request. */
export const getViewer = cache(async () => {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  const { user, creatorProfile, brandProfile, consent } = schema;
  const [row] = await db.select({ user, creator: creatorProfile, brand: brandProfile, consentId: consent.id })
    .from(user)
    .leftJoin(creatorProfile, eq(creatorProfile.userId, user.id))
    .leftJoin(brandProfile, eq(brandProfile.userId, user.id))
    .leftJoin(consent, and(eq(consent.userId, user.id), eq(consent.termsVersion, TERMS_VERSION)))
    .where(eq(user.id, s.user.id)).limit(1);
  if (!row || row.user.suspended) return null;
  return {
    user: row.user,
    creator: row.creator,
    brand: row.brand,
    acceptedTerms: Boolean(row.consentId),
    isAdmin: row.user.emailVerified && env.adminEmails.includes(row.user.email.toLowerCase()),
  };
});
export type Viewer = NonNullable<Awaited<ReturnType<typeof getViewer>>>;

/** Signed in, with a profile and the current terms accepted. Everyone else is sent to the right page. */
export async function requireMember() {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (!v.acceptedTerms || !(v.creator || v.brand)) redirect("/welcome");
  return v;
}
export async function requireCreator() {
  const v = await requireMember();
  if (!v.creator) redirect("/dashboard");
  return { ...v, creator: v.creator };
}
export async function requireBrand() {
  const v = await requireMember();
  if (!v.brand) redirect("/dashboard");
  return { ...v, brand: v.brand };
}
export const isPremium = (c: { premiumUntil: Date | null }) => Boolean(c.premiumUntil && c.premiumUntil > new Date());

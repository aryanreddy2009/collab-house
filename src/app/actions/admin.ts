"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import type { Result } from "@/lib/forms";
import { getViewer } from "@/lib/viewer";

const { user, session, report, creatorProfile, brandProfile, payoutAccount } = schema;

export async function adminStep(_: Result, form: FormData): Promise<Result> {
  const v = await getViewer();
  if (!v?.isAdmin) notFound();
  const id = String(form.get("id") ?? "");
  const step = form.get("step");
  if (step === "suspend" || step === "restore") {
    const suspended = step === "suspend";
    await db.transaction(async (tx) => {
      await tx.update(user).set({ suspended }).where(eq(user.id, id));
      await tx.update(creatorProfile).set({ published: !suspended }).where(eq(creatorProfile.userId, id));
      await tx.update(brandProfile).set({ published: !suspended }).where(eq(brandProfile.userId, id));
      if (suspended) await tx.delete(session).where(eq(session.userId, id));
    });
  } else if (step === "resolve") await db.update(report).set({ resolved: true }).where(eq(report.id, id));
  else if (step === "verify" || step === "unverify") {
    const verified = step === "verify";
    await db.update(creatorProfile).set({ verified }).where(eq(creatorProfile.userId, id));
    await db.update(brandProfile).set({ verified }).where(eq(brandProfile.userId, id));
  } else if (step === "payout") {
    const acc = String(form.get("account") ?? "").trim();
    if (!/^acc_[A-Za-z0-9]{8,24}$/.test(acc)) return { error: "A Razorpay account id looks like acc_ followed by letters and numbers." };
    await db.update(payoutAccount).set({ razorpayAccountId: acc }).where(eq(payoutAccount.creatorId, id));
  }
  revalidatePath("/admin");
  return { ok: "Done." };
}

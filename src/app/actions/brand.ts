"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { campaignForm, firstError, read, uuid, type Result } from "@/lib/forms";
import { withinLimit } from "@/lib/limit";
import { requireBrand } from "@/lib/viewer";

const { campaign, savedCreator } = schema;

export async function postCampaign(_: Result, form: FormData): Promise<Result> {
  const { brand } = await requireBrand();
  const f = campaignForm.safeParse(read(form));
  if (!f.success) return { error: firstError(f.error) };
  if (!(await withinLimit(`campaign:${brand.id}`, 10, 86_400))) return { error: "You can post 10 campaigns a day. Try again tomorrow." };
  const [c] = await db.insert(campaign).values({ ...f.data, brandId: brand.id }).returning({ id: campaign.id });
  redirect(`/campaigns/${c!.id}`);
}

export async function closeCampaign(_: Result, form: FormData): Promise<Result> {
  const { brand } = await requireBrand();
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: firstError(id.error) };
  await db.update(campaign).set({ open: false }).where(and(eq(campaign.id, id.data), eq(campaign.brandId, brand.id)));
  revalidatePath(`/campaigns/${id.data}`);
  return { ok: "Campaign closed to new applications." };
}

export async function toggleSaved(_: Result, form: FormData): Promise<Result> {
  const { brand } = await requireBrand();
  const id = uuid.safeParse(form.get("creatorId"));
  if (!id.success) return { error: firstError(id.error) };
  const [gone] = await db.delete(savedCreator).where(and(eq(savedCreator.brandId, brand.id), eq(savedCreator.creatorId, id.data))).returning();
  if (!gone) await db.insert(savedCreator).values({ brandId: brand.id, creatorId: id.data }).onConflictDoNothing();
  revalidatePath("/creators/[handle]", "page");
  return {};
}

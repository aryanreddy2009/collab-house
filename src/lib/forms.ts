import { z } from "zod";
import { COLLAB_TYPES, GENDERS, INDUSTRIES, keys, KINDS, LANGUAGES, NICHES, PLATFORM_HOSTS, PLATFORMS, STATES } from "./catalogue";
import { MAX_DEAL_RUPEES, MIN_DEAL_RUPEES } from "./config";
import { today } from "./format";

export type Result = { error?: string; ok?: string };

type Pairs = Parameters<typeof keys>[0];
const pick = (list: Pairs, msg: string) => z.enum(keys(list), msg);
const many = (list: Pairs, max: number, msg: string) => z.array(z.enum(keys(list))).min(1, msg).max(max, `${msg} (up to ${max})`);
const words = (min: number, max: number, name: string) =>
  z.string().trim().min(min, min === 1 ? `Enter ${name}.` : `${cap(name)} needs at least ${min} characters.`).max(max, `${cap(name)} can be up to ${max} characters.`);
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const wholeRupees = (name: string) =>
  z.preprocess((v) => String(v ?? "").replace(/[,\s₹]/g, ""), z.string().regex(/^\d{1,9}$/, `Enter ${name} in whole rupees.`)).transform(Number);
const checked = z.literal("on").optional().transform(Boolean);
export const httpsUrl = z.string().trim().max(300).refine((v) => {
  try { return new URL(v).protocol === "https:"; } catch { return false; }
}, "Links must start with https://");
const optionalUrl = z.union([z.literal("").transform(() => null), httpsUrl]).optional().transform((v) => v ?? null);
const futureDate = z.iso.date("Choose a date.").refine((d) => d >= today(), "Choose a date that has not passed.");
export const uuid = z.uuid("Something is missing. Refresh the page and try again.");

export const creatorForm = z.object({
  displayName: words(2, 60, "your name"), kind: pick(KINDS, "Choose what describes you best."),
  headline: words(10, 120, "your headline"), bio: z.string().trim().max(1500, "Your bio can be up to 1500 characters."),
  city: words(2, 60, "your city"), state: pick(STATES, "Choose your state."), willTravel: checked,
  gender: z.enum([...keys(GENDERS), ""]).transform((v) => v || null),
  languages: many(LANGUAGES, 8, "Choose at least one language"), niches: many(NICHES, 6, "Choose at least one topic"),
  collabTypes: many(COLLAB_TYPES, 40, "Choose at least one type of collaboration"),
  minRupees: wholeRupees("your lowest price"), maxRupees: wholeRupees("your highest price"),
}).refine((v) => v.maxRupees >= v.minRupees, "Your highest price must be at least your lowest price.")
  .refine((v) => v.maxRupees <= MAX_DEAL_RUPEES, "Your highest price is above the largest deal allowed here.");

export const socialForm = z.object({
  platform: z.enum(keys(PLATFORMS)), url: httpsUrl, followers: wholeRupees("followers").catch(-1),
}).refine((s) => s.followers >= 0, "Enter your followers as a whole number.")
  .refine((s) => {
    const host = new URL(s.url).hostname.replace(/^(www|m)\./, "");
    return PLATFORM_HOSTS[s.platform]!.includes(host);
  }, "One of your profile links does not match its platform.");

export const brandForm = z.object({
  name: words(2, 80, "your brand name"), industry: pick(INDUSTRIES, "Choose your industry."), website: optionalUrl,
  about: z.string().trim().max(1500, "Keep the description under 1500 characters."),
  city: words(2, 60, "your city"), state: pick(STATES, "Choose your state."),
});

export const campaignForm = z.object({
  title: words(8, 100, "the title"), description: words(40, 3000, "the brief"),
  collabType: pick(COLLAB_TYPES, "Choose a type of collaboration."), niche: pick(NICHES, "Choose a topic."),
  city: z.string().trim().max(60).transform((v) => v || null), state: z.enum([...keys(STATES), ""]).transform((v) => v || null),
  budgetMaxRupees: wholeRupees("your budget").refine((n) => n <= MAX_DEAL_RUPEES, "That budget is above the largest deal allowed here."),
  minFollowers: z.coerce.number().int().min(0).max(100_000_000).catch(0), applyBy: futureDate,
}).refine((v) => v.collabType === "barter" || v.budgetMaxRupees >= MIN_DEAL_RUPEES, `Enter a budget of at least ₹${MIN_DEAL_RUPEES}.`);

export const offerForm = z.object({
  collabType: pick(COLLAB_TYPES, "Choose a type of collaboration."), title: words(5, 100, "the title"),
  brief: words(20, 3000, "the brief"), amount: wholeRupees("the amount"),
  dueOn: z.union([z.literal("").transform(() => null), futureDate]),
});
export function amountError(rupees: number, collabType: string) {
  if (rupees === 0 && collabType === "barter") return null;
  if (rupees < MIN_DEAL_RUPEES) return `The smallest paid deal is ₹${MIN_DEAL_RUPEES}. Only barter deals can be ₹0.`;
  if (rupees > MAX_DEAL_RUPEES) return `The largest deal here is ₹${MAX_DEAL_RUPEES.toLocaleString("en-IN")}.`;
  return null;
}
export const amount = wholeRupees("the amount");
export const messageForm = words(1, 2000, "a message");
export const reportForm = words(10, 1000, "the reason");

const LISTS = new Set(["languages", "niches", "collabTypes"]);
export function read(form: FormData) {
  const out: Record<string, unknown> = {};
  for (const k of new Set(form.keys())) if (!k.startsWith("$")) out[k] = LISTS.has(k) ? form.getAll(k) : form.get(k);
  for (const k of LISTS) out[k] ??= [];
  return out;
}
export const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form and try again.";

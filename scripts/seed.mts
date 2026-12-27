/** Fills a LOCAL database with made-up people so that you can try the site. Password for all: collab-demo-1 */
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import sharp from "sharp";
import * as s from "../src/db/schema";
import { TERMS_VERSION } from "../src/lib/config";

const url = process.env.DATABASE_URL ?? "";
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("The demo data is only for a local database.");
const pool = new Pool({ connectionString: url });
const db = drizzle(pool, { schema: s });
const password = await hashPassword("collab-demo-1");
const inDays = (n: number) => new Date(Date.now() + n * 864e5);

async function member(email: string, name: string, role: "creator" | "brand") {
  const id = crypto.randomUUID();
  await db.insert(s.user).values({ id, email, name, role, emailVerified: true });
  await db.insert(s.account).values({ id: crypto.randomUUID(), userId: id, accountId: id, providerId: "credential", password });
  await db.insert(s.consent).values({ userId: id, termsVersion: TERMS_VERSION });
  return id;
}
type C = [name: string, kind: string, headline: string, city: string, state: string, niches: string[], collabs: string[], langs: string[], platform: string, followers: number, min: number, max: number, premium: boolean, gender: string | null];
const creators: C[] = [
  ["Meera Sample", "influencer", "Everyday sarees and handloom, styled for work", "Hyderabad", "Telangana", ["fashion", "lifestyle"], ["reel", "sponsored-post", "ambassador", "store-visit"], ["telugu", "english"], "instagram", 184000, 35000, 90000, true, "woman"],
  ["Arjun Example", "youtuber", "Phones and laptops, tested for a month before I review them", "Bengaluru", "Karnataka", ["tech"], ["youtube-dedicated", "youtube-integration", "review"], ["english", "kannada"], "youtube", 612000, 120000, 300000, true, "man"],
  ["Tara Demo", "model", "Print, catalogue and runway. Based in Mumbai", "Mumbai", "Maharashtra", ["fashion", "beauty"], ["print-shoot", "catalogue", "runway", "commercial"], ["hindi", "english", "marathi"], "instagram", 41000, 25000, 150000, true, "woman"],
  ["Kabir Placeholder", "influencer", "Street food in small towns, one plate at a time", "Lucknow", "Uttar Pradesh", ["food", "travel"], ["reel", "food-tasting", "travel-stay", "barter"], ["hindi"], "instagram", 93000, 12000, 40000, true, "man"],
  ["Nisha Testwala", "ugc-creator", "Short product videos for skincare and wellness brands", "Pune", "Maharashtra", ["beauty"], ["ugc", "review", "reel"], ["hindi", "english"], "instagram", 8200, 4000, 15000, false, "woman"],
  ["Dev Specimen", "athlete", "Marathon runner and strength coach", "Chennai", "Tamil Nadu", ["fitness", "sports"], ["ambassador", "event-appearance", "reel"], ["tamil", "english"], "instagram", 56000, 45000, 120000, false, "man"],
  ["Ira Mockup", "podcaster", "Money, explained slowly. A weekly show in Hindi", "Delhi", "Delhi", ["finance", "education"], ["podcast", "youtube-integration", "workshop"], ["hindi"], "youtube", 230000, 60000, 180000, false, null],
];
for (const [name, kind, headline, city, state, niches, collabTypes, languages, platform, followers, min, max, premium, gender] of creators) {
  const first = name.split(" ")[0]!.toLowerCase();
  const userId = await member(`${first}@example.com`, name, "creator");
  const [c] = await db.insert(s.creatorProfile).values({ userId, handle: `${first}-demo`, displayName: name, kind, headline, city, state, niches, collabTypes, languages, gender,
    topFollowers: followers, willTravel: followers > 90000, premiumUntil: premium ? inDays(25) : null, bio: "This is a made-up profile for trying the site." }).returning();
  await db.insert(s.creatorRate).values({ creatorId: c!.id, minRupees: min, maxRupees: max });
  await db.insert(s.socialAccount).values({ creatorId: c!.id, platform, followers, url: `https://www.${platform}.com/example` });
  if (!premium) continue;
  const w = gender === "man" ? 38 : 71;
  await db.insert(s.creatorInsight).values({ creatorId: c!.id, data: { platforms: { [platform]: { views: Math.round(followers * 0.42), reach: followers * 3, engagement: 4.8 } }, women: w, men: 98 - w,
    ages: { "13-17": 6, "18-24": 41, "25-34": 36, "35-44": 12, "45+": 5 }, places: [{ name: city, share: 34 }, { name: "Mumbai region", share: 17 }, { name: "Dubai", share: 6 }] } });
  for (const [i, [title, brandName, collabType, color, height]] of ([["Six looks, one week", "Loom & Lane (demo)", "reel", "#8c2f39", 1000], ["Morning routine", "Chai Stop (demo)", "sponsored-post", "#c9a27c", 640], ["Store opening", null, "store-visit", "#3d4a5c", 800]] as const).entries()) {
    const data = await sharp({ create: { width: 800, height, channels: 3, background: color } }).webp().toBuffer();
    const [m] = await db.insert(s.media).values({ ownerId: userId, bytes: data }).returning();
    await db.insert(s.portfolioItem).values({ creatorId: c!.id, mediaId: m!.id, title, brandName, collabType, views: Math.round(followers * (0.9 - i * 0.2)), likes: Math.round(followers * 0.06) });
  }
}
for (const [first, name, industry, city, state, title, collabType, niche, budget] of [
  ["loom", "Loom & Lane (demo)", "Fashion and apparel", "Hyderabad", "Telangana", "Festive handloom reels", "reel", "fashion", 50000],
  ["chai", "Chai Stop (demo)", "Food and beverage", "Jaipur", "Rajasthan", "New café opening in Jaipur", "food-tasting", "food", 20000],
] as const) {
  const userId = await member(`${first}@example.com`, name, "brand");
  const [b] = await db.insert(s.brandProfile).values({ userId, handle: `${first}-demo`, name, industry, city, state, about: "This is a made-up brand for trying the site." }).returning();
  await db.insert(s.campaign).values({ brandId: b!.id, title, collabType, niche, city, state, budgetMaxRupees: budget, applyBy: inDays(20).toISOString().slice(0, 10),
    description: "This is a made-up campaign. We need three short videos over two weeks, with one round of changes each." });
}
await pool.end();
console.log("Demo data added. Try meera@example.com or loom@example.com.");

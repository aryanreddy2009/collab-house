import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db, schema as s } from "@/db";
import { POST as webhook } from "@/app/api/webhooks/razorpay/route";
import { actOnDeal, getDealFor, startDeal } from "@/lib/deals";
import { storeImage } from "@/lib/images";
import { getInsights, readInsights, saveInsights } from "@/lib/insights";
import { giveLaunchPremium, launchPlacesLeft } from "@/lib/launch";
import { withinLimit } from "@/lib/limit";
import { openDealPayment, syncOrder, syncSubscription } from "@/lib/payments";
import { creatorFilters, searchCreators } from "@/lib/search";
import type { Viewer } from "@/lib/viewer";

const SECRET_MIN = 43217, SECRET_MAX = 87653;
let creatorId: string, brandId: string, cheapId: string;
async function creator(name: string, min: number, max: number) {
  await db.insert(s.user).values({ id: name, name, email: `${name}@example.com` });
  const [c] = await db.insert(s.creatorProfile).values({ userId: name, handle: name, displayName: name, kind: "influencer", headline: "Headline", city: "Pune", state: "Maharashtra", niches: ["food"], topFollowers: 100 }).returning();
  await db.insert(s.creatorRate).values({ creatorId: c!.id, minRupees: min, maxRupees: max });
  return c!.id;
}
beforeAll(async () => {
  creatorId = await creator("priv", SECRET_MIN, SECRET_MAX);
  cheapId = await creator("cheap", 2000, 5000);
  await db.insert(s.user).values({ id: "b", name: "b", email: "b@example.com" });
  const [b] = await db.insert(s.brandProfile).values({ userId: "b", handle: "b", name: "b", industry: "Retail", city: "Pune", state: "Maharashtra" }).returning();
  brandId = b!.id;
  await db.insert(s.payoutAccount).values({ creatorId, razorpayAccountId: "acc_12345678" });
});
afterEach(() => vi.unstubAllGlobals());
const names = async (q: object, brand = true) => (await searchCreators(creatorFilters.parse(q), brand)).rows.map((r) => r.handle).sort();

describe("creator insights", () => {
  const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
  const read = (o: Record<string, string>) => readInsights(form(o), ["instagram"]);
  const person = (o: object) => ({ acceptedTerms: true, creator: null, brand: null, ...o }) as unknown as Viewer;

  it("reads what was filled in and leaves the rest out", () => {
    expect(read({ views_instagram: "31,700", engagement_instagram: "4.56%", views_youtube: "9", women: "0", "age_18-24": "61", place_0: "Pune", share_0: "20", place_1: "Mumbai", share_1: "35" }).data)
      .toEqual({ platforms: { instagram: { views: 31700, engagement: 4.6 } }, women: 0, ages: { "18-24": 61 }, places: [{ name: "Mumbai", share: 35 }, { name: "Pune", share: 20 }] });
    expect(read({}).data).toBeNull();
  });
  it("refuses figures that cannot be true", () => {
    for (const bad of [{ women: "60", men: "60" }, { women: "101" }, { "age_18-24": "80", "age_25-34": "80" }, { views_instagram: "-5" }, { views_instagram: "1.5" }, { reach_instagram: "9999999999" }, { place_0: "Pune" }, { share_0: "20" }, { place_0: "Pune", share_0: "70", place_1: "Mumbai", share_1: "70" }])
      expect(read(bad as unknown as Record<string, string>).error, JSON.stringify(bad)).toBeTruthy();
  });
  it("shows them only to brands and to the creator", async () => {
    await saveInsights(creatorId, read({ views_instagram: "31700" }).data!);
    const see = (v: Viewer | null) => getInsights(v, creatorId);
    expect((await see(person({ brand: { id: brandId } })))?.data?.platforms.instagram?.views).toBe(31700);
    expect((await see(person({ creator: { id: creatorId } })))?.data).toBeTruthy();
    expect(await see(null)).toBeNull();
    expect(await see(person({}))).toBeNull();
    expect(await see(person({ creator: { id: cheapId } }))).toBeNull();
    expect(await see(person({ brand: { id: brandId }, acceptedTerms: false }))).toBeNull();
    await saveInsights(creatorId, null);
    expect((await see(person({ brand: { id: brandId } })))?.data).toBeNull();
  });
});

describe("private asking range", () => {
  it("lists who fits the budget", async () => {
    expect(await names({ budget: "50000" })).toEqual(["cheap", "priv"]);
    expect(await names({ budget: "25000" })).toEqual(["cheap"]);
  });
  it("never returns the price, in any field", async () => {
    const out = JSON.stringify(await searchCreators(creatorFilters.parse({ budget: "50000" }), true));
    expect(out).not.toMatch(/43217|87653|rupees|rate/i);
  });
  it("ignores budgets that are not on the list, so the price cannot be homed in on", async () => {
    expect(await names({ budget: "43217" })).toEqual(["cheap", "priv"]);
    expect(await names({ budget: "43216" })).toEqual(["cheap", "priv"]);
  });
  it("has budgets above 10 lakh", async () => {
    const id = await creator("star", 20_00_000, 90_00_000);
    expect(await names({ budget: "1000000" })).not.toContain("star");
    expect(await names({ budget: "2500000" })).toContain("star");
    expect(await names({})).toContain("star");
    await db.delete(s.creatorProfile).where(eq(s.creatorProfile.id, id));
  });
  it("ignores the budget filter for people who are not brands", async () => {
    expect(await names({ budget: "10000" }, false)).toEqual(["cheap", "priv"]);
  });
  it("treats search text as text, not as a pattern or SQL", async () => {
    expect(await names({ q: "%" })).toEqual([]);
    expect(await names({ q: "'; drop table creator_rate; --" })).toEqual([]);
  });
});

const offer = (amountPaise: number, to = creatorId, brandCoversCommission = false) => startDeal({ creatorId: to, brandId, collabType: "reel", title: "T", brief: "B", amountPaise, brandCoversCommission }, "brand");
describe("deals", () => {
  it("hides a deal from everyone who is not part of it", async () => {
    const d = (await offer(50_000_00))!;
    const as = (c: string | null, b: string | null) => ({ creator: c && { id: c }, brand: b && { id: b } }) as unknown as Viewer;
    expect((await getDealFor(as(creatorId, null), d.id))?.side).toBe("creator");
    expect((await getDealFor(as(null, brandId), d.id))?.side).toBe("brand");
    expect(await getDealFor(as(cheapId, null), d.id)).toBeNull();
    expect(await getDealFor(as(creatorId, null), "not-an-id")).toBeNull();
  });
  it("refuses to accept a price that changed", async () => {
    const d = (await offer(50_000_00))!;
    expect((await actOnDeal(d.id, "creator", "accept", { expectedPaise: 60_000_00 })).error).toBeTruthy();
    expect(await actOnDeal(d.id, "creator", "accept", { expectedPaise: 50_000_00 })).toEqual({});
  });
  it("lets only one of two simultaneous answers win", async () => {
    const d = (await offer(50_000_00))!;
    const r = await Promise.all([actOnDeal(d.id, "creator", "accept", { expectedPaise: 50_000_00 }), actOnDeal(d.id, "creator", "decline")]);
    expect(r.filter((x) => x.error)).toHaveLength(1);
  });
});

describe("payments", () => {
  const razorpay = (routes: Record<string, unknown>) => {
    const calls: { url: string; body: Record<string, unknown> | null }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : null });
      const hit = Object.entries(routes).find(([k]) => url.endsWith(k));
      return hit ? Response.json(hit[1]) : new Response("{}", { status: 404 });
    });
    return calls;
  };
  const agreed = async (cover: boolean) => { const d = (await offer(50_000_00, creatorId, cover))!; await actOnDeal(d.id, "creator", "accept", { expectedPaise: 50_000_00 }); return d.id; };
  const status = async (id: string) => (await db.select().from(s.deal).where(eq(s.deal.id, id)))[0]!.status;

  it("charges the brand 299 extra and sends the creator 95%", async () => {
    const id = await agreed(false), calls = razorpay({ "/orders": { id: "order_a" } });
    expect(await openDealPayment(id)).toEqual({ orderId: "order_a", amountPaise: 50_299_00 });
    expect(calls[0]!.body).toMatchObject({ amount: 50_299_00, transfers: [{ account: "acc_12345678", amount: 47_500_00 }] });
    await openDealPayment(id);
    expect(calls).toHaveLength(1); // a second click reuses the order
  });
  it("sends the creator the full amount when the brand covers the 5%", async () => {
    const id = await agreed(true), calls = razorpay({ "/orders": { id: "order_b" } });
    await openDealPayment(id);
    expect(calls[0]!.body).toMatchObject({ amount: 52_799_00, transfers: [{ amount: 50_000_00 }] });
  });
  it("marks a deal paid only when Razorpay says so, and only once", async () => {
    const id = await agreed(false);
    razorpay({ "/orders": { id: "order_c" } }); await openDealPayment(id);
    razorpay({ "/orders/order_c": { status: "attempted", amount_paid: 0 } }); await syncOrder("order_c");
    expect(await status(id)).toBe("accepted");
    razorpay({ "/orders/order_c": { status: "paid", amount_paid: 100 }, "/orders/order_c/payments": { items: [] } }); await syncOrder("order_c");
    expect(await status(id)).toBe("accepted");
    razorpay({ "/orders/order_c": { status: "paid", amount_paid: 50_299_00 }, "/orders/order_c/payments": { items: [{ id: "pay_1", status: "captured" }] } });
    await Promise.all([syncOrder("order_c"), syncOrder("order_c")]);
    expect(await status(id)).toBe("paid");
    expect((await db.select().from(s.dealEvent).where(eq(s.dealEvent.dealId, id))).filter((e) => e.type === "paid")).toHaveLength(1);
  });
  it("refuses a webhook without a valid signature", async () => {
    const body = JSON.stringify({ payload: { order: { entity: { id: "order_unknown" } } } });
    const send = (sig?: string) => webhook(new Request("http://localhost/", { method: "POST", body, headers: sig ? { "x-razorpay-signature": sig } : {} }));
    expect((await send()).status).toBe(400); expect((await send("0".repeat(64))).status).toBe(400);
    expect((await send(createHmac("sha256", "hook").update(body).digest("hex"))).status).toBe(200);
  });
  it("turns Premium on for the paid month only", async () => {
    await db.insert(s.premiumSubscription).values({ id: "sub_1", creatorId, status: "created" });
    const until = Math.floor(Date.now() / 1000) + 86400 * 30;
    const premium = async () => (await db.select().from(s.creatorProfile).where(eq(s.creatorProfile.id, creatorId)))[0]!.premiumUntil;
    razorpay({ "/subscriptions/sub_1": { id: "sub_1", status: "authenticated", current_end: null, paid_count: 0 } }); await syncSubscription("sub_1");
    expect(await premium()).toBeNull();
    razorpay({ "/subscriptions/sub_1": { id: "sub_1", status: "active", current_end: until, paid_count: 1 } }); await syncSubscription("sub_1");
    expect((await premium())!.getTime()).toBe(until * 1000);
  });
});

describe("launch offer", () => {
  const premium = async (id: string) => (await db.select().from(s.creatorProfile).where(eq(s.creatorProfile.id, id)))[0]!.premiumUntil;
  it("fixes the 3% rate on acceptance and refuses if the commission changed since the page was opened", async () => {
    const id = await creator("early", 2000, 5000);
    await db.transaction((tx) => giveLaunchPremium(tx, id));
    const d = (await offer(50_000_00, id))!;
    expect((await actOnDeal(d.id, "creator", "accept", { expectedPaise: 50_000_00, expectedCommissionPaise: 2500_00 })).error).toBeTruthy();
    expect(await actOnDeal(d.id, "creator", "accept", { expectedPaise: 50_000_00, expectedCommissionPaise: 1500_00 })).toEqual({});
    await db.update(s.creatorProfile).set({ premiumUntil: null }).where(eq(s.creatorProfile.id, id));
    expect((await db.select().from(s.deal).where(eq(s.deal.id, d.id)))[0]!.commissionPaise).toBe(1500_00);
  });
  it("lasts three months, and a payment update does not cut it short", async () => {
    const id = await creator("early2", 2000, 5000);
    await db.transaction((tx) => giveLaunchPremium(tx, id));
    const until = (await premium(id))!, days = (until.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(88); expect(days).toBeLessThan(93);
    await db.insert(s.premiumSubscription).values({ id: "sub_2", creatorId: id, status: "created" });
    vi.stubGlobal("fetch", async () => Response.json({ id: "sub_2", status: "cancelled", current_end: null, paid_count: 0 }));
    await syncSubscription("sub_2");
    expect(await premium(id)).toEqual(until);
  });
  it("gives the last place to only one of two people, then stops", async () => {
    await db.insert(s.launchPremium).values(Array.from({ length: (await launchPlacesLeft()) - 1 }, () => ({ until: new Date() })));
    const ids = await Promise.all([creator("last1", 2000, 5000), creator("last2", 2000, 5000)]);
    await Promise.all(ids.map((id) => db.transaction((tx) => giveLaunchPremium(tx, id))));
    expect((await Promise.all(ids.map(premium))).filter(Boolean)).toHaveLength(1);
    expect(await launchPlacesLeft()).toBe(0);
  });
});

describe("safety", () => {
  it("counts uses and stops at the limit", async () => {
    const r = []; for (let i = 0; i < 4; i++) r.push(await withinLimit("k", 3, 60));
    expect(r).toEqual([true, true, true, false]);
  });
  it("refuses files that only pretend to be images", async () => {
    expect((await storeImage("b", new File(["<svg onload=alert(1)>"], "x.png", { type: "image/png" }))).error).toBeTruthy();
    expect((await storeImage("b", new File(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>'], "x.png"))).error).toBeTruthy();
  });
});

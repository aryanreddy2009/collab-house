import { describe, expect, it } from "vitest";
import { allowedActions, canPay, settle, type DealStatus, type Side } from "@/lib/deal-logic";
const deal = (status: DealStatus, over = {}) => ({ status, lastOfferBy: "brand" as Side, amountPaise: 50_000_00, brandCoversCommission: false, razorpayOrderId: null, ...over });

describe("fees", () => {
  const at = (rupees: number, brandCoversCommission = false) => settle({ amountPaise: rupees * 100, brandCoversCommission });
  it("charges nothing up to 1,500 rupees", () => {
    expect(at(1500)).toMatchObject({ commissionPaise: 0, platformFeePaise: 0, brandPaysPaise: 1500_00, creatorGetsPaise: 1500_00 });
    expect(at(1500, true)).toMatchObject({ brandPaysPaise: 1500_00, creatorGetsPaise: 1500_00 });
  });
  it("charges the brand 299 and the creator 5% above 1,500", () => {
    expect(at(1501)).toMatchObject({ platformFeePaise: 299_00, commissionPaise: 75_05 });
    expect(at(50_000)).toMatchObject({ brandPaysPaise: 50_299_00, creatorGetsPaise: 47_500_00 });
  });
  it("moves the 5% to the brand when the brand covers it", () => {
    expect(at(50_000, true)).toMatchObject({ brandPaysPaise: 52_799_00, creatorGetsPaise: 50_000_00 });
  });
  it("keeps the fees that were fixed when the deal was agreed", () => {
    expect(settle({ amountPaise: 50_000_00, brandCoversCommission: false, commissionPaise: 100, platformFeePaise: 200 })).toMatchObject({ brandPaysPaise: 50_002_00, creatorGetsPaise: 49_999_00 });
  });
});
describe("who can do what", () => {
  it("never lets a side accept its own offer", () => {
    expect(allowedActions(deal("offered"), "brand")).not.toContain("accept");
    expect(allowedActions(deal("offered"), "creator")).toEqual(["accept", "counter", "decline"]);
  });
  it("never lets a creator put the commission on the brand", () => {
    for (const s of ["offered", "accepted", "paid"] as const) expect(allowedActions(deal(s), "creator")).not.toContain("cover");
  });
  it("lets the brand cover the commission only before checkout opens, and once", () => {
    expect(allowedActions(deal("accepted"), "brand")).toContain("cover");
    expect(allowedActions(deal("accepted", { razorpayOrderId: "o" }), "brand")).not.toContain("cover");
    expect(allowedActions(deal("accepted", { brandCoversCommission: true }), "brand")).not.toContain("cover");
    expect(allowedActions(deal("accepted", { amountPaise: 1500_00 }), "brand")).not.toContain("cover");
  });
  it("needs payment before delivery, except for barter", () => {
    expect(allowedActions(deal("accepted"), "creator")).not.toContain("deliver");
    expect(allowedActions(deal("paid"), "creator")).toEqual(["deliver"]);
    expect(allowedActions(deal("accepted", { amountPaise: 0 }), "creator")).toContain("deliver");
  });
  it("offers nothing on a finished deal, and only the brand pays", () => {
    for (const s of ["completed", "declined", "cancelled"] as const) for (const side of ["creator", "brand"] as const) expect(allowedActions(deal(s), side)).toEqual([]);
    expect(canPay(deal("accepted"), "brand")).toBe(true); expect(canPay(deal("accepted"), "creator")).toBe(false); expect(canPay(deal("paid"), "brand")).toBe(false);
  });
});

import { BRAND_FEE, COMMISSION_PERCENT, NO_COMMISSION_RUPEES, PREMIUM_COMMISSION_PERCENT } from "./config";

export type Side = "creator" | "brand";
export type DealStatus = "offered" | "accepted" | "paid" | "delivered" | "completed" | "declined" | "cancelled";
export type DealAction = "counter" | "accept" | "decline" | "cancel" | "deliver" | "complete" | "cover";

type DealState = { status: DealStatus; lastOfferBy: Side; amountPaise: number; brandCoversCommission: boolean; razorpayOrderId: string | null };

/** What this side may do to the deal right now. Every server action checks this list. */
export function allowedActions(deal: DealState, side: Side): DealAction[] {
  const free = deal.amountPaise === 0;
  // The brand may take on the creator's commission until checkout opens. It cannot take that promise back.
  const cover: DealAction[] = side === "brand" && !deal.brandCoversCommission && !deal.razorpayOrderId && hasCommission(deal.amountPaise) ? ["cover"] : [];
  switch (deal.status) {
    case "offered":
      return deal.lastOfferBy === side ? ["cancel", ...cover] : ["accept", "counter", "decline", ...cover];
    case "accepted":
      // A barter deal has nothing to pay, so work can start as soon as it is agreed.
      if (free) return side === "creator" ? ["deliver", "cancel"] : ["cancel"];
      return ["cancel", ...cover];
    case "paid":
      return side === "creator" ? ["deliver"] : [];
    case "delivered":
      return side === "brand" ? ["complete"] : [];
    default:
      return [];
  }
}

export const canPay = (deal: DealState, side: Side) =>
  side === "brand" && deal.status === "accepted" && deal.amountPaise > 0;

export const hasCommission = (amountPaise: number) => amountPaise > NO_COMMISSION_RUPEES * 100;
export const commissionPercent = (premium: boolean) => (premium ? PREMIUM_COMMISSION_PERCENT : COMMISSION_PERCENT);

/** Our two fees on a deal of this size. A barter deal has no payment and no fees. */
export const feesFor = (amountPaise: number, premium: boolean) => ({
  commissionPaise: hasCommission(amountPaise) ? Math.round((amountPaise * commissionPercent(premium)) / 100) : 0,
  platformFeePaise: amountPaise === 0 ? 0
    : Math.min(BRAND_FEE.maxRupees * 100, Math.max(BRAND_FEE.minRupees * 100, Math.round((amountPaise * BRAND_FEE.percent) / 100))),
});

/** Who pays and receives what. Uses the fees fixed on the deal once it is agreed, and today's fees before that. */
export function settle(d: { premium: boolean; amountPaise: number; brandCoversCommission: boolean; commissionPaise?: number | null; platformFeePaise?: number | null }) {
  const now = feesFor(d.amountPaise, d.premium);
  const commissionPaise = d.commissionPaise ?? now.commissionPaise;
  const platformFeePaise = d.platformFeePaise ?? now.platformFeePaise;
  return {
    commissionPaise,
    platformFeePaise,
    /** The rate behind the commission above, which for an agreed deal is the one it was agreed at. */
    percent: d.amountPaise ? Math.round((commissionPaise / d.amountPaise) * 100) : 0,
    brandPaysPaise: d.amountPaise + platformFeePaise + (d.brandCoversCommission ? commissionPaise : 0),
    creatorGetsPaise: d.amountPaise - (d.brandCoversCommission ? 0 : commissionPaise),
  };
}

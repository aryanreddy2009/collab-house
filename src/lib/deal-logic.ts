import { BRAND_FEE_RUPEES, COMMISSION_PERCENT, FREE_DEAL_RUPEES } from "./config";

export type Side = "creator" | "brand";
export type DealStatus = "offered" | "accepted" | "paid" | "delivered" | "completed" | "declined" | "cancelled";
export type DealAction = "counter" | "accept" | "decline" | "cancel" | "deliver" | "complete" | "cover";

type DealState = { status: DealStatus; lastOfferBy: Side; amountPaise: number; brandCoversCommission: boolean; razorpayOrderId: string | null };

/** What this side may do to the deal right now. Every server action checks this list. */
export function allowedActions(deal: DealState, side: Side): DealAction[] {
  const free = deal.amountPaise === 0;
  // The brand may take on the creator's commission until checkout opens. It cannot take that promise back.
  const cover: DealAction[] = side === "brand" && !deal.brandCoversCommission && !deal.razorpayOrderId && hasFees(deal.amountPaise) ? ["cover"] : [];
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

export const hasFees = (amountPaise: number) => amountPaise > FREE_DEAL_RUPEES * 100;

/** Our two fees on a deal of this size. */
export const feesFor = (amountPaise: number) => ({
  commissionPaise: hasFees(amountPaise) ? Math.round((amountPaise * COMMISSION_PERCENT) / 100) : 0,
  platformFeePaise: hasFees(amountPaise) ? BRAND_FEE_RUPEES * 100 : 0,
});

/** Who pays and receives what. Uses the fees fixed on the deal once it is agreed, and today's fees before that. */
export function settle(d: { amountPaise: number; brandCoversCommission: boolean; commissionPaise?: number | null; platformFeePaise?: number | null }) {
  const now = feesFor(d.amountPaise);
  const commissionPaise = d.commissionPaise ?? now.commissionPaise;
  const platformFeePaise = d.platformFeePaise ?? now.platformFeePaise;
  return {
    commissionPaise,
    platformFeePaise,
    brandPaysPaise: d.amountPaise + platformFeePaise + (d.brandCoversCommission ? commissionPaise : 0),
    creatorGetsPaise: d.amountPaise - (d.brandCoversCommission ? 0 : commissionPaise),
  };
}

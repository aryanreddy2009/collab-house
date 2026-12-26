import type { DealStatus, Side } from "@/lib/deal-logic";

/** Where a deal stands, in the words that matter to the person reading. */
export function statusText(d: { status: DealStatus; lastOfferBy: Side; amountPaise: number }, me: Side) {
  switch (d.status) {
    case "offered": return d.lastOfferBy === me ? "Waiting for their answer" : "Waiting for your answer";
    case "accepted": return d.amountPaise === 0 ? "Agreed, work can start" : me === "brand" ? "Agreed, ready for you to pay" : "Agreed, waiting for the brand to pay";
    case "paid": return me === "creator" ? "Paid, work can start" : "Paid, work in progress";
    case "delivered": return me === "brand" ? "Delivered, waiting for you to confirm" : "Delivered, waiting for the brand";
    case "completed": return "Completed";
    case "declined": return "Declined";
    case "cancelled": return "Cancelled";
  }
}

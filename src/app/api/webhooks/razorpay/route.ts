import { env } from "@/lib/env";
import { syncOrder, syncSubscription, validSignature } from "@/lib/payments";

type Event = { payload?: { order?: { entity?: { id?: string } }; payment?: { entity?: { order_id?: string } }; subscription?: { entity?: { id?: string } } } };

/** Razorpay calls this after a payment. The event only tells us what to look up; the facts are fetched from Razorpay. */
export async function POST(req: Request) {
  if (!env.razorpay) return new Response("Not set up", { status: 503 });
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-razorpay-signature"), env.razorpay.webhookSecret))
    return new Response("Bad signature", { status: 400 });
  const { payload } = JSON.parse(raw) as Event;
  const orderId = payload?.order?.entity?.id ?? payload?.payment?.entity?.order_id;
  const subscriptionId = payload?.subscription?.entity?.id;
  // An error here becomes a 500, and Razorpay then sends the event again later.
  if (orderId) await syncOrder(orderId);
  if (subscriptionId) await syncSubscription(subscriptionId);
  return new Response("ok");
}

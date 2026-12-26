import type { Metadata } from "next";
import Link from "next/link";
import { Legal } from "@/components/legal";
export const metadata: Metadata = { title: "Refunds and cancellation" };
export default function Refunds() {
  return <Legal title="Refunds and cancellation">
    <h2>Deals</h2><p>Either side can cancel a deal free of charge until the brand pays. After payment, the creator’s share goes to the creator, so a refund of the deal amount has to be agreed with, and paid by, the creator. We cannot refund it for them.</p>
    <p>Our platform fee and commission pay for introducing you and taking the payment. They are not refunded when a creator or brand does not keep to a deal.</p>
    <h2>Payment mistakes</h2><p>If you were charged twice, or charged for a deal that does not show as paid, <Link href="/contact">contact us</Link> with the payment reference. We will check it with Razorpay and return any amount taken in error to the way you paid.</p>
    <h2>Creator Premium</h2><p>You can stop Premium at any time on the <Link href="/premium">Premium page</Link>. It then does not renew, and stays on until the month you paid for ends. We do not refund part of a month.</p>
    <p>Nothing here limits a refund that the law gives you.</p></Legal>;
}

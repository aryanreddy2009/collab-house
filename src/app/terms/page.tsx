import type { Metadata } from "next";
import Link from "next/link";
import { Legal } from "@/components/legal";
import { BRAND_FEE, COMMISSION_PERCENT, LAUNCH_OFFER, NO_COMMISSION_RUPEES, PREMIUM_COMMISSION_PERCENT, PREMIUM_RUPEES, SITE_NAME } from "@/lib/config";
import { env } from "@/lib/env";
import { rupees } from "@/lib/format";

export const metadata: Metadata = { title: "Terms" };
export default function Terms() {
  return <Legal title="Terms and agreement">
    <div className="note stack" style={{ marginTop: "1.5rem" }}><h2 style={{ marginTop: 0 }}>The most important part</h2>
      <p><strong>{SITE_NAME} is only a platform that connects creators and brands.</strong> We are not a party to any deal, and we are not an agent, employer, agency, escrow service or guarantor for either side.</p>
      <p><strong>If a brand does not pay, or a creator does not pay or does not do the work, we cannot help you recover it.</strong> We do not pay in their place, refund the deal amount, finish the work or take legal action for you. That is between the two of you.</p>
      <p>For our part we charge a commission and a platform fee, set out in section 4.</p></div>
    <h2>1. Who we are and who can join</h2>
    <p>{SITE_NAME} is run by {env.operatorName || "the operator named on our contact page"} (“we”). By using an account you agree to these terms. You must be 18 or over and able to enter a contract. If you act for a company, you confirm that you are allowed to bind it.</p>
    <h2>2. What we do</h2>
    <p>We let creators publish profiles, let brands publish campaigns, and give both a place to talk, agree a price and pay. We are an intermediary. Members write their own profiles, follower counts, briefs and messages, and we do not promise that they are true. A “Verified” label means only that we checked, at one point in time, that an account or business appeared to belong to that member. A “Featured” label means that the creator has Premium, paid for or free under our launch offer. Neither is a recommendation.</p>
    <h2>3. Deals are between creator and brand</h2>
    <ul><li>When one side accepts the other’s offer, the two of you have an agreement with each other. We are not part of it.</li>
      <li>Agree the details in writing before you accept: the work, dates, approvals, how the work may be used, and what happens if plans change.</li>
      <li>Check who you are dealing with. Do not start work or send money until you are comfortable.</li>
      <li>Disputes about quality, delay, payment or rights are for the two of you to settle. We may share the deal’s record with both sides, but we do not judge disputes.</li>
      <li>If you deal or pay outside the site, we have no record of it and no part in it.</li></ul>
    <h2>4. Our fees</h2>
    <ul><li><strong>Platform fee, paid by the brand:</strong> {BRAND_FEE.percent}% of the deal amount, at least {rupees(BRAND_FEE.minRupees)} and at most {rupees(BRAND_FEE.maxRupees)}, on top of every paid deal. Barter deals with no payment have no fee.</li>
      <li><strong>Commission, paid by the creator:</strong> nothing on deals up to {rupees(NO_COMMISSION_RUPEES)}. Above that, {COMMISSION_PERCENT}% of the whole deal amount, or {PREMIUM_COMMISSION_PERCENT}% if the creator has Premium when the deal is accepted. It is taken from the creator’s payout.</li>
      <li><strong>The brand can choose to pay the commission instead.</strong> The creator then receives the full deal amount. A brand cannot withdraw that choice once made.</li>
      <li><strong>Creator Premium:</strong> {rupees(PREMIUM_RUPEES)} a month, repeating until the creator stops it.</li>
      <li><strong>Launch offer:</strong> the first {LAUNCH_OFFER.creators} creators to set up a profile get Premium free for {LAUNCH_OFFER.months} months from that day. It then stops on its own. We charge for Premium only if the creator chooses to buy it. A place cannot be passed on, exchanged for money or used twice.</li></ul>
    <p>The amounts are shown before you accept or pay, and are fixed for a deal when it is accepted. You are responsible for your own taxes. Where the law requires us or our payment partner to collect or deduct tax, that will be done. See <Link href="/refunds">refunds and cancellation</Link>.</p>
    <h2>5. How online payment works</h2>
    <p>Payments are handled by Razorpay under its own terms. Razorpay sends the creator’s share to the creator’s Razorpay account and our fees to us. <strong>This is not escrow:</strong> the creator’s share is not held until the work is finished. Payouts can be delayed or refused by Razorpay or a bank, for example during identity checks, and we do not control that.</p>
    <h2>6. Private asking ranges</h2>
    <p>A creator’s asking range is not shown to other members. It decides which budget searches the creator appears in, so a brand can tell that a creator’s lowest price falls within the budget it searched. A price that a creator types into an offer, application or message is visible to that brand.</p>
    <h2>7. Rules for everyone</h2>
    <ul><li>Give true information, and use only names, photos and accounts that are yours or that you may use.</li>
      <li>Do not harass, threaten, cheat, discriminate, send spam, or ask for sexual content or services.</li>
      <li>Do not promote anything illegal, or anything that Indian advertising rules forbid.</li>
      <li>Do not involve anyone under 18 through this site.</li>
      <li>Do not copy member data in bulk, probe for private prices, or try to get past our security.</li></ul>
    <h2>8. Advertising must be labelled</h2>
    <p>Creators and brands must make paid content clear to viewers, as the Consumer Protection Act, 2019 and the Advertising Standards Council of India (ASCI) guidelines require. That includes free products, stays and barter deals. Honest claims and proper labels are the duty of the creator and the brand, not ours.</p>
    <h2>9. Your content</h2>
    <p>You keep the rights to what you upload. You allow us to store, resize and show it so that the site can work. Rights in work made for a deal are whatever the creator and brand agree between them.</p>
    <h2>10. Suspension and leaving</h2>
    <p>You can delete your account in Settings. We may hide content or suspend an account that breaks these terms, puts others at risk, or where the law requires it. Agreements you have already made with other members continue.</p>
    <h2>11. Limits of our responsibility</h2>
    <p>The site is provided as it is, and we do not promise that it will always be available or that you will find work or a suitable creator. As far as the law allows, we are not responsible for what members do or fail to do, for unpaid or unfinished deals, or for indirect losses such as lost profit. As far as the law allows, our total responsibility to you is limited to the fees you paid us in the three months before the claim. Nothing here removes rights that the law does not allow to be removed, including your rights as a consumer.</p>
    <h2>12. Complaints, law and changes</h2>
    <p>Our <Link href="/contact">contact page</Link> says how to complain and who handles it. Indian law applies, and Indian courts have jurisdiction. If we change these terms, we will ask you to accept the new version before you carry on. Fees for a deal that is already accepted will not change.</p>
  </Legal>;
}

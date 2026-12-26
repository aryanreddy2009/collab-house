import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { stopPremium } from "@/app/actions/creator";
import { BuyPremium } from "@/components/checkout";
import { Form } from "@/components/form";
import { db, schema } from "@/db";
import { COMMISSION_PERCENT, FREE, LAUNCH_OFFER, NO_COMMISSION_RUPEES, PREMIUM, PREMIUM_COMMISSION_PERCENT, PREMIUM_RUPEES, SITE_NAME } from "@/lib/config";
import { day, rupees } from "@/lib/format";
import { launchPlacesLeft } from "@/lib/launch";
import { getViewer, isPremium } from "@/lib/viewer";

export const metadata: Metadata = { title: "Creator Premium" };
const ROWS = [
  ["Profile, offers and online deals", "Yes", "Yes"], ["Private asking range", "Yes", "Yes"],
  ["Listed first in search, with a Featured label", "No", "Yes"], ["Shown on the home page, in turn with other Premium creators", "No", "Yes"],
  ["Campaign applications", `${FREE.applicationsPerMonth} a month`, "No monthly limit"], ["Work shown on your profile", `${FREE.portfolioItems} items`, `${PREMIUM.portfolioItems} items`],
  [`Commission on deals above ${rupees(NO_COMMISSION_RUPEES)}`, `${COMMISSION_PERCENT}%`, `${PREMIUM_COMMISSION_PERCENT}%`],
  ["Profile views and saves", "No", "Yes"],
];
export default async function Premium() {
  const v = await getViewer();
  const c = v?.creator, on = c && isPremium(c);
  const { launchPremium, premiumSubscription: s } = schema;
  const subs = c ? await db.select().from(s).where(eq(s.creatorId, c.id)).orderBy(desc(s.createdAt)) : [];
  const renewing = subs.some((x) => ["active", "pending", "authenticated"].includes(x.status) && !x.stopping);
  const [gift] = c ? await db.select().from(launchPremium).where(eq(launchPremium.creatorId, c.id)) : [];
  const free = on && gift?.until.getTime() === c.premiumUntil!.getTime();
  const places = v ? 0 : await launchPlacesLeft();
  return (
    <main id="main" className="narrow stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <h1>Creator Premium</h1><p>{rupees(PREMIUM_RUPEES)} a month for creators who want to be seen first. Brands never pay for an account.</p>
      {places > 0 && <p className="note">The first {LAUNCH_OFFER.creators} creators to join get {LAUNCH_OFFER.months} months of Premium free. It then stops on its own, and you pay only if you choose to carry on. {places === 1 ? "1 place is" : `${places} places are`} left.</p>}
      <div className="scroll"><table><thead><tr><th scope="col">What you get</th><th scope="col">Free</th><th scope="col">Premium</th></tr></thead><tbody>{ROWS.map(([a, b, d]) => <tr key={a}><td>{a}</td><td>{b}</td><td>{d}</td></tr>)}</tbody></table></div>
      {on ? <div className="note stack"><p>{free ? "Your free Premium is on until " : "Premium is on until "}{day(c.premiumUntil!)}{free ? ". It then stops on its own, and you are not charged. You can buy Premium here after that." : renewing ? " and renews on its own." : ". It will not renew."}</p>{renewing && <Form action={stopPremium} submit="Stop renewing" tone="plain" />}</div>
        : c ? <BuyPremium label={`Get Premium for ${rupees(PREMIUM_RUPEES)} a month`} siteName={SITE_NAME} />
          : v ? <p className="note">Premium is for creator accounts.</p> : <p><Link className="btn" href="/login?new=1&as=creator">Join as a creator</Link></p>}
      <p className="small soft">If you buy Premium, payments repeat every month until you stop them, which you can do here at any time. You keep Premium until the month you paid for ends. Premium makes you easier to find; it does not promise offers or income. See <Link href="/refunds">refunds and cancellation</Link>.</p>
    </main>
  );
}

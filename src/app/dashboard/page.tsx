import { and, desc, eq, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { requestPayout } from "@/app/actions/creator";
import { Form } from "@/components/form";
import { CreatorCard, Empty } from "@/components/ui";
import { db, schema } from "@/db";
import { COLLAB_TYPES, label } from "@/lib/catalogue";
import { day, paise } from "@/lib/format";
import { publicCreator } from "@/lib/search";
import { isPremium, requireMember } from "@/lib/viewer";
import { statusText } from "@/components/deal-status";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const v = await requireMember();
  const { deal, creatorProfile, brandProfile, campaign, savedCreator, payoutAccount, profileView } = schema;
  const side = v.creator ? "creator" as const : "brand" as const;
  const deals = await db.select({ deal, creator: creatorProfile.displayName, brand: brandProfile.name }).from(deal)
    .innerJoin(creatorProfile, eq(creatorProfile.id, deal.creatorId)).innerJoin(brandProfile, eq(brandProfile.id, deal.brandId))
    .where(or(v.creator ? eq(deal.creatorId, v.creator.id) : undefined, v.brand ? eq(deal.brandId, v.brand.id) : undefined))
    .orderBy(desc(deal.updatedAt)).limit(100);
  return (
    <main id="main" className="wrap">
      <div className="row between"><h1>{v.creator?.displayName ?? v.brand?.name}</h1><div className="row">
        <Link className="btn plain" href="/profile">Edit profile</Link>{v.creator && <Link className="btn" href="/portfolio">Edit portfolio</Link>}{v.brand && <Link className="btn" href="/campaigns/new">Post a campaign</Link>}</div></div>
      {v.creator && <CreatorBits />}
      <section className="section stack"><h2>Deals</h2>
        {deals.length ? <ul className="lines">{deals.map(({ deal: d, creator, brand }) => <li key={d.id} className="row between" style={{ alignItems: "flex-start" }}>
          <div style={{ flex: "1 1 18rem" }}><h3><Link href={`/deals/${d.id}`}>{d.title}</Link></h3><p className="small soft">{side === "creator" ? brand : creator}, {label(COLLAB_TYPES, d.collabType).toLowerCase()}, updated {day(d.updatedAt)}</p></div>
          <div><p className="num">{d.amountPaise ? paise(d.amountPaise) : "Barter"}</p><p className="small">{statusText(d, side)}</p></div></li>)}</ul>
          : <Empty title="No deals yet">{v.creator ? <>Offers from brands will appear here. You can also <Link href="/campaigns">apply to a campaign</Link>.</> : <><Link href="/creators">Find a creator</Link> and send an offer, or post a campaign and let creators come to you.</>}</Empty>}
      </section>
      {v.brand && <BrandBits brandId={v.brand.id} />}
    </main>
  );

  async function CreatorBits() {
    const c = v.creator!;
    const premium = isPremium(c);
    const [[p], [n]] = await Promise.all([
      db.select().from(payoutAccount).where(eq(payoutAccount.creatorId, c.id)),
      db.select({
        views: sql<number>`(select coalesce(sum(${profileView.views}), 0)::int from ${profileView} where ${profileView.creatorId} = ${c.id} and ${profileView.day} > current_date - 30)`,
        saves: sql<number>`(select count(*)::int from ${savedCreator} where ${savedCreator.creatorId} = ${c.id})`,
      }).from(sql`(select 1) as one`),
    ]);
    return <div className="split section">
      <div className="stack"><h2>Your profile</h2>
        {!c.published && <p className="note bad">Your profile is hidden. You can show it again in <Link href="/settings">Settings</Link>.</p>}
        {premium ? <p>{n!.views === 1 ? "1 view" : `${n!.views.toLocaleString("en-IN")} views`} in the last 30 days. Saved by {n!.saves === 1 ? "1 brand" : `${n!.saves} brands`}.</p>
          : <p>Premium shows how many people viewed your profile and how many brands saved you. <Link href="/premium">See Premium</Link></p>}
        <Link href={`/creators/${c.handle}`}>See what brands see</Link></div>
      <div className="stack"><h2>Getting paid</h2>
        {p?.razorpayAccountId ? <p>Your payout account is ready. Razorpay sends your share of each deal to your bank.</p>
          : p ? <p>We have your request and will contact you to set up your Razorpay account. Never send your bank details in a message here.</p>
            : <><p>To be paid online you need a payout account with Razorpay, our payment partner.</p><Form action={requestPayout} submit="Request a payout account" tone="plain" /></>}</div>
    </div>;
  }
  async function BrandBits({ brandId }: { brandId: string }) {
    const [mine, saved] = await Promise.all([
      db.select().from(campaign).where(eq(campaign.brandId, brandId)).orderBy(desc(campaign.createdAt)).limit(50),
      db.select(publicCreator).from(creatorProfile).innerJoin(savedCreator, and(eq(savedCreator.creatorId, creatorProfile.id), eq(savedCreator.brandId, brandId)))
        .where(eq(creatorProfile.published, true)).orderBy(desc(savedCreator.createdAt)).limit(40),
    ]);
    return <>
      <section className="section stack"><h2>Your campaigns</h2>{mine.length ? <ul className="lines">{mine.map((c) => <li key={c.id} className="row between"><Link href={`/campaigns/${c.id}`}>{c.title}</Link><span className="soft small">{c.open ? `Apply by ${day(c.applyBy)}` : "Closed"}</span></li>)}</ul> : <p>You have not posted a campaign.</p>}</section>
      <section className="section stack"><h2>Saved creators</h2>{saved.length ? <ul className="grid">{saved.map((c) => <CreatorCard c={c} key={c.id} />)}</ul> : <p>Save a creator from their profile to find them again here.</p>}</section>
    </>;
  }
}

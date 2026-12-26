import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { closeCampaign } from "@/app/actions/brand";
import { applyToCampaign } from "@/app/actions/deals";
import { Field } from "@/components/fields";
import { Form } from "@/components/form";
import { Verified } from "@/components/ui";
import { db, schema } from "@/db";
import { COLLAB_TYPES, label, NICHES } from "@/lib/catalogue";
import { FREE } from "@/lib/config";
import { applicationsThisMonth } from "@/lib/deals";
import { compact, day, paise, rupees, today } from "@/lib/format";
import { getViewer, isPremium } from "@/lib/viewer";

export default async function Campaign({ params }: PageProps<"/campaigns/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { campaign, brandProfile, deal, creatorProfile } = schema;
  const [row] = await db.select({ c: campaign, b: brandProfile }).from(campaign).innerJoin(brandProfile, eq(brandProfile.id, campaign.brandId)).where(eq(campaign.id, id));
  const v = await getViewer();
  const own = Boolean(row && v?.brand?.id === row.b.id);
  if (!row || (!row.b.published && !own)) notFound();
  const { c, b } = row;
  const isOpen = c.open && c.applyBy >= today();
  const [applied] = v?.creator ? await db.select({ id: deal.id }).from(deal).where(and(eq(deal.campaignId, id), eq(deal.creatorId, v.creator.id))) : [];
  const used = v?.creator && !isPremium(v.creator) ? await applicationsThisMonth(v.creator.id) : null;
  const applications = own ? await db.select({ id: deal.id, amount: deal.amountPaise, status: deal.status, name: creatorProfile.displayName, followers: creatorProfile.topFollowers })
    .from(deal).innerJoin(creatorProfile, eq(creatorProfile.id, deal.creatorId)).where(eq(deal.campaignId, id)).orderBy(desc(deal.createdAt)).limit(200) : [];
  return (
    <main id="main" className="wrap side">
      <div className="stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
        <h1>{c.title}</h1><p className="row" style={{ gap: ".5rem" }}><Link href={`/brands/${b.handle}`}>{b.name}</Link>{b.verified && <Verified />}</p>
        <table><tbody>
          <tr><th scope="row">Collaboration</th><td>{label(COLLAB_TYPES, c.collabType)}</td></tr><tr><th scope="row">Topic</th><td>{label(NICHES, c.niche)}</td></tr>
          <tr><th scope="row">Budget</th><td>{c.budgetMaxRupees ? `Up to ${rupees(c.budgetMaxRupees)} per creator` : "Barter"}</td></tr>
          <tr><th scope="row">Location</th><td>{[c.city, c.state].filter(Boolean).join(", ") || "Anywhere"}</td></tr>
          {c.minFollowers > 0 && <tr><th scope="row">Followers</th><td>{compact(c.minFollowers)} or more preferred</td></tr>}
          <tr><th scope="row">Apply by</th><td>{day(c.applyBy)}</td></tr></tbody></table>
        <p className="pre">{c.description}</p>
        {own && <section className="section stack"><h2>Applications</h2>{applications.length ? <ul className="lines">{applications.map((a) => <li key={a.id} className="row between"><div><Link href={`/deals/${a.id}`}>{a.name}</Link><p className="small soft">{compact(a.followers)} followers, {a.status}</p></div><span className="num">{paise(a.amount)}</span></li>)}</ul> : <p>No applications yet.</p>}</section>}
      </div>
      <aside className="panel stack">
        {own ? <><h2>Your campaign</h2><p>{isOpen ? "Creators can apply." : "This campaign is closed."}</p>{isOpen && <Form action={closeCampaign} submit="Close campaign" tone="plain"><input type="hidden" name="id" value={c.id} /></Form>}</>
          : applied ? <><h2>You have applied</h2><Link className="btn" href={`/deals/${applied.id}`}>Open the conversation</Link></>
            : !isOpen ? <><h2>Applications are closed</h2><Link href="/campaigns">See open campaigns</Link></>
              : v?.creator ? <><h2>Apply</h2>
                <Form action={applyToCampaign} submit="Send application"><input type="hidden" name="campaignId" value={c.id} />
                  <Field label="Your pitch"><textarea name="brief" required maxLength={3000} /></Field>
                  <Field label="Your price (₹)" hint="Only this price is sent to the brand. Your asking range stays private."><input name="amount" inputMode="numeric" required /></Field></Form>
                {used !== null && <p className="small soft">You have used {used} of {FREE.applicationsPerMonth} free applications this month. <Link href="/premium">Premium</Link> has no monthly limit.</p>}</>
                : <><h2>Apply</h2><p>Sign in with a creator account to apply.</p>{!v && <Link className="btn" href="/login">Sign in</Link>}</>}
      </aside>
    </main>
  );
}

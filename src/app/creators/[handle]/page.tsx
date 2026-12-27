import { and, desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { toggleSaved } from "@/app/actions/brand";
import { reportMember, sendOffer } from "@/app/actions/deals";
import { Field, Select } from "@/components/fields";
import { Form } from "@/components/form";
import { Face, Featured, Verified } from "@/components/ui";
import { db, schema } from "@/db";
import { COLLAB_TYPES, GENDERS, KINDS, label, LANGUAGES, NICHES, PLATFORMS } from "@/lib/catalogue";
import { BRAND_FEE, FREE, NO_COMMISSION_RUPEES, PREMIUM } from "@/lib/config";
import { commissionPercent } from "@/lib/deal-logic";
import { compact, rupees, today } from "@/lib/format";
import { getViewer, isPremium } from "@/lib/viewer";

const { creatorProfile: c, socialAccount, portfolioItem, savedCreator, profileView } = schema;
const load = cache(async (handle: string) => (await db.select().from(c).where(and(eq(c.handle, handle), eq(c.published, true))))[0]);

export async function generateMetadata({ params }: PageProps<"/creators/[handle]">): Promise<Metadata> {
  const p = await load((await params).handle);
  return p ? { title: p.displayName, description: p.headline } : {};
}

export default async function Creator({ params }: PageProps<"/creators/[handle]">) {
  const p = await load((await params).handle);
  if (!p) notFound();
  const v = await getViewer();
  const premium = isPremium(p);
  const [socials, work, saved] = await Promise.all([
    db.select().from(socialAccount).where(eq(socialAccount.creatorId, p.id)).orderBy(desc(socialAccount.followers)),
    db.select().from(portfolioItem).where(eq(portfolioItem.creatorId, p.id)).orderBy(desc(portfolioItem.createdAt)).limit(premium ? PREMIUM.portfolioItems : FREE.portfolioItems),
    v?.brand ? db.select().from(savedCreator).where(and(eq(savedCreator.brandId, v.brand.id), eq(savedCreator.creatorId, p.id))) : [],
  ]);
  const own = v?.creator?.id === p.id;
  if (!own) after(() => db.insert(profileView).values({ creatorId: p.id, day: today(), views: 1 })
    .onConflictDoUpdate({ target: [profileView.creatorId, profileView.day], set: { views: sql`${profileView.views} + 1` } }));

  return (
    <main id="main" className="wrap side">
      <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
        <div className="profile-head">
          <Face id={p.avatarId} name={p.displayName} />
          <div className="stack">
            <h1>{p.displayName}</h1>
            <p>{label(KINDS, p.kind)} in {p.city}, {p.state}{p.willTravel ? ". Travels for work." : ""}</p>
            <p className="soft">{p.headline}</p>
            <div className="tags">{premium && <Featured />}{p.verified && <Verified />}</div>
            <p><Link className="btn plain" href={`/creators/${p.handle}/portfolio`}>See portfolio and insights</Link></p>
          </div>
        </div>
        {p.bio && <p className="pre">{p.bio}</p>}
        {socials.length > 0 && <section className="section stack"><h2>Audience</h2>
          <table><tbody>{socials.map((s) => <tr key={s.platform}><th scope="row"><a href={s.url} rel="nofollow ugc noopener noreferrer" target="_blank">{label(PLATFORMS, s.platform)}</a></th><td className="num">{compact(s.followers)} followers</td></tr>)}</tbody></table>
          <p className="small soft">{p.verified ? "We checked that these accounts belong to this creator." : "Follower counts are given by the creator. Check the accounts before you agree a deal."}</p></section>}
        {work.length > 0 && <section className="section stack"><h2>Work</h2>
          <ul className="grid">{work.map((w) => <li key={w.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="face" src={`/media/${w.mediaId}`} alt={w.title} loading="lazy" />
            {w.link ? <a href={w.link} rel="nofollow ugc noopener noreferrer" target="_blank">{w.title}</a> : w.title}</li>)}</ul></section>}
        <section className="section stack"><h2>Open to</h2><div className="tags">{p.collabTypes.map((t) => <span className="tag" key={t}>{label(COLLAB_TYPES, t)}</span>)}</div>
          <p><span className="soft">Topics:</span> {p.niches.map((t) => label(NICHES, t)).join(", ")}</p>
          <p><span className="soft">Languages:</span> {p.languages.map((t) => label(LANGUAGES, t)).join(", ")}</p>
          {p.gender && <p><span className="soft">Gender:</span> {label(GENDERS, p.gender)}</p>}</section>
        {v && !own && <details className="section"><summary>Report this profile</summary><div style={{ marginTop: "1rem" }}>
          <Form action={reportMember} submit="Send report" tone="plain" clearOnOk><input type="hidden" name="userId" value={p.userId} /><Field label="What is wrong?"><textarea name="reason" required /></Field></Form></div></details>}
      </div>
      <aside className="panel stack">
        {own ? <><h2>This is your profile</h2><p>Brands see this page. Your asking range is not on it.</p><Link className="btn" href="/profile">Edit profile</Link><p><Link href="/portfolio">Edit portfolio</Link></p></>
          : v?.brand ? <><h2>Make an offer</h2>
            <Form action={sendOffer} submit="Send offer">
              <input type="hidden" name="creatorId" value={p.id} />
              <Field label="Collaboration"><Select name="collabType" options={COLLAB_TYPES.filter(([k]) => p.collabTypes.includes(k))} required /></Field>
              <Field label="Title"><input name="title" required maxLength={100} /></Field>
              <Field label="Brief" hint="What you need, how many pieces, and how you may use them."><textarea name="brief" required maxLength={3000} /></Field>
              <Field label="Your offer (₹)" hint="The creator can accept, decline or name another price. Barter deals can be 0."><input name="amount" inputMode="numeric" required /></Field>
              <label className="check small"><input type="checkbox" name="cover" /><span>I will pay the creator’s {commissionPercent(premium)}% commission, so they receive the full amount. Deals up to {rupees(NO_COMMISSION_RUPEES)} have none.</span></label>
              <p className="small soft">When you pay for the deal, you also pay a platform fee of {BRAND_FEE.percent}%, at least {rupees(BRAND_FEE.minRupees)} and at most {rupees(BRAND_FEE.maxRupees)}. Barter deals have no fee.</p>
              <Field label="Needed by (optional)"><input type="date" name="dueOn" min={today()} /></Field>
            </Form>
            <Form action={toggleSaved} submit={saved.length ? "Remove from saved" : "Save for later"} tone="plain" className=""><input type="hidden" name="creatorId" value={p.id} /></Form></>
            : v ? <><h2>Working with {p.displayName}</h2><p>Only brand accounts can send offers.</p></>
              : <><h2>Work with {p.displayName}</h2><p>Sign in as a brand to send an offer. It is free.</p><Link className="btn" href="/login">Sign in</Link></>}
      </aside>
    </main>
  );
}

import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { addPortfolio, removePortfolio, updateInsights } from "@/app/actions/creator";
import { Field, Select } from "@/components/fields";
import { Form } from "@/components/form";
import { db, schema } from "@/db";
import { AGE_BANDS, COLLAB_TYPES, label, PLATFORMS } from "@/lib/catalogue";
import { FREE, PREMIUM } from "@/lib/config";
import { getInsights, PLACES } from "@/lib/insights";
import { isPremium, requireCreator } from "@/lib/viewer";

export const metadata: Metadata = { title: "Edit portfolio" };
const Num = ({ name, value, hint }: { name: string; value?: number; hint?: string }) => <input name={name} inputMode="decimal" defaultValue={value} placeholder={hint} />;

export default async function EditPortfolio() {
  const v = await requireCreator(), c = v.creator, { socialAccount, portfolioItem } = schema;
  const [socials, work, insights] = await Promise.all([
    db.select().from(socialAccount).where(eq(socialAccount.creatorId, c.id)).orderBy(desc(socialAccount.followers)),
    db.select().from(portfolioItem).where(eq(portfolioItem.creatorId, c.id)).orderBy(desc(portfolioItem.createdAt)),
    getInsights(v, c.id),
  ]);
  const max = isPremium(c) ? PREMIUM.portfolioItems : FREE.portfolioItems, d = insights!.data;
  return (
    <main id="main" className="narrow stack"><h1>Edit portfolio</h1><p><Link href={`/creators/${c.handle}/portfolio`}>See your portfolio page</Link></p>
      <section className="section stack"><h2>Audience insights</h2>
        <p>Copy these from the insights or analytics screen of each app. Only signed-in brands can see them. Leave out anything you do not have.</p>
        <Form action={updateInsights} submit="Save insights">
          {socials.length ? socials.map(({ platform: p }) => <fieldset key={p}><legend>{label(PLATFORMS, p)}</legend><div className="two">
            <Field label="Average views on a post"><Num name={`views_${p}`} value={d?.platforms[p]?.views} /></Field>
            <Field label="People reached in 30 days"><Num name={`reach_${p}`} value={d?.platforms[p]?.reach} /></Field>
            <Field label="Engagement rate (%)"><Num name={`engagement_${p}`} value={d?.platforms[p]?.engagement} hint="4.5" /></Field></div></fieldset>)
            : <p className="note">Add your social accounts in <Link href="/profile">your profile</Link> to give views and reach for each one.</p>}
          <fieldset><legend>Who follows you</legend><div className="two"><Field label="Women (%)"><Num name="women" value={d?.women} /></Field><Field label="Men (%)"><Num name="men" value={d?.men} /></Field></div></fieldset>
          <fieldset><legend>Their ages (%)</legend><div className="two ages">{AGE_BANDS.map(([k, l]) => <Field label={l} key={k}><Num name={`age_${k}`} value={d?.ages[k]} /></Field>)}</div></fieldset>
          <fieldset><legend>Top cities, states or countries</legend><div className="stack">{Array.from({ length: PLACES }, (_, i) => <div className="place" key={i}>
            <input name={`place_${i}`} aria-label={`Place ${i + 1}`} placeholder="Place" maxLength={40} defaultValue={d?.places[i]?.name} />
            <input name={`share_${i}`} aria-label={`Place ${i + 1}, share in percent`} placeholder="%" inputMode="decimal" defaultValue={d?.places[i]?.share} /></div>)}</div></fieldset>
          <p className="small soft">Give true figures. Brands may ask you for a screenshot before they agree a deal.</p>
        </Form></section>
      <section className="section stack"><h2>Past work</h2><p>{Math.min(work.length, max)} of {max} shown.{max === FREE.portfolioItems && <> <Link href="/premium">Premium</Link> shows {PREMIUM.portfolioItems}.</>}</p>
        {work.length > 0 && <ul className="grid">{work.map((w) => <li key={w.id} className="stack" style={{ "--gap": ".4rem" } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="face" src={`/media/${w.mediaId}`} alt="" /><p>{w.title}</p><Form action={removePortfolio} submit="Remove" tone="link" className=""><input type="hidden" name="id" value={w.id} /></Form></li>)}</ul>}
        {work.length < max && <Form action={addPortfolio} submit="Add work" tone="plain" clearOnOk>
          <div className="two"><Field label="Title"><input name="title" required maxLength={80} /></Field><Field label="Link (optional)"><input name="link" placeholder="https://" /></Field></div>
          <div className="two"><Field label="Brand (optional)"><input name="brandName" maxLength={80} /></Field><Field label="Type of work (optional)"><Select name="collabType" options={COLLAB_TYPES} blank="Choose one" /></Field></div>
          <div className="two"><Field label="Views (optional)"><input name="views" inputMode="numeric" /></Field><Field label="Likes (optional)"><input name="likes" inputMode="numeric" /></Field></div>
          <Field label="Image" hint="JPG, PNG or WebP, up to 5 MB. Use a picture you have the right to show."><input type="file" name="image" accept="image/jpeg,image/png,image/webp" required /></Field>
          <p className="small soft">Everyone can see the picture, title and brand. Only signed-in brands see views and likes.</p></Form>}</section>
    </main>
  );
}

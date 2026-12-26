import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { saveProfile } from "@/app/actions/account";
import { addPortfolio, removePortfolio } from "@/app/actions/creator";
import { Field } from "@/components/fields";
import { Form } from "@/components/form";
import { BrandFields, CreatorFields } from "@/components/profile-fields";
import { db, schema } from "@/db";
import { FREE, PREMIUM } from "@/lib/config";
import { getOwnRate } from "@/lib/rates";
import { isPremium, requireMember } from "@/lib/viewer";

export const metadata: Metadata = { title: "Edit profile" };
export default async function Profile() {
  const v = await requireMember();
  if (!v.creator) return <main id="main" className="narrow stack"><h1>Edit profile</h1><p><Link href={`/brands/${v.brand!.handle}`}>See your public page</Link></p><Form action={saveProfile} submit="Save"><BrandFields b={v.brand} /></Form></main>;
  const c = v.creator, { socialAccount, portfolioItem } = schema;
  const [socials, rate, work] = await Promise.all([
    db.select().from(socialAccount).where(eq(socialAccount.creatorId, c.id)).orderBy(desc(socialAccount.followers)), getOwnRate(c.id),
    db.select().from(portfolioItem).where(eq(portfolioItem.creatorId, c.id)).orderBy(desc(portfolioItem.createdAt)),
  ]);
  const max = isPremium(c) ? PREMIUM.portfolioItems : FREE.portfolioItems;
  return (
    <main id="main" className="narrow stack"><h1>Edit profile</h1><p><Link href={`/creators/${c.handle}`}>See your public page</Link></p>
      <Form action={saveProfile} submit="Save"><CreatorFields c={c} socials={socials} rate={rate} /></Form>
      <section className="section stack"><h2>Work</h2><p>{Math.min(work.length, max)} of {max} shown.{max === FREE.portfolioItems && <> <Link href="/premium">Premium</Link> shows {PREMIUM.portfolioItems}.</>}</p>
        <ul className="grid">{work.map((w) => <li key={w.id} className="stack" style={{ "--gap": ".4rem" } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="face" src={`/media/${w.mediaId}`} alt={w.title} /><p>{w.title}</p><Form action={removePortfolio} submit="Remove" tone="link" className=""><input type="hidden" name="id" value={w.id} /></Form></li>)}</ul>
        {work.length < max && <Form action={addPortfolio} submit="Add work" tone="plain" clearOnOk><div className="two"><Field label="Title"><input name="title" required maxLength={80} /></Field><Field label="Link (optional)"><input name="link" placeholder="https://" /></Field></div>
          <Field label="Image" hint="JPG, PNG or WebP, up to 5 MB."><input type="file" name="image" accept="image/jpeg,image/png,image/webp" required /></Field></Form>}</section>
    </main>
  );
}

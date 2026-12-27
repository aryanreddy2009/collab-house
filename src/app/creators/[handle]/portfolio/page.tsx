import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Face, Featured, Verified } from "@/components/ui";
import { db, schema } from "@/db";
import { AGE_BANDS, COLLAB_TYPES, KINDS, label, PLATFORMS } from "@/lib/catalogue";
import { FREE, PREMIUM } from "@/lib/config";
import { compact, day } from "@/lib/format";
import { getInsights } from "@/lib/insights";
import { getViewer, isPremium } from "@/lib/viewer";

const { creatorProfile: c, socialAccount, portfolioItem } = schema;
const load = cache(async (handle: string) => (await db.select().from(c).where(and(eq(c.handle, handle), eq(c.published, true))))[0]);

export async function generateMetadata({ params }: PageProps<"/creators/[handle]/portfolio">): Promise<Metadata> {
  const p = await load((await params).handle);
  return p ? { title: `${p.displayName}, portfolio`, description: p.headline } : {};
}

/** One measure in one color, with the number written beside every bar. */
const Bars = ({ title, rows }: { title: string; rows: [name: string, share: number][] }) => {
  const top = Math.max(...rows.map(([, n]) => n), 1);
  return <div><h3>{title}</h3><dl className="bars">{rows.map(([name, n]) => <div key={name}><dt>{name}</dt><dd><i style={{ width: `${(n / top) * 100}%` }} aria-hidden="true" /><span>{n}%</span></dd></div>)}</dl></div>;
};

export default async function Portfolio({ params }: PageProps<"/creators/[handle]/portfolio">) {
  const p = await load((await params).handle);
  if (!p) notFound();
  const v = await getViewer(), own = v?.creator?.id === p.id, first = p.displayName.split(" ")[0];
  const [socials, work, insights] = await Promise.all([
    db.select().from(socialAccount).where(eq(socialAccount.creatorId, p.id)).orderBy(desc(socialAccount.followers)),
    db.select().from(portfolioItem).where(eq(portfolioItem.creatorId, p.id)).orderBy(desc(portfolioItem.createdAt)).limit(isPremium(p) ? PREMIUM.portfolioItems : FREE.portfolioItems),
    getInsights(v, p.id),
  ]);
  const d = insights?.data;
  const people: [string, number][] = d ? [["Women", d.women], ["Men", d.men]].filter((r): r is [string, number] => r[1] !== undefined) : [];
  const ages = AGE_BANDS.filter(([k]) => d?.ages[k] !== undefined).map(([k, l]): [string, number] => [l, d!.ages[k]!]);
  return (
    <main id="main" className="folio">
      <header className="wrap folio-head">
        <div className="stack"><p className="soft">{label(KINDS, p.kind)} in {p.city}, {p.state}</p><h1>{p.displayName}</h1><p className="lead">{p.headline}</p>
          <div className="tags">{isPremium(p) && <Featured />}{p.verified && <Verified />}</div>
          <p className="row">{own ? <Link className="btn" href="/portfolio">Edit portfolio</Link> : <Link className="btn" href={`/creators/${p.handle}`}>{v?.brand ? "Make an offer" : "See profile"}</Link>}</p></div>
        <Face id={p.avatarId} name={p.displayName} />
      </header>

      <section className="folio-night"><div className="wrap">
        <h2>The audience.</h2>
        {socials.length > 0 && <ul className="reach">{socials.map((s) => { const n = d?.platforms[s.platform]; return <li key={s.platform}>
          <h3><a href={s.url} rel="nofollow ugc noopener noreferrer" target="_blank">{label(PLATFORMS, s.platform)}</a></h3>
          <p className="big">{compact(s.followers)}</p><p>followers</p>
          {n && <dl>{n.views !== undefined && <div><dt>Average views on a post</dt><dd>{compact(n.views)}</dd></div>}
            {n.reach !== undefined && <div><dt>People reached in 30 days</dt><dd>{compact(n.reach)}</dd></div>}
            {n.engagement !== undefined && <div><dt>Engagement rate</dt><dd>{n.engagement}%</dd></div>}</dl>}</li>; })}</ul>}
        {insights ? <>
          {(people.length > 0 || ages.length > 0 || Boolean(d?.places.length)) && <div className="who">
            {people.length > 0 && <Bars title="Women and men" rows={people} />}{ages.length > 0 && <Bars title="Age" rows={ages} />}
            {Boolean(d?.places.length) && <Bars title="Top places" rows={d!.places.map((x) => [x.name, x.share])} />}</div>}
          <p className="small">{d ? `${own ? "You" : first} gave these figures, last changed ${day(insights.updatedAt!)}. We have not checked them${own ? "." : ", so ask for a screenshot before you agree a deal."}`
            : own ? "You have not added your insights yet. Brands look at them before they make an offer." : `${first} has not added insights yet.`}
            {insights.dealsDone > 0 && ` ${insights.dealsDone === 1 ? "1 deal" : `${insights.dealsDone} deals`} completed on this site.`}</p>
          {own && !d && <p><Link className="btn light" href="/portfolio">Add insights</Link></p>}
        </> : <div className="locked"><h3>Insights are for brands.</h3><p>Brands can see views, reach, engagement and who the audience is, where {first} has shared them.</p>
          {v ? !v.acceptedTerms && <Link className="btn light" href="/welcome">Finish setting up your account</Link> : <p className="row"><Link className="btn light" href="/login?new=1&as=brand">Join as a brand</Link><Link href="/login">Sign in</Link></p>}</div>}
      </div></section>

      <section className="wrap folio-work"><h2>The work.</h2>
        {work.length ? <ul>{work.map((w) => <li key={w.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/media/${w.mediaId}`} alt="" loading="lazy" />
          <h3>{w.link ? <a href={w.link} rel="nofollow ugc noopener noreferrer" target="_blank">{w.title}</a> : w.title}</h3>
          {(w.brandName || w.collabType) && <p className="soft">{[w.brandName && `For ${w.brandName}`, w.collabType && label(COLLAB_TYPES, w.collabType)].filter(Boolean).join(", ")}</p>}
          {insights && (w.views !== null || w.likes !== null) && <p className="num">{[w.views !== null && `${compact(w.views)} views`, w.likes !== null && `${compact(w.likes)} likes`].filter(Boolean).join(", ")}</p>}</li>)}</ul>
          : <p className="soft">{own ? <>Nothing here yet. <Link href="/portfolio">Add your first piece of work</Link>.</> : `${first} has not added any work yet.`}</p>}</section>
    </main>
  );
}

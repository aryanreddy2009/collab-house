import { and, desc, eq, gte } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { reportMember } from "@/app/actions/deals";
import { Field } from "@/components/fields";
import { Form } from "@/components/form";
import { Face, Verified } from "@/components/ui";
import { db, schema } from "@/db";
import { COLLAB_TYPES, label } from "@/lib/catalogue";
import { day, rupees, today } from "@/lib/format";
import { getViewer } from "@/lib/viewer";

export default async function Brand({ params }: PageProps<"/brands/[handle]">) {
  const { brandProfile: t, campaign } = schema;
  const [b] = await db.select().from(t).where(and(eq(t.handle, (await params).handle), eq(t.published, true)));
  if (!b) notFound();
  const [v, open] = await Promise.all([getViewer(), db.select().from(campaign)
    .where(and(eq(campaign.brandId, b.id), eq(campaign.open, true), gte(campaign.applyBy, today()))).orderBy(desc(campaign.createdAt)).limit(20)]);
  return (
    <main id="main" className="narrow stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <div className="row"><Face small id={b.logoId} name={b.name} /><h1>{b.name}</h1>{b.verified && <Verified />}</div>
      <p className="soft">{b.industry} in {b.city}, {b.state}</p>
      {b.website && <p><a href={b.website} rel="nofollow ugc noopener noreferrer" target="_blank">{new URL(b.website).hostname}</a></p>}
      {b.about && <p className="pre">{b.about}</p>}
      <section className="section stack"><h2>Open campaigns</h2>
        {open.length ? <ul className="lines">{open.map((c) => <li key={c.id}><h3><Link href={`/campaigns/${c.id}`}>{c.title}</Link></h3><p className="small soft">{label(COLLAB_TYPES, c.collabType)}, up to {rupees(c.budgetMaxRupees)}, apply by {day(c.applyBy)}</p></li>)}</ul> : <p>No open campaigns right now.</p>}
      </section>
      {v && v.user.id !== b.userId && <details className="section"><summary>Report this brand</summary><div style={{ marginTop: "1rem" }}>
        <Form action={reportMember} submit="Send report" tone="plain" clearOnOk><input type="hidden" name="userId" value={b.userId} /><Field label="What is wrong?"><textarea name="reason" required /></Field></Form></div></details>}
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Field, Select } from "@/components/fields";
import { Empty, Pager, Verified } from "@/components/ui";
import { COLLAB_TYPES, label, NICHES, STATES } from "@/lib/catalogue";
import { day, rupees } from "@/lib/format";
import { campaignFilters, PAGE_SIZE, searchCampaigns } from "@/lib/search";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Open campaigns" };

export default async function Campaigns({ searchParams }: PageProps<"/campaigns">) {
  const f = campaignFilters.parse(await searchParams);
  const [{ rows, total }, v] = await Promise.all([searchCampaigns(f), getViewer()]);
  return (
    <main id="main" className="wrap">
      <div className="row between"><h1>Open campaigns</h1>{v?.brand && <Link className="btn" href="/campaigns/new">Post a campaign</Link>}</div>
      <div className="search" style={{ marginTop: "2rem" }}>
        <form action="/campaigns"><div className="filters" style={{ display: "grid" }}>
          <Field label="Title or brand"><input name="q" defaultValue={f.q} maxLength={80} /></Field>
          <Field label="Collaboration"><Select name="collab" options={COLLAB_TYPES} value={f.collab} blank="Any" /></Field>
          <Field label="Topic"><Select name="niche" options={NICHES} value={f.niche} blank="Any" /></Field>
          <Field label="State"><Select name="state" options={STATES} value={f.state} blank="All India" /></Field>
          <button className="btn">Show campaigns</button></div></form>
        <section aria-label="Results">
          {rows.length ? <ul className="lines">{rows.map(({ campaign: c, brand: b }) => <li key={c.id} className="row between" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 20rem" }}><h3><Link href={`/campaigns/${c.id}`}>{c.title}</Link></h3><p className="row small" style={{ gap: ".5rem" }}>{b.name}{b.verified && <Verified />}</p>
              <p className="small soft">{label(COLLAB_TYPES, c.collabType)} in {c.city ?? c.state ?? "any location"}, {label(NICHES, c.niche).toLowerCase()}</p></div>
            <div><p className="num">{c.budgetMaxRupees ? `Up to ${rupees(c.budgetMaxRupees)}` : "Barter"}</p><p className="small soft">Apply by {day(c.applyBy)}</p></div></li>)}</ul>
            : <Empty title="No campaigns match">Try fewer filters, or come back soon. Brands post new campaigns here.</Empty>}
          <Pager total={total} page={f.page} size={PAGE_SIZE} params={f} path="/campaigns" />
        </section>
      </div>
    </main>
  );
}

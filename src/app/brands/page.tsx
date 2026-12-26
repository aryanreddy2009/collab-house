import type { Metadata } from "next";
import Link from "next/link";
import { Field, Select } from "@/components/fields";
import { Empty, Face, Pager, Verified } from "@/components/ui";
import { INDUSTRIES, STATES } from "@/lib/catalogue";
import { brandFilters, PAGE_SIZE, searchBrands } from "@/lib/search";

export const metadata: Metadata = { title: "Find brands" };

export default async function Brands({ searchParams }: PageProps<"/brands">) {
  const f = brandFilters.parse(await searchParams);
  const { rows, total } = await searchBrands(f);
  return (
    <main id="main" className="wrap"><h1>Find brands</h1>
      <div className="search" style={{ marginTop: "2rem" }}>
        <form action="/brands"><div className="filters" style={{ display: "grid" }}>
          <Field label="Name"><input name="q" defaultValue={f.q} maxLength={80} /></Field>
          <Field label="Industry"><Select name="industry" options={INDUSTRIES} value={f.industry} blank="Any" /></Field>
          <Field label="State"><Select name="state" options={STATES} value={f.state} blank="All India" /></Field>
          <button className="btn">Show brands</button></div></form>
        <section aria-label="Results">
          {rows.length ? <ul className="lines">{rows.map((b) => <li key={b.handle} className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><Face small id={b.logoId} name={b.name} />
            <div><h3 className="row"><Link href={`/brands/${b.handle}`}>{b.name}</Link>{b.verified && <Verified />}</h3><p className="small soft">{b.industry} in {b.city}, {b.state}</p>{b.about && <p>{b.about.slice(0, 160)}{b.about.length > 160 ? "…" : ""}</p>}</div></li>)}</ul>
            : <Empty title="No brands here yet">Try fewer filters, or look at <Link href="/campaigns">open campaigns</Link>.</Empty>}
          <Pager total={total} page={f.page} size={PAGE_SIZE} params={f} path="/brands" />
        </section>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Field, Select } from "@/components/fields";
import { CreatorCard, Empty, Pager } from "@/components/ui";
import { BUDGETS, COLLAB_TYPES, FOLLOWER_BANDS, GENDERS, KINDS, LANGUAGES, NICHES, PLATFORMS, STATES } from "@/lib/catalogue";
import { creatorFilters, PAGE_SIZE, searchCreators } from "@/lib/search";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Find creators" };

export default async function Creators({ searchParams }: PageProps<"/creators">) {
  const f = creatorFilters.parse(await searchParams);
  const viewer = await getViewer();
  const isBrand = Boolean(viewer?.brand);
  const { rows, total } = await searchCreators(f, isBrand);
  const moreOpen = Boolean(f.q || f.state || f.niche || f.platform || f.followers || f.language || f.gender || f.travel || f.verified || f.sort !== "followers");
  return (
    <main id="main" className="wrap">
      <h1>Find creators</h1>
      <form action="/creators" className="panel toolbar" style={{ marginBlock: "2.5rem 3rem" }}>
          <div className="main">
            <Field label="Budget"><Select name="budget" options={BUDGETS.map(([k, l]) => [k, `Under ${l}`] as const)} value={f.budget} blank="Any budget" /></Field>
            <Field label="City"><input name="city" defaultValue={f.city} maxLength={60} /></Field>
            <Field label="Collaboration"><Select name="collab" options={COLLAB_TYPES} value={f.collab} blank="Any" /></Field>
            <Field label="Type of creator"><Select name="kind" options={KINDS} value={f.kind} blank="Any" /></Field>
            <button className="btn">Show creators</button>
          </div>
          <details open={moreOpen}><summary>More filters</summary><div className="main">
            <Field label="Name or keyword"><input name="q" defaultValue={f.q} maxLength={80} /></Field>
            <Field label="State"><Select name="state" options={STATES} value={f.state} blank="All India" /></Field>
            <Field label="Topic"><Select name="niche" options={NICHES} value={f.niche} blank="Any" /></Field>
            <Field label="Platform"><Select name="platform" options={PLATFORMS} value={f.platform} blank="Any" /></Field>
            <Field label="Followers"><Select name="followers" options={FOLLOWER_BANDS} value={f.followers} blank="Any" /></Field>
            <Field label="Language"><Select name="language" options={LANGUAGES} value={f.language} blank="Any" /></Field>
            <Field label="Gender"><Select name="gender" options={GENDERS} value={f.gender} blank="Any" /></Field>
            <Field label="Sort by"><Select name="sort" options={[["followers", "Most followers"], ["newest", "Newest"]]} value={f.sort} /></Field>
            </div>
            <div className="row" style={{ marginTop: "1.25rem" }}>
            <label className="check"><input type="checkbox" name="travel" value="1" defaultChecked={f.travel === "1"} />Include creators who travel</label>
            <label className="check"><input type="checkbox" name="verified" value="1" defaultChecked={f.verified === "1"} />Verified only</label>
            <Link href="/creators">Clear filters</Link>
          </div></details>
      </form>
        <section className="stack" aria-label="Results" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
          {f.budget && !isBrand && <p className="note private">Your budget filter is not applied. <Link href="/login">Sign in as a brand</Link> to search by budget.</p>}
          <p className="soft">{total === 1 ? "1 creator" : `${total.toLocaleString("en-IN")} creators`}. Featured creators pay for Premium and are listed first.</p>
          {rows.length ? <ul className="grid">{rows.map((c) => <CreatorCard c={c} key={c.id} />)}</ul>
            : <Empty title="No creators match these filters">Remove a filter or two, or include creators who travel.</Empty>}
          <Pager total={total} page={f.page} size={PAGE_SIZE} params={f} path="/creators" />
        </section>
    </main>
  );
}

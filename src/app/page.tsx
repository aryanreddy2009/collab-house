import Link from "next/link";
import { CreatorCard } from "@/components/ui";
import { BUDGETS, COLLAB_GROUPS, COLLAB_TYPES, KINDS } from "@/lib/catalogue";
import { BRAND_FEE_RUPEES, COMMISSION_PERCENT, FREE_DEAL_RUPEES, PREMIUM_RUPEES } from "@/lib/config";
import { settle } from "@/lib/deal-logic";
import { paise, rupees } from "@/lib/format";
import { featuredCreators } from "@/lib/search";
import { getViewer } from "@/lib/viewer";

export default async function Home() {
  const [featured, viewer] = await Promise.all([featuredCreators(4), getViewer()]);
  const example = settle({ amountPaise: 50_000_00, brandCoversCommission: false });
  return (
    <>
      <section className="hero"><div className="wrap">
        <form action="/creators">
          <h1>
            Find <select name="kind" aria-label="Type of creator" defaultValue=""><option value="">a creator</option>{KINDS.map(([k, l]) => <option key={k} value={k}>{/^[aeio]/i.test(l) ? "an" : "a"} {/^(UGC|YouTuber)/.test(l) ? l : l.toLowerCase()}</option>)}</select>
            {" "}in <input type="text" name="city" aria-label="City" placeholder="any city" maxLength={60} />
            {" "}for <select name="collab" aria-label="Type of collaboration" defaultValue=""><option value="">any collaboration</option>{COLLAB_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            {" "}under <select name="budget" aria-label="Budget" defaultValue=""><option value="">any budget</option>{BUDGETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </h1>
          <button className="btn">Search creators</button>
        </form>
        <p style={{ marginTop: "1.75rem" }}>Creators set their asking price in private. A budget search lists who fits and leaves the price for the two of you to agree.</p>
      </div></section>
      <main id="main" className="wrap">
        {featured.length > 0 && <section className="stack" style={{ marginBottom: "4rem" }}>
          <div className="row between"><h2>Featured creators</h2><Link href="/creators">See all creators</Link></div>
          <ul className="grid" style={{ marginTop: "1.5rem" }}>{featured.map((c) => <CreatorCard c={c} key={c.id} />)}</ul>
        </section>}
        <section><h2>Every kind of collaboration</h2>
          <div className="index" style={{ marginTop: "1.5rem" }}>
            {COLLAB_GROUPS.map((g) => <section key={g.group}><h3>{g.group}</h3><ul>{g.types.map(([k, l]) => <li key={k}><Link href={`/creators?collab=${k}`}>{l}</Link></li>)}</ul></section>)}
          </div></section>
        <section className="section split">
          <div className="stack"><h2>For creators</h2>
            <p>List the work you do and keep your price private. Brands send you offers, and you can also apply to campaigns that brands have posted.</p>
            <p>A profile is free. Premium is {rupees(PREMIUM_RUPEES)} a month and puts you in the featured places.</p>
            {!viewer && <Link className="btn" href="/login?new=1">Join as a creator</Link>}</div>
          <div className="stack"><h2>For brands</h2>
            <p>Search by city, audience, topic, language and budget. Send an offer, settle the price in one conversation, and pay online when you both agree.</p>
            <p>Searching, saving and posting campaigns are free.</p>
            {!viewer && <Link className="btn" href="/login?new=1">Join as a brand</Link>}</div>
        </section>
        <section className="section split">
          <div className="stack"><h2>What a deal costs</h2>
            <p>Deals up to {rupees(FREE_DEAL_RUPEES)} have no fees. Above that, the brand pays a {rupees(BRAND_FEE_RUPEES)} platform fee and we take {COMMISSION_PERCENT}% commission from the creator’s payout. A brand can choose to pay the commission too, so the creator receives the full amount.</p>
            <p className="soft">We introduce creators and brands. If either side does not pay or does not do the work, we cannot recover the money or finish the work for you. <Link href="/terms">Read the terms</Link> before you agree a deal.</p></div>
          <table><caption className="small soft" style={{ textAlign: "left", paddingBottom: ".5rem" }}>Example: a deal agreed at {rupees(50_000)}</caption><tbody>
            <tr><th scope="row">Platform fee, paid by the brand</th><td className="num">{paise(example.platformFeePaise)}</td></tr>
            <tr><th scope="row">Brand pays in total</th><td className="num">{paise(example.brandPaysPaise)}</td></tr>
            <tr><th scope="row">Commission, paid by the creator</th><td className="num">{paise(example.commissionPaise)}</td></tr>
            <tr><th scope="row">Creator receives</th><td className="num">{paise(example.creatorGetsPaise)}</td></tr>
          </tbody></table>
        </section>
      </main>
    </>
  );
}

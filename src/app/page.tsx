import Link from "next/link";
import { FeeDemo, PrivacyDemo } from "@/components/home-demos";
import { Rings } from "@/components/rings";
import { CreatorCard } from "@/components/ui";
import { Field, Select } from "@/components/fields";
import { BUDGETS, COLLAB_GROUPS, COLLAB_TYPES, KINDS } from "@/lib/catalogue";
import { BRAND_FEE, COMMISSION_PERCENT, FREE, LAUNCH_OFFER, NO_COMMISSION_RUPEES, PREMIUM, PREMIUM_COMMISSION_PERCENT, PREMIUM_RUPEES } from "@/lib/config";
import { rupees } from "@/lib/format";
import { launchPlacesLeft } from "@/lib/launch";
import { featuredCreators } from "@/lib/search";
import { getViewer } from "@/lib/viewer";

export default async function Home() {
  const [featured, viewer, places] = await Promise.all([featuredCreators(4), getViewer(), launchPlacesLeft()]);
  return (
    <main id="main" className="home">
      <section className="story" data-track>
        <div className="stage"><Rings /></div>
        <div className="wrap opening">
          <h1><span><i>Where influencers</i></span><span><i>and brands</i></span><span><i>meet.</i></span></h1>
          <p className="lead">Find each other, agree a price in private, and close the deal online.</p>
          <form action="/creators" className="finder">
            <Field label="Who"><Select name="kind" options={KINDS} blank="Any creator" /></Field>
            <Field label="Where"><input name="city" placeholder="Any city" maxLength={60} /></Field>
            <Field label="What for"><Select name="collab" options={COLLAB_TYPES} blank="Any collaboration" /></Field>
            <Field label="Budget"><Select name="budget" options={BUDGETS.map(([k, l]) => [k, `Under ${l}`] as const)} blank="Any budget" /></Field>
            <button className="btn">Search</button>
          </form>
        </div>
        <div className="wrap beat"><div><h2>Find each other.</h2><p>Search by city, audience, topic, language and budget. Or post a campaign and let creators come to you.</p></div></div>
        <div className="wrap beat"><div><h2>Agree a price.</h2><p>One side makes an offer. The other accepts it or names a new price, all in one conversation.</p></div></div>
        <div className="wrap beat"><div><h2>Close the deal.</h2><p>The brand pays online through Razorpay, which sends the creator’s share to the creator’s own account.</p></div></div>
      </section>

      <section className="night"><div className="wrap">
        <div className="intro"><h2>A price only the creator can see.</h2><p>Creators set their asking range in private. Search with a budget and you see who fits, never what they ask. Move the slider to try it.</p></div>
        <PrivacyDemo />
      </div></section>

      <section className="kinds"><div className="wrap intro"><h2>{COLLAB_TYPES.length} ways to work together.</h2></div>
        {COLLAB_GROUPS.map((g) => <nav key={g.group} aria-label={g.group}><ul>{g.types.map(([k, l]) => <li key={k}><Link href={`/creators?collab=${k}`}>{l}</Link></li>)}</ul></nav>)}
      </section>

      {featured.length > 0 && <section className="wrap band">
        <div className="intro row between"><h2>Featured creators</h2><Link className="btn plain" href="/creators">See everyone</Link></div>
        <ul className="grid">{featured.map((c) => <CreatorCard c={c} key={c.id} />)}</ul></section>}

      <section className="wrap band costs"><div className="intro"><h2>Fees you can see coming.</h2>
        <p>The brand pays {BRAND_FEE.percent}%, never less than {rupees(BRAND_FEE.minRupees)} or more than {rupees(BRAND_FEE.maxRupees)}. The creator pays nothing up to {rupees(NO_COMMISSION_RUPEES)}, then {COMMISSION_PERCENT}%, or {PREMIUM_COMMISSION_PERCENT}% with Premium.</p></div><FeeDemo /></section>

      <section className="premium-band"><div className="wrap"><h2>Be the one they see first.</h2>
        <div><p className="price">{rupees(PREMIUM_RUPEES)}<span> a month</span></p>
          <p>Premium puts creators at the top of search and on this page, with {PREMIUM.portfolioItems} pieces of work on show instead of {FREE.portfolioItems}, no monthly limit on applications, and {PREMIUM_COMMISSION_PERCENT}% commission instead of {COMMISSION_PERCENT}%.</p>
          {places > 0 && <p>The first {LAUNCH_OFFER.creators} creators to join get {LAUNCH_OFFER.months} months free.</p>}
          <Link className="btn light" href="/premium">See Premium</Link></div></div></section>

      <section className="wrap band plain-words"><h2>We connect you. The deal is yours.</h2>
        <div className="stack"><p>We are a platform that introduces creators and brands. We are not a party to your agreement. If either side does not pay or does not do the work, we cannot recover the money or finish the work for you.</p>
          <p><Link href="/terms">Read the terms</Link></p></div></section>

      {!viewer && <section className="wrap band joins" aria-label="Join">
        <div><h2>I create.</h2><p>For influencers, models and artists. Set your price in private and let brands come to you.{places > 0 && ` The first ${LAUNCH_OFFER.creators} get Premium free for ${LAUNCH_OFFER.months} months.`}</p>
          <Link className="btn light" href="/login?new=1&as=creator">Join as a creator</Link></div>
        <div><h2>I hire.</h2><p>For businesses and agencies. Search by budget, make an offer, or post a campaign.</p>
          <Link className="btn light" href="/login?new=1&as=brand">Join as a brand</Link></div></section>}
    </main>
  );
}

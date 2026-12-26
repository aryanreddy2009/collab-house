import "@fontsource-variable/host-grotesk/index.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "@/lib/config";
import { env } from "@/lib/env";
import { getViewer } from "@/lib/viewer";

// Every page is made per request: the security code in src/proxy.ts changes each time.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: `${SITE_NAME}: influencers and brands, working together`, template: `%s | ${SITE_NAME}` },
  description: "Find influencers, models and creators across India, or find brands to work with. Agree a deal online.",
};

const Mark = () => (
  <svg viewBox="0 0 40 26" fill="none" strokeWidth="4.2" aria-hidden="true"><circle cx="13.5" cy="13" r="9.5" stroke="currentColor" /><path d="M22.4 4.2A9.5 9.5 0 1 1 18 9.4" stroke="#c0183a" strokeLinecap="round" /></svg>
);

export default async function Layout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  return (
    <html lang="en-IN">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top"><div className="wrap">
          <Link className="brandmark" href="/"><Mark />{SITE_NAME}</Link>
          <nav aria-label="Main">
            <Link href="/creators">Creators</Link><Link href="/campaigns">Campaigns</Link><Link href="/brands">Brands</Link>
            {!v?.brand && <Link href="/premium">Premium</Link>}
          </nav>
          <nav aria-label="Your account">
            {v ? <>{v.isAdmin && <Link href="/admin">Admin</Link>}<Link href="/dashboard">Dashboard</Link><Link href="/settings">Settings</Link></>
              : <><Link href="/login">Sign in</Link><Link className="btn" href="/login?new=1">Join</Link></>}
          </nav>
        </div></header>
        {children}
        <footer className="foot"><div className="wrap cols">
          <div className="stack"><p className="brandmark" style={{ color: "#fff" }}><Mark />{SITE_NAME}</p>
            <p className="small" style={{ maxWidth: "52ch" }}>We are a platform that introduces creators and brands. We are not a party to their deals, we do not guarantee payment or work, and we cannot recover money if either side does not pay. <Link href="/terms">Read the terms</Link>.</p></div>
          <ul><li><Link href="/creators">Find creators</Link></li><li><Link href="/campaigns">Find campaigns</Link></li><li><Link href="/premium">Creator Premium</Link></li>{!v && <li><Link href="/login?new=1&as=creator">Join as a creator</Link></li>}</ul>
          <ul><li><Link href="/terms">Terms</Link></li><li><Link href="/privacy">Privacy</Link></li><li><Link href="/refunds">Refunds and cancellation</Link></li><li><Link href="/contact">Contact and complaints</Link></li></ul>
        </div></footer>
      </body>
    </html>
  );
}

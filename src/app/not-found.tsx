import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="narrow stack"><h1>We cannot find that page</h1><p>It may have been removed, or you may need to sign in with a different account.</p><p><Link href="/creators">Find creators</Link> or <Link href="/campaigns">see campaigns</Link>.</p></main>;
}

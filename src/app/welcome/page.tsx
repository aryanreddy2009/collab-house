import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { finishWelcome } from "@/app/actions/account";
import { Form } from "@/components/form";
import { BrandFields, CreatorFields } from "@/components/profile-fields";
import { BRAND_FEE_RUPEES, COMMISSION_PERCENT, FREE_DEAL_RUPEES } from "@/lib/config";
import { rupees } from "@/lib/format";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Set up your account" };

const Terms = () => (
  <div className="note stack"><h3>Before you start</h3>
    <ul style={{ margin: 0, paddingLeft: "1.2rem" }}>
      <li>We introduce creators and brands. We are not a party to any deal between you.</li>
      <li>If the other side does not pay, or does not do the work, we cannot pay you, refund you or recover the money.</li>
      <li>On deals above {rupees(FREE_DEAL_RUPEES)}, the creator pays {COMMISSION_PERCENT}% commission and the brand pays a {rupees(BRAND_FEE_RUPEES)} platform fee. The brand can choose to pay the commission too.</li>
    </ul>
    <label className="check"><input type="checkbox" name="terms" required /><span>I am 18 or over, and I accept the <Link href="/terms" target="_blank">terms</Link> and the <Link href="/privacy" target="_blank">privacy policy</Link>.</span></label>
  </div>
);

export default async function Welcome({ searchParams }: PageProps<"/welcome">) {
  const v = await getViewer();
  if (!v) redirect("/login");
  const hasProfile = Boolean(v.creator || v.brand);
  if (hasProfile && v.acceptedTerms) redirect("/dashboard");
  const { as } = await searchParams;
  return (
    <main id="main" className="narrow stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      {hasProfile ? <><h1>Our terms have changed</h1><p>Please read and accept them to carry on.</p><Form action={finishWelcome} submit="Accept and continue"><Terms /></Form></>
        : as === "creator" || as === "brand" ? <><h1>{as === "creator" ? "Your creator profile" : "Your brand profile"}</h1><p><Link href="/welcome">Go back and choose again</Link></p>
          <Form action={finishWelcome} submit="Create my profile"><input type="hidden" name="role" value={as} />{as === "creator" ? <CreatorFields /> : <BrandFields />}<Terms /></Form></>
          : <><h1>How will you use the site?</h1><p>An account is for one or the other, and you cannot switch later.</p>
            <div className="split" style={{ gap: "1.5rem" }}>
              <div className="panel stack"><h2>I am a creator</h2><p>Influencers, models, artists and anyone who is paid to create or appear.</p><Link className="btn" href="/welcome?as=creator">Continue as a creator</Link></div>
              <div className="panel stack"><h2>I am a brand</h2><p>Businesses and agencies looking for people to work with.</p><Link className="btn" href="/welcome?as=brand">Continue as a brand</Link></div></div></>}
    </main>
  );
}

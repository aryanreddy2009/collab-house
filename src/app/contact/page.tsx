import type { Metadata } from "next";
import { Legal } from "@/components/legal";
import { env } from "@/lib/env";
export const metadata: Metadata = { title: "Contact and complaints" };
export default function Contact() {
  const missing = <span className="tag brass">To be added before launch</span>;
  return <Legal title="Contact and complaints">
    <table style={{ marginTop: "1.5rem" }}><tbody>
      <tr><th scope="row">Run by</th><td>{env.operatorName || missing}</td></tr><tr><th scope="row">Address</th><td>{env.operatorAddress || missing}</td></tr>
      <tr><th scope="row">Email</th><td>{env.supportEmail ? <a href={`mailto:${env.supportEmail}`}>{env.supportEmail}</a> : missing}</td></tr>
      <tr><th scope="row">Grievance officer</th><td>{env.grievanceOfficer || missing}</td></tr></tbody></table>
    <h2>Report a member</h2><p>Sign in and use “Report” on a profile or deal. That is the quickest way, because we can see what you are reporting.</p>
    <h2>Make a complaint</h2><p>Email the grievance officer with your name, a link to the page, and what is wrong. We acknowledge complaints within 24 hours and settle them within 7 days. Tell us in the subject line if someone has posted an intimate, fake or impersonating image of you, and we will act on it at once.</p>
    <h2>What we cannot do</h2><p>We cannot collect money from a brand or creator, refund a deal for them, or decide who is right in a dispute between you.</p></Legal>;
}

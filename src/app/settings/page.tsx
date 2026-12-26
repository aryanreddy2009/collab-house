import type { Metadata } from "next";
import { deleteAccount, setPublished, signOutEverywhere } from "@/app/actions/account";
import { Field } from "@/components/fields";
import { Form } from "@/components/form";
import { PHONE_EMAIL_DOMAIN } from "@/lib/auth";
import { getViewer } from "@/lib/viewer";
import { redirect } from "next/navigation";
import { SignOut } from "./sign-out";

export const metadata: Metadata = { title: "Settings" };
export default async function Settings() {
  const v = await getViewer();
  if (!v) redirect("/login");
  const published = v.creator?.published ?? v.brand?.published;
  return (
    <main id="main" className="narrow"><h1>Settings</h1>
      <section className="section stack"><h2>Sign-in</h2><p>{v.user.email.endsWith(PHONE_EMAIL_DOMAIN) ? v.user.phoneNumber : v.user.email}</p><p className="small soft">Only you and the site’s administrators can see this.</p>
        <div className="row"><SignOut /><Form action={signOutEverywhere} submit="Sign out on all devices" tone="plain" className="" /></div></section>
      {published !== undefined && <section className="section stack"><h2>Visibility</h2><p>{published ? "Your profile appears in search." : "Your profile is hidden from everyone."}</p>
        <Form action={setPublished} submit={published ? "Hide my profile" : "Show my profile"} tone="plain"><input type="hidden" name="published" value={published ? "0" : "1"} /></Form></section>}
      <section className="section stack"><h2>Delete account</h2><p>This removes your profile, photos, contact details and asking range, and cannot be undone. Past deals and their messages stay with the other party, without your name.</p>
        <Form action={deleteAccount} submit="Delete my account" tone="danger"><Field label="Type DELETE to confirm"><input name="confirm" autoComplete="off" required /></Field></Form></section>
    </main>
  );
}

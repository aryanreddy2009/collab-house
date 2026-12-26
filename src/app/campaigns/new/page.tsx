import type { Metadata } from "next";
import { postCampaign } from "@/app/actions/brand";
import { Field, Select } from "@/components/fields";
import { Form } from "@/components/form";
import { COLLAB_TYPES, FOLLOWER_BANDS, NICHES, STATES } from "@/lib/catalogue";
import { today } from "@/lib/format";
import { requireBrand } from "@/lib/viewer";

export const metadata: Metadata = { title: "Post a campaign" };
export default async function NewCampaign() {
  await requireBrand();
  return (
    <main id="main" className="narrow stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <h1>Post a campaign</h1><p>Creators apply with a price and a short pitch. Your budget is shown to them.</p>
      <Form action={postCampaign} submit="Post campaign">
        <Field label="Title"><input name="title" required maxLength={100} /></Field>
        <Field label="Brief" hint="What you need, how many pieces, dates, and how you may use the work."><textarea name="description" required maxLength={3000} /></Field>
        <div className="two">
          <Field label="Collaboration"><Select name="collabType" options={COLLAB_TYPES} blank="Choose one" required /></Field>
          <Field label="Topic"><Select name="niche" options={NICHES} blank="Choose one" required /></Field>
          <Field label="Highest budget per creator (₹)"><input name="budgetMaxRupees" inputMode="numeric" required /></Field>
          <Field label="Followers you prefer"><Select name="minFollowers" options={FOLLOWER_BANDS} blank="Any" /></Field>
          <Field label="City (optional)"><input name="city" maxLength={60} /></Field>
          <Field label="State (optional)"><Select name="state" options={STATES} blank="Anywhere" /></Field>
          <Field label="Apply by"><input type="date" name="applyBy" min={today()} required /></Field>
        </div>
      </Form>
    </main>
  );
}

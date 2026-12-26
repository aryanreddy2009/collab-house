import { COLLAB_GROUPS, GENDERS, INDUSTRIES, KINDS, LANGUAGES, NICHES, PLATFORMS, STATES } from "@/lib/catalogue";
import type { schema } from "@/db";
import { Checks, Field, Select } from "./fields";

type Creator = typeof schema.creatorProfile.$inferSelect;
type Social = typeof schema.socialAccount.$inferSelect;

const Photo = ({ label }: { label: string }) => (
  <Field label={label} hint="JPG, PNG or WebP, up to 5 MB."><input type="file" name="image" accept="image/jpeg,image/png,image/webp" /></Field>
);

export function CreatorFields({ c, socials = [], rate }: { c?: Creator | null; socials?: Social[]; rate?: { minRupees: number; maxRupees: number } | null }) {
  return (
    <>
      <div className="two">
        <Field label="Name shown on your profile"><input name="displayName" defaultValue={c?.displayName} required maxLength={60} /></Field>
        <Field label="I am a"><Select name="kind" options={KINDS} value={c?.kind} blank="Choose one" required /></Field>
      </div>
      <Field label="Headline" hint="One line that tells a brand what you do."><input name="headline" defaultValue={c?.headline} required maxLength={120} /></Field>
      <Field label="About you"><textarea name="bio" defaultValue={c?.bio} maxLength={1500} /></Field>
      <Photo label={c?.avatarId ? "Replace your photo" : "Your photo"} />
      <div className="two">
        <Field label="City"><input name="city" defaultValue={c?.city} required maxLength={60} /></Field>
        <Field label="State"><Select name="state" options={STATES} value={c?.state} blank="Choose one" required /></Field>
        <Field label="Gender (optional)"><Select name="gender" options={GENDERS} value={c?.gender} blank="Prefer not to say" /></Field>
      </div>
      <label className="check"><input type="checkbox" name="willTravel" defaultChecked={c?.willTravel} />I travel for work</label>
      <div className="note private form" role="group" aria-labelledby="rate-title">
        <h3 id="rate-title">Your asking range is private</h3>
        <p>We never show it to brands or anyone else. We use your lowest price to decide which budget searches you appear in. A brand that searches “under ₹50,000” can tell only that some deals with you start within that budget.</p>
        <div className="two">
          <Field label="Lowest price for one deal (₹)"><input name="minRupees" inputMode="numeric" defaultValue={rate?.minRupees} required /></Field>
          <Field label="Highest price for one deal (₹)"><input name="maxRupees" inputMode="numeric" defaultValue={rate?.maxRupees} required /></Field>
        </div>
      </div>
      <fieldset><legend>Your social accounts</legend>
        <div className="stack">
          {[0, 1, 2, 3].map((i) => (
            <div className="social" key={i}>
              <select name={`platform_${i}`} aria-label={`Platform ${i + 1}`} defaultValue={socials[i]?.platform ?? PLATFORMS[i]![0]}>{PLATFORMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input name={`url_${i}`} aria-label={`Profile link ${i + 1}`} placeholder="https:// link to your profile" defaultValue={socials[i]?.url} />
              <input name={`followers_${i}`} aria-label={`Followers ${i + 1}`} placeholder="Followers" inputMode="numeric" defaultValue={socials[i]?.followers} />
            </div>
          ))}
        </div>
      </fieldset>
      <fieldset><legend>Topics (up to 6)</legend><Checks name="niches" options={NICHES} values={c?.niches} /></fieldset>
      <fieldset><legend>Languages</legend><Checks name="languages" options={LANGUAGES} values={c?.languages} /></fieldset>
      <fieldset><legend>Collaborations you are open to</legend>
        <div className="stack">{COLLAB_GROUPS.map((g) => <div key={g.group} className="stack" style={{ "--gap": ".4rem" } as React.CSSProperties}><p className="soft">{g.group}</p><Checks name="collabTypes" options={g.types} values={c?.collabTypes} /></div>)}</div>
      </fieldset>
    </>
  );
}

export function BrandFields({ b }: { b?: typeof schema.brandProfile.$inferSelect | null }) {
  return (
    <>
      <div className="two">
        <Field label="Brand name"><input name="name" defaultValue={b?.name} required maxLength={80} /></Field>
        <Field label="Industry"><Select name="industry" options={INDUSTRIES} value={b?.industry} blank="Choose one" required /></Field>
      </div>
      <Field label="Website (optional)"><input name="website" placeholder="https://" defaultValue={b?.website ?? ""} /></Field>
      <Field label="About the brand"><textarea name="about" defaultValue={b?.about} maxLength={1500} /></Field>
      <Photo label={b?.logoId ? "Replace your logo" : "Logo"} />
      <div className="two">
        <Field label="City"><input name="city" defaultValue={b?.city} required maxLength={60} /></Field>
        <Field label="State"><Select name="state" options={STATES} value={b?.state} blank="Choose one" required /></Field>
      </div>
    </>
  );
}

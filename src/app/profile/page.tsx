import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { saveProfile } from "@/app/actions/account";
import { Form } from "@/components/form";
import { BrandFields, CreatorFields } from "@/components/profile-fields";
import { db, schema } from "@/db";
import { getOwnRate } from "@/lib/rates";
import { requireMember } from "@/lib/viewer";

export const metadata: Metadata = { title: "Edit profile" };
export default async function Profile() {
  const v = await requireMember();
  if (!v.creator) return <main id="main" className="narrow stack"><h1>Edit profile</h1><p><Link href={`/brands/${v.brand!.handle}`}>See your public page</Link></p><Form action={saveProfile} submit="Save"><BrandFields b={v.brand} /></Form></main>;
  const c = v.creator, { socialAccount } = schema;
  const [socials, rate] = await Promise.all([
    db.select().from(socialAccount).where(eq(socialAccount.creatorId, c.id)).orderBy(desc(socialAccount.followers)), getOwnRate(c.id),
  ]);
  return (
    <main id="main" className="narrow stack"><h1>Edit profile</h1><p><Link href={`/creators/${c.handle}`}>See your public page</Link></p>
      <Form action={saveProfile} submit="Save"><CreatorFields c={c} socials={socials} rate={rate} /></Form>
      <section className="section stack"><h2>Portfolio</h2><p>Your past work and audience insights have their own page.</p><p><Link className="btn plain" href="/portfolio">Edit portfolio</Link></p></section>
    </main>
  );
}

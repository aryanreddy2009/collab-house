import { desc, eq, ilike, isNull, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { adminStep } from "@/app/actions/admin";
import { Field } from "@/components/fields";
import { Form } from "@/components/form";
import { db, schema } from "@/db";
import { dateTime } from "@/lib/format";
import { getViewer } from "@/lib/viewer";

const Step = ({ id, step, text, tone = "plain" }: { id: string; step: string; text: string; tone?: string }) => <Form action={adminStep} submit={text} tone={tone} className=""><input type="hidden" name="id" value={id} /><input type="hidden" name="step" value={step} /></Form>;

export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const v = await getViewer();
  if (!v?.isAdmin) notFound();
  const { report, user, payoutAccount, creatorProfile, brandProfile } = schema;
  const q = String((await searchParams).q ?? "").trim().slice(0, 80);
  const find = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [reports, payouts, people] = await Promise.all([
    db.select({ r: report, u: user }).from(report).innerJoin(user, eq(user.id, report.targetUserId)).where(eq(report.resolved, false)).orderBy(desc(report.createdAt)).limit(100),
    db.select({ p: payoutAccount, c: creatorProfile, u: user }).from(payoutAccount).innerJoin(creatorProfile, eq(creatorProfile.id, payoutAccount.creatorId)).innerJoin(user, eq(user.id, creatorProfile.userId)).where(isNull(payoutAccount.razorpayAccountId)).limit(100),
    db.select({ u: user, c: creatorProfile, b: brandProfile }).from(user).leftJoin(creatorProfile, eq(creatorProfile.userId, user.id)).leftJoin(brandProfile, eq(brandProfile.userId, user.id))
      .where(q ? or(ilike(user.email, find), ilike(user.name, find), ilike(creatorProfile.displayName, find), ilike(brandProfile.name, find)) : undefined).orderBy(desc(user.createdAt)).limit(30),
  ]);
  return (
    <main id="main" className="wrap"><h1>Admin</h1>
      <section className="section stack"><h2>Reports to check</h2>{reports.length ? <ul className="lines">{reports.map(({ r, u }) => <li key={r.id} className="stack"><p><strong>{u.name}</strong> <span className="soft small">{dateTime(r.createdAt)}</span></p><p className="pre">{r.reason}</p><div className="row"><Step id={r.id} step="resolve" text="Mark as handled" />{!u.suspended && <Step id={u.id} step="suspend" text="Suspend member" tone="danger" />}</div></li>)}</ul> : <p>Nothing to check.</p>}</section>
      <section className="section stack"><h2>Payout accounts to set up</h2><p className="soft">Create a linked account for the creator in the Razorpay dashboard under Route, then paste its id here.</p>{payouts.length ? <ul className="lines">{payouts.map(({ c, u }) => <li key={c.id} className="row between"><div><strong>{c.displayName}</strong><p className="small soft">{u.phoneNumber ?? u.email}</p></div><Form action={adminStep} submit="Save" tone="plain" className="row"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="step" value="payout" /><input name="account" aria-label={`Razorpay account id for ${c.displayName}`} placeholder="acc_" style={{ width: "14rem" }} /></Form></li>)}</ul> : <p>No requests.</p>}</section>
      <section className="section stack"><h2>Members</h2><form className="row"><Field label="Name or email"><input name="q" defaultValue={q} /></Field><button className="btn plain">Search</button></form>
        <ul className="lines">{people.map(({ u, c, b }) => <li key={u.id} className="row between"><div><strong>{c?.displayName ?? b?.name ?? u.name}</strong><p className="small soft">{u.role ?? "no profile"}, {u.phoneNumber ?? u.email}{u.suspended && ", suspended"}</p></div>
          <div className="row">{(c ?? b) && <Step id={u.id} step={(c ?? b)!.verified ? "unverify" : "verify"} text={(c ?? b)!.verified ? "Remove verified" : "Mark verified"} />}{u.suspended ? <Step id={u.id} step="restore" text="Restore" /> : <Step id={u.id} step="suspend" text="Suspend" tone="danger" />}</div></li>)}</ul></section>
    </main>
  );
}

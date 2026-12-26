import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { dealStep, reportMember, sendMessage } from "@/app/actions/deals";
import { KeepFresh, PayDeal } from "@/components/checkout";
import { statusText } from "@/components/deal-status";
import { Field } from "@/components/fields";
import { Form } from "@/components/form";
import { db, schema } from "@/db";
import { COLLAB_TYPES, label } from "@/lib/catalogue";
import { SITE_NAME } from "@/lib/config";
import { allowedActions, canPay, settle } from "@/lib/deal-logic";
import { getDealFor } from "@/lib/deals";
import { dateTime, day, paise } from "@/lib/format";
import { getOwnRate } from "@/lib/rates";
import { isPremium, requireMember } from "@/lib/viewer";

export const metadata: Metadata = { title: "Deal" };
/** Razorpay's usual top amount for one card or net banking payment. UPI allows less. */
const ONE_PAYMENT_PAISE = 500_000_00;
const EVENTS: Record<string, string> = {
  offer: "made an offer", counter: "named a new price", accept: "accepted", decline: "declined", cancel: "cancelled",
  deliver: "marked the work as delivered", complete: "confirmed the work", cover: "agreed to pay the creator’s commission",
};

const Step = ({ dealId, step, text, tone = "plain" }: { dealId: string; step: string; text: string; tone?: string }) => (
  <Form action={dealStep} submit={text} tone={tone} className="stack"><input type="hidden" name="dealId" value={dealId} /><input type="hidden" name="step" value={step} /></Form>
);

export default async function Deal({ params }: PageProps<"/deals/[id]">) {
  const v = await requireMember();
  const found = await getDealFor(v, (await params).id);
  if (!found) notFound();
  const { deal: d, side } = found;
  const { creatorProfile, brandProfile, message, dealEvent } = schema;
  const [[c], [b], recent, events] = await Promise.all([
    db.select().from(creatorProfile).where(eq(creatorProfile.id, d.creatorId)),
    db.select().from(brandProfile).where(eq(brandProfile.id, d.brandId)),
    db.select().from(message).where(eq(message.dealId, d.id)).orderBy(desc(message.createdAt)).limit(200),
    db.select().from(dealEvent).where(eq(dealEvent.dealId, d.id)).orderBy(asc(dealEvent.createdAt)),
  ]);
  const can = allowedActions(d, side);
  const f = settle({ ...d, premium: isPremium(c!) });
  const free = d.amountPaise === 0;
  const stages = free ? ["Offer", "Agreed", "Delivered", "Done"] : ["Offer", "Agreed", "Paid", "Delivered", "Done"];
  const at = (free ? ["offered", "accepted", "delivered", "completed"] : ["offered", "accepted", "paid", "delivered", "completed"]).indexOf(d.status);
  const other = side === "creator" ? { name: b!.name, href: `/brands/${b!.handle}`, live: b!.published, userId: b!.userId } : { name: c!.displayName, href: `/creators/${c!.handle}`, live: c!.published, userId: c!.userId };
  const rate = side === "creator" && can.includes("accept") ? await getOwnRate(d.creatorId) : null;
  const id = <input type="hidden" name="dealId" value={d.id} />;

  return (
    <main id="main" className="wrap side">
      <KeepFresh />
      <div className="stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
        <h1>{d.title}</h1>
        {at >= 0 && <ol className="steps" aria-label="Progress">{stages.map((s, i) => <li key={s} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>{s}</li>)}</ol>}
        <p>{label(COLLAB_TYPES, d.collabType)} with {other.live ? <Link href={other.href}>{other.name}</Link> : other.name}{d.dueOn && `, needed by ${day(d.dueOn)}`}</p>
        <p className="pre">{d.brief}</p>
        {d.deliveryLink && <p>Delivered work: <a href={d.deliveryLink} rel="nofollow ugc noopener noreferrer" target="_blank">{new URL(d.deliveryLink).hostname}</a></p>}
        <section className="section stack"><h2>Messages</h2>
          {recent.length ? <div className="msgs">{recent.reverse().map((m) => <div key={m.id} className={`msg${m.sender === side ? " me" : ""}`}><p className="small soft">{m.sender === side ? "You" : other.name}, {dateTime(m.createdAt)}</p><p className="pre">{m.body}</p></div>)}</div> : <p className="soft">No messages yet.</p>}
          <Form action={sendMessage} submit="Send message" clearOnOk>{id}<Field label="Your message"><textarea name="body" required maxLength={2000} style={{ minHeight: "5rem" }} /></Field></Form></section>
        <section className="section stack"><h2>History</h2><ul className="lines">{events.map((e) => <li key={e.id} className="row between small" style={{ paddingBlock: ".6rem" }}>
          <span>{e.type === "paid" ? "Payment received by Razorpay" : `${e.actor === side ? "You" : other.name} ${EVENTS[e.type] ?? e.type}`}{e.amountPaise ? `: ${paise(e.amountPaise)}` : ""}</span><span className="soft">{dateTime(e.createdAt)}</span></li>)}</ul></section>
        <details className="section"><summary>Report {other.name}</summary><div style={{ marginTop: "1rem" }}><Form action={reportMember} submit="Send report" tone="plain" clearOnOk><input type="hidden" name="userId" value={other.userId} /><Field label="What is wrong?"><textarea name="reason" required /></Field></Form></div></details>
      </div>
      <aside className="panel stack">
        <h2 className="amount">{d.amountPaise ? paise(d.amountPaise) : "Barter, no payment"}</h2><p><strong>{statusText(d, side)}</strong></p>
        {d.amountPaise > 0 && <table className="small"><tbody>
          {side === "creator" ? <><tr><td>Our commission{f.percent > 0 && ` (${f.percent}%)`}</td><td className="num">{!f.commissionPaise ? "None" : d.brandCoversCommission ? "Paid by the brand" : `− ${paise(f.commissionPaise)}`}</td></tr><tr><th scope="row">You receive</th><td className="num">{paise(f.creatorGetsPaise)}</td></tr></>
            : <><tr><td>Platform fee</td><td className="num">+ {paise(f.platformFeePaise)}</td></tr>{d.brandCoversCommission && f.commissionPaise > 0 && <tr><td>Creator’s commission ({f.percent}%)</td><td className="num">+ {paise(f.commissionPaise)}</td></tr>}<tr><th scope="row">You pay</th><td className="num">{paise(f.brandPaysPaise)}</td></tr></>}</tbody></table>}
        {can.includes("cover") && <div className="note stack small"><p>The creator pays {f.percent}% commission. You can pay the {paise(f.commissionPaise)} for them, so they receive the full amount. This cannot be undone.</p><Step dealId={d.id} step="cover" text="Pay it for them" /></div>}
        {rate && d.amountPaise < rate.minRupees * 100 && d.collabType !== "barter" && <p className="note private">This is below your private lowest price. {other.name} has not been told.</p>}
        {can.includes("accept") && <Form action={dealStep} submit={d.amountPaise ? `Accept ${paise(d.amountPaise)}` : "Accept"}>{id}<input type="hidden" name="step" value="accept" /><input type="hidden" name="expectedPaise" value={d.amountPaise} /><input type="hidden" name="expectedCommissionPaise" value={f.commissionPaise} />
          <label className="check small"><input type="checkbox" name="understand" required /><span>I understand this agreement is with {other.name}. {SITE_NAME} is not a party to it and cannot recover money or work if they let me down.</span></label></Form>}
        {can.includes("counter") && <Form action={dealStep} submit="Send new price" tone="plain">{id}<input type="hidden" name="step" value="counter" /><Field label="Or name another price (₹)"><input name="amount" inputMode="numeric" required /></Field></Form>}
        {canPay(d, side) && <><PayDeal dealId={d.id} label={`Pay ${paise(f.brandPaysPaise)}`} siteName={SITE_NAME} /><p className="small soft">Razorpay sends the creator’s share to them as soon as it can. We do not hold it until the work is done, so pay only when you are ready.</p>{f.brandPaysPaise > ONE_PAYMENT_PAISE && <p className="note small">Cards and net banking usually allow up to {paise(ONE_PAYMENT_PAISE)} in one payment, so this payment may be refused. Ask your bank, or <Link href="/contact">contact us</Link> first.</p>}</>}
        {can.includes("deliver") && <Form action={dealStep} submit="Mark as delivered">{id}<input type="hidden" name="step" value="deliver" /><Field label="Link to the work (optional)"><input name="link" placeholder="https://" /></Field></Form>}
        {["paid", "accepted"].includes(d.status) && side === "creator" && <p className="small soft">Paid work must be labelled as an ad. Use your platform’s paid partnership label, or write “Ad” where people see it first.</p>}
        {can.includes("complete") && <Step dealId={d.id} step="complete" text="Confirm the work is done" tone="" />}
        {can.includes("decline") && <Step dealId={d.id} step="decline" text="Decline" tone="danger" />}
        {can.includes("cancel") && <Step dealId={d.id} step="cancel" text={d.status === "offered" ? "Withdraw offer" : "Cancel deal"} tone="danger" />}
      </aside>
    </main>
  );
}

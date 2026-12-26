"use client";
import { useEffect, useRef, useState } from "react";
import { BUDGETS } from "@/lib/catalogue";
import { commissionPercent, settle } from "@/lib/deal-logic";
import { paise, rupees } from "@/lib/format";
import { tone } from "@/lib/tone";

// Made-up people for the demonstration. Real prices never reach a page like this.
const PEOPLE = [
  ["Zoya", "Film, Hyderabad", 1_800_000], ["Kabir", "Food, Lucknow", 12_000], ["Tara", "Model, Mumbai", 25_000],
  ["Arjun", "Technology, Bengaluru", 120_000], ["Nisha", "Beauty, Pune", 4_000], ["Ira", "Finance, Delhi", 60_000],
] as const;

export function PrivacyDemo() {
  const [i, setI] = useState(2);
  const budget = i < BUDGETS.length ? Number(BUDGETS[i]![0]) : Infinity; // the last stop has no limit
  const said = i < BUDGETS.length ? `Under ${rupees(budget)}` : "Any budget";
  const fits = PEOPLE.filter((p) => p[2] <= budget).length;
  return (
    <div className="privacy">
      <label className="budget"><span className="budget-value">{said}</span>
        <input type="range" min={0} max={BUDGETS.length} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Budget" aria-valuetext={said} style={{ "--fill": `${(i / BUDGETS.length) * 100}%` } as React.CSSProperties} />
        <span className="budget-note" aria-live="polite">{fits} of {PEOPLE.length} example creators fit</span></label>
      <ul className="people">{PEOPLE.map(([name, what, min]) => (
        <li key={name} className={min <= budget ? "" : "out"}>
          <span className={`face ${tone(name)}`} aria-hidden="true">{name[0]}</span>
          <strong>{name}</strong><span>{what}</span>
          <span className="sealed">Price <i /><i /><i /><i /><i /></span>
        </li>))}</ul>
    </div>
  );
}

/** A number that rolls to its new value. */
function Rolling({ value }: { value: number }) {
  const [shown, setShown] = useState(value), from = useRef(value);
  useEffect(() => {
    const start = from.current, t0 = performance.now();
    const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 450;
    let f = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - t0) / time), v = Math.round(start + (value - start) * (1 - (1 - t) ** 4));
      from.current = v; setShown(t === 1 ? value : Math.round(v / 100) * 100);
      if (t < 1) f = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(f);
  }, [value]);
  return <>{paise(shown)}</>;
}
const AMOUNTS = [500, 1000, 1500, 2000, 3000, 5000, 7500, 10_000, 15_000, 20_000, 30_000, 40_000, 50_000, 75_000, 100_000, 150_000, 200_000, 300_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000];

export function FeeDemo() {
  const [i, setI] = useState(12), [cover, setCover] = useState(false), [premium, setPremium] = useState(false);
  const amountPaise = AMOUNTS[i]! * 100;
  const f = settle({ amountPaise, brandCoversCommission: cover, premium });
  return (
    <div className="fees">
      <label className="budget"><span>A deal agreed at</span><span className="budget-value">{rupees(AMOUNTS[i]!)}</span>
        <input type="range" min={0} max={AMOUNTS.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Deal amount" aria-valuetext={rupees(AMOUNTS[i]!)} style={{ "--fill": `${(i / (AMOUNTS.length - 1)) * 100}%` } as React.CSSProperties} /></label>
      <label className="switch"><input type="checkbox" checked={premium} onChange={(e) => setPremium(e.target.checked)} />Creator has Premium</label>
      <label className="switch"><input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} />Brand pays the creator’s {commissionPercent(premium)}% too</label>
      <dl>
        <div><dt>Brand pays</dt><dd><Rolling value={f.brandPaysPaise} /></dd></div>
        <div><dt>Creator receives</dt><dd><Rolling value={f.creatorGetsPaise} /></dd></div>
      </dl>
      <p>{f.commissionPaise ? `Includes a ${paise(f.platformFeePaise)} platform fee and ${paise(f.commissionPaise)} commission, ${cover ? "both paid by the brand" : "which the creator pays"}.` : `Includes a ${paise(f.platformFeePaise)} platform fee. The creator pays nothing on a deal of this size.`}</p>
    </div>
  );
}

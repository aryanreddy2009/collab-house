import type { ReactNode } from "react";

type Pairs = readonly (readonly [string, string])[];

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>;
}
export function Select({ name, options, value, blank, required }: { name: string; options: Pairs; value?: string | null; blank?: string; required?: boolean }) {
  return (
    <select name={name} defaultValue={value ?? ""} required={required}>
      {blank !== undefined && <option value="">{blank}</option>}
      {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}
export function Checks({ name, options, values = [] }: { name: string; options: Pairs; values?: string[] }) {
  return (
    <div className="checks">
      {options.map(([k, l]) => (
        <label className="check" key={k}><input type="checkbox" name={name} value={k} defaultChecked={values.includes(k)} />{l}</label>
      ))}
    </div>
  );
}

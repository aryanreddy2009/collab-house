export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const paise = (n: number) => rupees(n / 100);

export function compact(n: number) {
  const f = (v: number, unit: string) => `${v >= 100 ? Math.floor(v) : Math.floor(v * 10) / 10}${unit}`;
  if (n >= 10_000_000) return f(n / 10_000_000, " crore");
  if (n >= 100_000) return f(n / 100_000, " lakh");
  if (n >= 1_000) return f(n / 1_000, "K");
  return String(n);
}

export const day = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const dateTime = (d: Date) =>
  d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
/** Today in India, as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

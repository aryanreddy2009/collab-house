import "server-only";
import { env } from "./env";

export async function sendEmail(to: string, subject: string, text: string) {
  if (!env.email) {
    if (env.isLocal) console.log(`[local email] to=${to} | ${subject}\n${text}`);
    else console.error("Email was not sent: RESEND_API_KEY and EMAIL_FROM are not set.");
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.email.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.email.from, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) console.error(`Email provider answered ${res.status}`);
}

async function twilio(path: string, form: Record<string, string>) {
  const { sid, token, service } = env.sms!;
  return fetch(`https://verify.twilio.com/v2/Services/${service}/${path}`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64") },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(10_000),
  });
}

/** Twilio Verify makes, sends and checks the code, so the real code never reaches our database. */
export async function startSmsCode(phone: string) {
  const res = await twilio("Verifications", { To: phone, Channel: "sms" });
  if (!res.ok) throw new Error(`SMS provider answered ${res.status}`);
}

export async function checkSmsCode(phone: string, code: string) {
  const res = await twilio("VerificationCheck", { To: phone, Code: code });
  if (!res.ok) return false;
  return ((await res.json()) as { status?: string }).status === "approved";
}

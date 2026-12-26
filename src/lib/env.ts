import "server-only";

const e = process.env;
const siteUrl = (e.SITE_URL || e.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");

/** On localhost only, sign-in codes and links are printed in the terminal instead of being sent. */
const isLocal = new URL(siteUrl).hostname === "localhost";

export const env = {
  siteUrl,
  isLocal,
  authSecret: e.AUTH_SECRET,
  /** The header the host sets with the visitor's real address. It must be one that visitors cannot fake. */
  ipHeader: e.TRUSTED_IP_HEADER || "x-forwarded-for",
  adminEmails: (e.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean),
  supportEmail: e.SUPPORT_EMAIL || "",
  operatorName: e.OPERATOR_NAME || "",
  operatorAddress: e.OPERATOR_ADDRESS || "",
  grievanceOfficer: e.GRIEVANCE_OFFICER || "",
  google: e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET
    ? { clientId: e.GOOGLE_CLIENT_ID, clientSecret: e.GOOGLE_CLIENT_SECRET } : null,
  apple: e.APPLE_CLIENT_ID && e.APPLE_TEAM_ID && e.APPLE_KEY_ID && e.APPLE_PRIVATE_KEY
    ? { clientId: e.APPLE_CLIENT_ID, teamId: e.APPLE_TEAM_ID, keyId: e.APPLE_KEY_ID,
        privateKey: e.APPLE_PRIVATE_KEY.replace(/\\n/g, "\n") } : null,
  email: e.RESEND_API_KEY && e.EMAIL_FROM ? { apiKey: e.RESEND_API_KEY, from: e.EMAIL_FROM } : null,
  sms: e.TWILIO_ACCOUNT_SID && e.TWILIO_AUTH_TOKEN && e.TWILIO_VERIFY_SERVICE_SID
    ? { sid: e.TWILIO_ACCOUNT_SID, token: e.TWILIO_AUTH_TOKEN, service: e.TWILIO_VERIFY_SERVICE_SID } : null,
  razorpay: e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET && e.RAZORPAY_WEBHOOK_SECRET
    ? { keyId: e.RAZORPAY_KEY_ID, keySecret: e.RAZORPAY_KEY_SECRET, webhookSecret: e.RAZORPAY_WEBHOOK_SECRET,
        planId: e.RAZORPAY_PREMIUM_PLAN_ID || "" } : null,
};

/** Which sign-in methods to offer. A method without its keys is hidden instead of failing on use. */
export const signInMethods = {
  email: Boolean(env.email) || isLocal,
  phone: Boolean(env.sms) || isLocal,
  google: Boolean(env.google),
  apple: Boolean(env.apple),
};

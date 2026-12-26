import "server-only";
import { createHash } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { importPKCS8, SignJWT } from "jose";
import { db, schema } from "@/db";
import { SITE_NAME } from "./config";
import { env, signInMethods } from "./env";
import { withinLimit } from "./limit";
import { checkSmsCode, sendEmail, startSmsCode } from "./notify";

/** Apple wants a signed, expiring token in place of a fixed client secret. */
async function appleSecret(a: NonNullable<typeof env.apple>) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: a.keyId })
    .setIssuer(a.teamId).setSubject(a.clientId).setAudience("https://appleid.apple.com")
    .setIssuedAt().setExpirationTime("180d")
    .sign(await importPKCS8(a.privateKey, "ES256"));
}

/** Phone-only accounts still need a unique value in the email column. ".invalid" can never receive mail. */
export const PHONE_EMAIL_DOMAIN = "phone.invalid";
const phoneEmail = (phone: string) =>
  `${createHash("sha256").update(phone + env.authSecret).digest("hex").slice(0, 32)}@${PHONE_EMAIL_DOMAIN}`;

export const auth = betterAuth({
  appName: SITE_NAME,
  baseURL: env.siteUrl,
  secret: env.authSecret,
  trustedOrigins: [env.siteUrl, ...(env.apple ? ["https://appleid.apple.com"] : [])],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  user: {
    additionalFields: {
      role: { type: "string", required: false, input: false },
      suspended: { type: "boolean", required: false, input: false, defaultValue: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
  account: { encryptOAuthTokens: true },
  emailAndPassword: {
    enabled: signInMethods.email,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    // Not awaited, so response time does not reveal whether an address has an account.
    sendResetPassword: async ({ user, url }) => {
      void sendEmail(user.email, `Reset your ${SITE_NAME} password`,
        `Open this link to choose a new password. It works for one hour.\n\n${url}\n\nIf you did not ask for this, ignore this email.`);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail(user.email, `Confirm your email for ${SITE_NAME}`,
        `Open this link to confirm your email address and sign in.\n\n${url}\n\nIf you did not sign up, ignore this email.`);
    },
  },
  socialProviders: {
    ...(env.google ? { google: { ...env.google, prompt: "select_account" as const } } : {}),
    ...(env.apple ? { apple: async () => ({ clientId: env.apple!.clientId, clientSecret: await appleSecret(env.apple!) }) } : {}),
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      // Only opens Google or Apple, where the password is checked. The default, 3 in 10 seconds, stops
      // ordinary retries and people who share one mobile network address.
      "/sign-in/social": { window: 60, max: 30 },
      "/sign-in/email": { window: 300, max: 10 },
      "/sign-up/email": { window: 3600, max: 10 },
      "/request-password-reset": { window: 3600, max: 5 },
      "/send-verification-email": { window: 3600, max: 5 },
      "/phone-number/send-otp": { window: 3600, max: 10 },
      "/phone-number/verify": { window: 300, max: 10 },
    },
  },
  advanced: {
    useSecureCookies: env.siteUrl.startsWith("https://"),
    // Ten minutes to finish at Google or Apple, the same as the record kept in the database. The default is five.
    cookies: { state: { attributes: { maxAge: 600 } } },
    ipAddress: { ipAddressHeaders: [env.ipHeader] },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const [u] = await db.select({ suspended: schema.user.suspended }).from(schema.user)
            .where(eq(schema.user.id, session.userId));
          if (u?.suspended) throw new APIError("FORBIDDEN", { message: "This account is suspended." });
        },
      },
    },
  },
  plugins: [
    phoneNumber({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 3,
      phoneNumberValidator: (p) => signInMethods.phone && /^\+91[6-9]\d{9}$/.test(p),
      sendOTP: async ({ phoneNumber: phone, code }) => {
        // Each SMS costs money, and repeated codes are a way to pester someone.
        if (!(await withinLimit(`sms:${phone}`, 6, 60 * 60 * 24)))
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many codes sent to this number. Try again tomorrow." });
        if (env.sms) await startSmsCode(phone);
        else if (env.isLocal) console.log(`[local sms] to=${phone} code=${code}`);
      },
      ...(env.sms ? { verifyOTP: ({ phoneNumber: phone, code }) => checkSmsCode(phone, code) } : {}),
      signUpOnVerification: { getTempEmail: phoneEmail, getTempName: () => "New member" },
    }),
    nextCookies(),
  ],
});

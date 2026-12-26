import { NextResponse, type NextRequest } from "next/server";

/** Gives every page a one-time code that its scripts must carry. An injected script has no code and does not run. */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.razorpay.com",
    "font-src 'self'",
    `connect-src 'self' https://*.razorpay.com${dev ? " ws:" : ""}`,
    "frame-src https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'", "base-uri 'self'", "form-action 'self' https://api.razorpay.com", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|media/|healthz|favicon|icon).*)"] };

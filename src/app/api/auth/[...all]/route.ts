import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { keepAttempt, pickAttempt, tidyAttempt } from "@/lib/sign-in-attempts";

const handler = toNextJsHandler(auth);

export async function POST(req: Request) {
  return keepAttempt(await handler.POST(req));
}
export async function GET(req: Request) {
  if (!new URL(req.url).pathname.startsWith("/api/auth/callback/")) return handler.GET(req);
  const attempt = pickAttempt(req);
  return tidyAttempt(await handler.GET(attempt.request), attempt);
}

/**
 * Better Auth keeps one signed cookie for the Google or Apple sign-in in progress, so starting a second one
 * (another tab, or going back and clicking again) breaks the first. Here each start also gets a cookie of its
 * own, and the return trip uses the one that belongs to it. Better Auth still checks the signature and that the
 * value equals the returned state, so a sign-in can only be finished in the browser that started it.
 */
const STATE = /^((?:__Secure-)?better-auth\.state)=([^;]+)(;.*)$/;
const nameFor = (base: string, state: string) => `${base}.${state.replace(/[^\w-]/g, "").slice(0, 16)}`;

export function keepAttempt(res: Response) {
  const own = res.headers.getSetCookie().flatMap((line) => {
    const [, base, value, attributes] = STATE.exec(line) ?? [];
    return base && value && !/max-age=0/i.test(attributes!)
      ? [`${nameFor(base, decodeURIComponent(value))}=${value}${attributes}`] : [];
  });
  if (!own.length) return res;
  const headers = new Headers(res.headers);
  for (const line of own) headers.append("set-cookie", line);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

type Attempt = { request: Request; cookie: string | null; noCookies: boolean };

export function pickAttempt(req: Request): Attempt {
  const state = new URL(req.url).searchParams.get("state") ?? "";
  const cookies = (req.headers.get("cookie") ?? "").split(/;\s*/).filter(Boolean);
  const isState = (c: string) => /^(?:__Secure-)?better-auth\.state[.=]/.test(c);
  for (const base of ["__Secure-better-auth.state", "better-auth.state"]) {
    const name = nameFor(base, state), found = state && cookies.find((c) => c.startsWith(`${name}=`));
    if (!found) continue;
    const headers = new Headers(req.headers);
    headers.set("cookie", [...cookies.filter((c) => !isState(c)), `${base}=${found.slice(name.length + 1)}`].join("; "));
    return { request: new Request(req, { headers }), cookie: name, noCookies: false };
  }
  return { request: req, cookie: null, noCookies: !cookies.some(isState) };
}

/** Removes the used cookie, and says so when the browser returned without any: it is probably blocking them. */
export function tidyAttempt(res: Response, { cookie, noCookies }: Attempt) {
  const headers = new Headers(res.headers), to = headers.get("location");
  if (cookie) headers.append("set-cookie", `${cookie}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${cookie.startsWith("__Secure-") ? "; Secure" : ""}`);
  if (to?.includes("error=state_mismatch")) {
    console.warn(`Sign-in refused: ${noCookies ? "the browser sent no sign-in cookie" : "the sign-in cookie was for another attempt"}`);
    if (noCookies) headers.set("location", to.replace("error=state_mismatch", "error=no_cookie"));
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

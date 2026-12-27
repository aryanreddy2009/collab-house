import { spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import sharp from "sharp";

/** Runs the built site against an empty test database and walks through it as a creator and a brand. */
const DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/collab_test";
let server: ChildProcess, log = "";
const pool = new Pool({ connectionString: DATABASE_URL });
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  expect(DATABASE_URL).toContain("_test");
  await pool.query(`truncate "user", action_limit, rate_limit, verification, launch_premium cascade`);
  server = spawn("node_modules/.bin/next", ["start", "-p", "3100"], { env: { ...process.env, DATABASE_URL, SITE_URL: "http://localhost:3100", AUTH_SECRET: "e2e-only-secret-e2e-only-secret-00", RAZORPAY_KEY_ID: "", GOOGLE_CLIENT_ID: "e2e", GOOGLE_CLIENT_SECRET: "e2e" } });
  for (const out of [server.stdout!, server.stderr!]) out.on("data", (d) => { log += d; });
  await expect.poll(() => fetch("http://localhost:3100/healthz").then((r) => r.status, () => 0), { timeout: 20_000 }).toBe(200);
});
test.afterAll(async () => { server.kill(); await pool.end(); });

const problems: string[] = [];
const watch = (p: Page) => { p.on("console", (m) => { if (/Content Security Policy|Hydration|hydrat/i.test(m.text())) problems.push(m.text()); }); p.on("pageerror", (e) => problems.push(String(e))); };
const shot = (p: Page, name: string) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null;

test("a creator and a brand meet, agree and stay private", async ({ browser }) => {
  const c = await (await browser.newContext()).newPage(), b = await (await browser.newContext()).newPage();
  watch(c); watch(b);

  // The creator joins by phone.
  await c.goto("/"); await c.locator(".joins").getByRole("link", { name: "Join as a creator" }).click();
  await expect(c.getByRole("heading", { name: "Join as a creator" })).toBeVisible(); await c.getByRole("button", { name: "Phone number" }).click();
  await c.getByLabel("Mobile number").fill("98765 43210"); await c.getByRole("button", { name: "Send code" }).click();
  await expect.poll(() => log.match(/to=\+919876543210 code=(\d{6})/)?.[1]).toBeTruthy();
  await c.getByLabel("Code sent to").fill("000000"); await c.getByRole("button", { name: "Confirm code" }).click();
  await expect(c.getByRole("alert").filter({ hasText: /\w/ })).toBeVisible();
  await c.getByLabel("Code sent to").fill(log.match(/to=\+919876543210 code=(\d{6})/)![1]!); await c.getByRole("button", { name: "Confirm code" }).click();
  await c.waitForURL("**/welcome?as=creator");
  await c.getByLabel("Name shown").fill("Asha Test"); await c.locator("[name=kind]").selectOption("model");
  await c.getByLabel("Headline").fill("Runway and print, based in Pune"); await c.getByLabel("City").fill("Pune"); await c.locator("[name=state]").selectOption("Maharashtra");
  await c.getByLabel("Lowest price").fill("43217"); await c.getByLabel("Highest price").fill("87653");
  await c.getByLabel("Profile link 1").fill("https://www.instagram.com/example"); await c.getByLabel("Followers 1").fill("52000");
  await c.getByLabel("Hindi").check(); await c.getByLabel("Reel or short video").check();
  await c.getByLabel(/18 or over/).check();
  await c.getByRole("button", { name: "Create my profile" }).click();
  await expect(c.getByText("Choose at least one topic")).toBeVisible();
  await expect(c.getByLabel("Name shown")).toHaveValue("Asha Test"); // nothing typed is lost
  await c.getByLabel("Fashion", { exact: true }).check(); await c.getByRole("button", { name: "Create my profile" }).click();
  await c.waitForURL("**/dashboard"); await shot(c, "creator-dashboard");
  await c.goto("/premium"); await expect(c.getByText("Your free Premium is on until")).toBeVisible(); await shot(c, "premium-free");

  // They fill in their portfolio.
  await c.goto("/portfolio"); await c.getByLabel("Average views on a post").fill("31,731"); await c.getByLabel("Engagement rate").fill("6.3");
  await c.getByLabel("Women").fill("71"); await c.getByLabel("Men (%)", { exact: true }).fill("71"); await c.getByLabel("18 to 24").fill("58");
  await c.getByLabel("Place 1", { exact: true }).fill("Nagpur"); await c.getByLabel("Place 1, share").fill("37");
  await c.getByRole("button", { name: "Save insights" }).click(); await expect(c.getByText("more than 100%")).toBeVisible();
  await c.getByLabel("Men (%)", { exact: true }).fill("29"); await c.getByRole("button", { name: "Save insights" }).click(); await expect(c.getByText("Insights saved")).toBeVisible();
  await c.getByLabel("Title").fill("Monsoon lookbook"); await c.getByLabel("Brand (optional)").fill("Rain Co"); await c.getByLabel("Views (optional)").fill("88321");
  await c.locator("[name=image]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await sharp({ create: { width: 600, height: 750, channels: 3, background: "#7c0a20" } }).png().toBuffer() });
  await c.getByRole("button", { name: "Add work" }).click(); await expect(c.getByText("1 of 12 shown")).toBeVisible(); await shot(c, "portfolio-edit");
  await c.getByRole("link", { name: "See your portfolio page" }).click(); await expect(c.getByRole("link", { name: "Edit portfolio" })).toBeVisible();
  await expect(c.getByText("Nagpur")).toBeVisible(); const folio = new URL(c.url()).pathname;

  // The brand joins by email and confirms the address.
  await b.goto("/login?new=1"); await b.getByLabel("Email", { exact: true }).fill("brand@example.com"); await b.getByLabel("Password").fill("a-long-password-1");
  await b.getByRole("button", { name: "Join with email" }).click(); await expect(b.getByText("Check your email")).toBeVisible();
  await b.goto(log.match(/to=brand@example\.com[\s\S]*?(http:\/\/localhost:3100\S+)/)![1]!);
  await b.waitForURL("**/welcome"); await b.getByRole("link", { name: "Continue as a brand" }).click();
  await b.getByLabel("Brand name").fill("Test Threads"); await b.locator("[name=industry]").selectOption("Fashion and apparel");
  await b.getByLabel("City").fill("Pune"); await b.locator("[name=state]").selectOption("Maharashtra"); await b.getByLabel(/18 or over/).check();
  await b.getByRole("button", { name: "Create my profile" }).click(); await b.waitForURL("**/dashboard");

  // Everything the brand's browser receives from here on is searched for the private price.
  const bodies: Promise<string>[] = [];
  b.on("response", (r) => { if (r.url().startsWith("http://localhost:3100")) bodies.push(r.text().catch(() => "")); });
  await b.goto(folio); await expect(b.getByText("31.7K")).toBeVisible(); await expect(b.getByText("88.3K views")).toBeVisible();
  await expect(b.getByText("Nagpur")).toBeVisible(); await expect(b.getByText("ask for a screenshot")).toBeVisible();
  await b.goto("/creators?budget=25000"); await expect(b.getByText("No creators match")).toBeVisible();
  await b.goto("/creators?budget=50000&city=pune&kind=model"); await b.getByRole("link", { name: "Asha Test" }).click();
  await b.waitForURL("**/creators/asha-test-*"); await b.locator("[name=collabType]").selectOption("reel"); await b.getByLabel("Title").fill("Festive reels"); await b.getByLabel("Brief").fill("Three reels over two weeks, used on our own page.");
  await b.getByLabel("Your offer").fill("30000"); await b.getByRole("button", { name: "Send offer" }).click();
  await b.waitForURL("**/deals/*"); const dealUrl = b.url(); await expect(b.getByText("₹30,299")).toBeVisible();

  await c.goto(dealUrl); await expect(c.getByText("below your private lowest price")).toBeVisible();
  await c.getByLabel("Or name another price").fill("50000"); await c.getByRole("button", { name: "Send new price" }).click();
  await expect(c.getByText("Waiting for their answer")).toBeVisible(); await expect(c.getByText("₹48,500")).toBeVisible();

  await b.reload(); await b.getByRole("button", { name: "Pay it for them" }).click(); await expect(b.getByText("₹51,799")).toBeVisible();
  await b.getByLabel(/I understand this agreement/).check(); await b.getByRole("button", { name: "Accept ₹50,000" }).click();
  await expect(b.getByText("Agreed, ready for you to pay")).toBeVisible(); await b.getByRole("button", { name: "Pay ₹51,799" }).click();
  await expect(b.getByText("not switched on yet")).toBeVisible();
  await b.getByLabel("Your message").fill("<script>alert(1)</script> hello"); await b.getByRole("button", { name: "Send message" }).click();
  await expect(b.locator(".msg")).toContainText("<script>alert(1)</script> hello"); await shot(b, "deal-brand");
  await c.reload(); await expect(c.getByText("Paid by the brand")).toBeVisible();
  expect((await Promise.all(bodies)).join("\n")).not.toMatch(/43217|87653|43,217|87,653/);

  // Someone else cannot open the deal, and pages that need an account send visitors away.
  const x = await (await browser.newContext()).newPage(); watch(x);
  await x.goto(dealUrl); await expect(x).toHaveURL(/login/); await x.goto("/admin"); await expect(x.getByText("We cannot find that page")).toBeVisible();
  const html = await (await x.request.get(b.url().replace(/deals.*/, "creators?budget=50000"))).text();
  expect(html).toContain("budget filter is not applied"); expect(html).not.toMatch(/43217|9876543210|brand@example/);
  const open = await (await x.request.get(folio)).text();
  expect(open).toContain("Monsoon lookbook"); expect(open).toContain("Insights are for brands"); expect(open).not.toMatch(/Nagpur|31\.7|31731|88\.3|88321|6\.3%|43217/);
  await x.goto("/portfolio"); await expect(x).toHaveURL(/login/);
  for (const path of ["/", "/campaigns", "/brands", "/premium", "/terms", "/privacy", "/refunds", "/contact", "/login"]) expect((await x.goto(path))!.status()).toBe(200);
  await x.setViewportSize({ width: 375, height: 800 });
  for (const path of ["/", "/creators", "/login", "/premium", "/terms", "/contact", folio]) { await x.goto(path); expect(await x.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375); }

  for (const p of [c, b]) { await p.setViewportSize({ width: 375, height: 800 }); for (const path of p === c ? [folio, "/portfolio"] : [folio]) { await p.goto(path); expect(await p.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375); } }

  // Deleting the account removes the profile.
  await b.goto(dealUrl); await b.getByRole("button", { name: "Cancel deal" }).click(); await expect(b.getByRole("strong")).toHaveText("Cancelled");
  await c.goto("/settings"); await c.getByLabel("Type DELETE").fill("DELETE"); await c.getByRole("button", { name: "Delete my account" }).click(); await c.waitForURL("**/?deleted=1");
  for (const table of ["creator_rate", "creator_insight", "portfolio_item"]) expect((await pool.query(`select 1 from ${table}`)).rowCount, table).toBe(0);
  expect(problems).toEqual([]);
});

test("sign-in slows down after repeated wrong passwords", async ({ request }) => {
  const codes: number[] = [];
  for (let i = 0; i < 12; i++) codes.push((await request.post("/api/auth/sign-in/email", { headers: { origin: "http://localhost:3100", "x-forwarded-for": "203.0.113.9" }, data: { email: "nobody@example.com", password: "wrong-password" } })).status());
  expect(codes[0]).toBe(401); expect(codes.at(-1)).toBe(429);
});

test("Google sign-in survives the trip", async ({ page, playwright }) => {
  let starts = 0, state = "";
  page.on("request", (r) => { if (r.url().endsWith("/sign-in/social")) starts++; });
  // Google is never reached. An empty answer leaves the page where it is, as while a slow connection waits.
  await page.route("https://accounts.google.com/**", (r) => { state = new URL(r.request().url()).searchParams.get("state")!; return r.fulfill({ status: 204 }); });
  await page.goto("/login");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await google.click({ noWaitAfter: true });
  await expect.poll(() => state).toBeTruthy();
  await expect(google).toBeDisabled(); expect(starts).toBe(1);

  const cookie = (await page.context().cookies()).find((c) => c.name.endsWith(".state"))!;
  expect(cookie.expires - Date.now() / 1000).toBeGreaterThan(500);

  // A finished trip gets as far as checking the code with Google, also when a newer one was started since.
  const api = page.context().request;
  const back = async (s: string, from = api) => (await from.get(`/api/auth/callback/google?code=fake&state=${s}`, { maxRedirects: 0 })).headers().location;
  const start = async () => new URL((await (await api.post("/api/auth/sign-in/social", { headers: { origin: "http://localhost:3100" }, data: { provider: "google", callbackURL: "/dashboard", errorCallbackURL: "/login" } })).json()).url).searchParams.get("state")!;
  expect(await back(state)).toContain("invalid_code");
  const older = await start(), newer = await start();
  expect(await back(older)).toContain("invalid_code"); expect(await back(newer)).toContain("invalid_code");
  // Each can be used once, and only in the browser that started it.
  expect(await back(older)).not.toContain("invalid_code");
  const stolen = await start(), other = await playwright.request.newContext({ baseURL: "http://localhost:3100" });
  expect(await back(stolen, other)).toContain("no_cookie");
  await page.context().addCookies([{ name: `better-auth.state.${"x".repeat(16)}`, value: "x".repeat(32) + ".forged", url: "http://localhost:3100" }]);
  expect(await back("x".repeat(32))).not.toContain("invalid_code");
  for (let i = 0; i < 6; i++) expect(await start()).toBeTruthy(); // ordinary retries are not locked out
  await page.goto("/login?error=state_mismatch");
  await expect(page.getByText("took too long")).toBeVisible();
});

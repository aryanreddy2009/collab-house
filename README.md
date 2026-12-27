# Collab House (working name)

A website where influencers, models and other creators meet brands, agree a deal and get paid online.
The look lives in `src/app/globals.css` and the 3D opening scene in `src/components/rings-scene.ts`. The name, price and fees are in `src/lib/config.ts`.

| Deal amount | Brand pays | Creator pays |
| --- | --- | --- |
| Up to ₹1,500 | 2%, at least ₹49 and at most ₹299 | nothing |
| Above ₹1,500 | the same | 5%, or 3% with Premium, unless the brand chooses to cover it |

Creator Premium is ₹299 a month. The first 100 creators get it free for three months; it then stops without a charge. Creators' asking ranges are private: they decide who appears in a budget search
and are never sent to a browser other than the creator's own.

Each creator has a portfolio at `/creators/[handle]/portfolio`, edited at `/portfolio`. Everyone sees the work. Audience insights and the results of past work are only sent to signed-in brands and to the creator; `src/lib/insights.ts` is the only place that reads them.

## Put it online

1. Sign in to [Render](https://dashboard.render.com) with GitHub and give it access to this repository.
2. Choose **New > Blueprint** and pick this repository. Render reads `render.yaml`.
3. Click **Deploy Blueprint**. Then add keys on the service's **Environment** page, with the names in `.env.example`.
   A feature without its keys stays off, so you can add them one at a time.
   At least one way to sign in is needed: Google, Apple, email or phone.

| Feature | Where to get the keys | Address to give them |
| --- | --- | --- |
| Google sign-in | Google Cloud Console, OAuth client (web) | `SITE_URL/api/auth/callback/google` |
| Apple sign-in | Apple Developer (paid membership), Services ID | `SITE_URL/api/auth/callback/apple` |
| Email | Resend, with your domain verified | |
| Phone codes | Twilio Verify | |
| Payments | Razorpay, with Route and Subscriptions turned on, and a monthly ₹299 plan | webhook `SITE_URL/api/webhooks/razorpay` for `order.paid` and all `subscription.*` events |

Before real members join: move both Render plans off free, turn on database backups, use Razorpay live keys, fill in the
operator and grievance details, and have a lawyer read the terms and an accountant check GST and TDS on platform deals.

To pay a creator, open `/admin`, create their linked account in the Razorpay dashboard, and paste its id.

## Work on it

Needs Node 22 and PostgreSQL.

```sh
npm ci
cp .env.example .env.local     # set DATABASE_URL and AUTH_SECRET
export DATABASE_URL=...        # the same database, for the next two commands
npm run db:migrate
npm run db:seed                # made-up people; local databases only
npm run dev                    # sign-in codes and email links are printed in the terminal
```

`npm test` runs the rules and database tests. `npm run build && npm run test:e2e` walks through the site in a browser.
Both use a database whose name ends in `_test` (`TEST_DATABASE_URL`) and wipe it.

## Rules to keep

- `creator_rate` holds asking ranges. Only `src/lib/rates.ts` and the budget condition in `src/lib/search.ts` may touch it.
- Every change to a deal goes through `allowedActions` in `src/lib/deal-logic.ts`.
- A payment counts only after Razorpay's own API confirms it, never on the browser's word.
- Change `TERMS_VERSION` whenever the terms or fees change. Members are then asked to accept again.

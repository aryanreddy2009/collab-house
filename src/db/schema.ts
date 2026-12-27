import { sql } from "drizzle-orm";
import {
  bigint, boolean, check, customType, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();

/* ---------- Sign-in (tables used by Better Auth) ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  phoneNumber: text("phone_number").unique(),
  phoneNumberVerified: boolean("phone_number_verified"),
  role: text("role", { enum: ["creator", "brand"] }),
  suspended: boolean("suspended").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ---------- Shared ---------- */

/** Limits for our own actions (messages, applications, SMS codes). */
export const actionLimit = pgTable("action_limit", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
});

export const consent = pgTable("consent", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  termsVersion: text("terms_version").notNull(),
  acceptedAt: ts("accepted_at").notNull().defaultNow(),
});

/** Images are re-encoded before they are stored, so no uploaded file is ever served as it arrived. */
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  bytes: bytea("bytes").notNull(),
  createdAt: createdAt(),
}, (t) => [index("media_owner_idx").on(t.ownerId)]);

/* ---------- Creators ---------- */

export const creatorProfile = pgTable("creator_profile", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  handle: text("handle").notNull().unique(),
  displayName: text("display_name").notNull(),
  kind: text("kind").notNull(),
  headline: text("headline").notNull(),
  bio: text("bio").notNull().default(""),
  city: text("city").notNull(),
  state: text("state").notNull(),
  willTravel: boolean("will_travel").notNull().default(false),
  gender: text("gender"),
  languages: text("languages").array().notNull().default(sql`'{}'`),
  niches: text("niches").array().notNull().default(sql`'{}'`),
  collabTypes: text("collab_types").array().notNull().default(sql`'{}'`),
  /** Largest single audience, copied here so search can filter and sort on it. */
  topFollowers: integer("top_followers").notNull().default(0),
  avatarId: uuid("avatar_id").references(() => media.id, { onDelete: "set null" }),
  verified: boolean("verified").notNull().default(false),
  published: boolean("published").notNull().default(true),
  premiumUntil: ts("premium_until"),
  createdAt: createdAt(),
}, (t) => [
  index("creator_state_city_idx").on(t.state, t.city),
  index("creator_followers_idx").on(t.topFollowers),
  index("creator_niches_idx").using("gin", t.niches),
  index("creator_collab_idx").using("gin", t.collabTypes),
]);

/**
 * PRIVATE. A creator's asking range, in rupees.
 * Kept apart from creator_profile so that reading a profile can never read the price.
 * Only src/lib/rates.ts and the budget condition in src/lib/search.ts may use this table.
 */
export const creatorRate = pgTable("creator_rate", {
  creatorId: uuid("creator_id").primaryKey().references(() => creatorProfile.id, { onDelete: "cascade" }),
  minRupees: integer("min_rupees").notNull(),
  maxRupees: integer("max_rupees").notNull(),
}, (t) => [
  index("creator_rate_min_idx").on(t.minRupees),
  check("rate_range", sql`${t.minRupees} >= 0 and ${t.maxRupees} >= ${t.minRupees}`),
]);

export const socialAccount = pgTable("social_account", {
  creatorId: uuid("creator_id").notNull().references(() => creatorProfile.id, { onDelete: "cascade" }),
  platform: text("platform").notNull(),
  url: text("url").notNull(),
  followers: integer("followers").notNull(),
}, (t) => [primaryKey({ columns: [t.creatorId, t.platform] })]);

export const portfolioItem = pgTable("portfolio_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  creatorId: uuid("creator_id").notNull().references(() => creatorProfile.id, { onDelete: "cascade" }),
  mediaId: uuid("media_id").notNull().references(() => media.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  link: text("link"),
  brandName: text("brand_name"),
  collabType: text("collab_type"),
  /** Results of the work. Like creator_insight, these are only for brands. */
  views: integer("views"),
  likes: integer("likes"),
  createdAt: createdAt(),
}, (t) => [index("portfolio_creator_idx").on(t.creatorId)]);

export type Insights = {
  /** By platform. A creator may leave out any number. */
  platforms: Record<string, { views?: number; reach?: number; engagement?: number }>;
  /** Percentages of the audience. */
  women?: number; men?: number;
  ages: Record<string, number>;
  places: { name: string; share: number }[];
};
/** Audience figures the creator copied from their own accounts. Only src/lib/insights.ts reads this table. */
export const creatorInsight = pgTable("creator_insight", {
  creatorId: uuid("creator_id").primaryKey().references(() => creatorProfile.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Insights>().notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const profileView = pgTable("profile_view", {
  creatorId: uuid("creator_id").notNull().references(() => creatorProfile.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  views: integer("views").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.creatorId, t.day] })]);

export const premiumSubscription = pgTable("premium_subscription", {
  id: text("id").primaryKey(), // Razorpay subscription id
  creatorId: uuid("creator_id").notNull().references(() => creatorProfile.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  currentEnd: ts("current_end"),
  /** The creator asked to stop. Razorpay keeps reporting "active" until the paid month ends. */
  stopping: boolean("stopping").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("premium_creator_idx").on(t.creatorId)]);

/** One row for each free Premium place given at launch. A place stays used when its creator leaves. */
export const launchPremium = pgTable("launch_premium", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  creatorId: uuid("creator_id").unique().references(() => creatorProfile.id, { onDelete: "set null" }),
  until: ts("until").notNull(),
  createdAt: createdAt(),
});

/** Bank details are held by Razorpay. We keep only the reference to the creator's account there. */
export const payoutAccount = pgTable("payout_account", {
  creatorId: uuid("creator_id").primaryKey().references(() => creatorProfile.id, { onDelete: "cascade" }),
  razorpayAccountId: text("razorpay_account_id").unique(),
  requestedAt: ts("requested_at").notNull().defaultNow(),
});

/* ---------- Brands ---------- */

export const brandProfile = pgTable("brand_profile", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  handle: text("handle").notNull().unique(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  website: text("website"),
  about: text("about").notNull().default(""),
  city: text("city").notNull(),
  state: text("state").notNull(),
  logoId: uuid("logo_id").references(() => media.id, { onDelete: "set null" }),
  verified: boolean("verified").notNull().default(false),
  published: boolean("published").notNull().default(true),
  createdAt: createdAt(),
});

export const savedCreator = pgTable("saved_creator", {
  brandId: uuid("brand_id").notNull().references(() => brandProfile.id, { onDelete: "cascade" }),
  creatorId: uuid("creator_id").notNull().references(() => creatorProfile.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.brandId, t.creatorId] })]);

export const campaign = pgTable("campaign", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => brandProfile.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  collabType: text("collab_type").notNull(),
  niche: text("niche").notNull(),
  city: text("city"),
  state: text("state"),
  budgetMaxRupees: integer("budget_max_rupees").notNull(),
  minFollowers: integer("min_followers").notNull().default(0),
  applyBy: date("apply_by").notNull(),
  open: boolean("open").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("campaign_open_idx").on(t.open, t.applyBy)]);

/* ---------- Deals ---------- */

export const deal = pgTable("deal", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").references(() => campaign.id, { onDelete: "set null" }),
  creatorId: uuid("creator_id").notNull().references(() => creatorProfile.id),
  brandId: uuid("brand_id").notNull().references(() => brandProfile.id),
  startedBy: text("started_by", { enum: ["creator", "brand"] }).notNull(),
  collabType: text("collab_type").notNull(),
  title: text("title").notNull(),
  brief: text("brief").notNull(),
  dueOn: date("due_on"),
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
  lastOfferBy: text("last_offer_by", { enum: ["creator", "brand"] }).notNull(),
  status: text("status", {
    enum: ["offered", "accepted", "paid", "delivered", "completed", "declined", "cancelled"],
  }).notNull().default("offered"),
  /** Fixed when the deal is accepted, so later changes to fees never touch an agreed deal. */
  commissionPaise: bigint("commission_paise", { mode: "number" }),
  platformFeePaise: bigint("platform_fee_paise", { mode: "number" }),
  /** The brand chose to pay the creator's commission, so the creator receives the full amount. */
  brandCoversCommission: boolean("brand_covers_commission").notNull().default(false),
  razorpayOrderId: text("razorpay_order_id").unique(),
  razorpayPaymentId: text("razorpay_payment_id").unique(),
  deliveryLink: text("delivery_link"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [
  index("deal_creator_idx").on(t.creatorId, t.updatedAt),
  index("deal_brand_idx").on(t.brandId, t.updatedAt),
  check("deal_amount", sql`${t.amountPaise} >= 0`),
  // One live application per creator per campaign.
  uniqueIndex("deal_campaign_creator_idx").on(t.campaignId, t.creatorId),
]);

/** Written once and never edited: who did what to a deal, and when. */
export const dealEvent = pgTable("deal_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  dealId: uuid("deal_id").notNull().references(() => deal.id, { onDelete: "cascade" }),
  actor: text("actor", { enum: ["creator", "brand", "system"] }).notNull(),
  type: text("type").notNull(),
  amountPaise: bigint("amount_paise", { mode: "number" }),
  createdAt: createdAt(),
}, (t) => [index("deal_event_deal_idx").on(t.dealId, t.createdAt)]);

export const message = pgTable("message", {
  id: uuid("id").primaryKey().defaultRandom(),
  dealId: uuid("deal_id").notNull().references(() => deal.id, { onDelete: "cascade" }),
  sender: text("sender", { enum: ["creator", "brand"] }).notNull(),
  body: text("body").notNull(),
  createdAt: createdAt(),
}, (t) => [index("message_deal_idx").on(t.dealId, t.createdAt)]);

export const report = pgTable("report", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: text("reporter_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  targetUserId: text("target_user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: createdAt(),
});

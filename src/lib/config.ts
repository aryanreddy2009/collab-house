/** Business settings. Change the name, price or fees here. */
export const SITE_NAME = "Collab House";
export const PREMIUM_RUPEES = 299;

/** Deals up to and including this amount have no fees at all. Above it, both fees below apply. */
export const FREE_DEAL_RUPEES = 1500;
/** Flat fee the brand pays on top of the deal. */
export const BRAND_FEE_RUPEES = 299;
/** Taken from the creator's payout, unless the brand chooses to cover it. */
export const COMMISSION_PERCENT = 5;

export const MIN_DEAL_RUPEES = 100;
export const MAX_DEAL_RUPEES = 5_000_000;

export const FREE = { applicationsPerMonth: 5, portfolioItems: 3 };
export const PREMIUM = { portfolioItems: 12 };

/** Change this whenever the terms change: everyone is asked to accept the new version. */
export const TERMS_VERSION = "2026-12-26";

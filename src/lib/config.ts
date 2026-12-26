/** Business settings. Change the name, price or fees here. */
export const SITE_NAME = "Collab House";
export const PREMIUM_RUPEES = 299;

/** The brand pays this share of every paid deal on top of it, within the two limits. */
export const BRAND_FEE = { percent: 2, minRupees: 49, maxRupees: 299 };
/** Taken from the creator's payout, unless the brand chooses to cover it. */
export const COMMISSION_PERCENT = 5;
export const PREMIUM_COMMISSION_PERCENT = 3;
/** Creators pay no commission on deals up to and including this amount. */
export const NO_COMMISSION_RUPEES = 1500;

/** The first creators to join get Premium free. It then stops: nobody is charged without asking for it. */
export const LAUNCH_OFFER = { creators: 100, months: 3 };

export const MIN_DEAL_RUPEES = 100;
export const MAX_DEAL_RUPEES = 5_000_000;

export const FREE = { applicationsPerMonth: 5, portfolioItems: 3 };
export const PREMIUM = { portfolioItems: 12 };

/** Change this whenever the terms change: everyone is asked to accept the new version. Add ".2" for a second change in a day. */
export const TERMS_VERSION = "2026-12-26.2";

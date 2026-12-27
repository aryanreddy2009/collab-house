/** The fixed lists used by forms, filters and validation. Edit here to change them everywhere. */

export const COLLAB_GROUPS = [
  { group: "Social content", types: [
    ["sponsored-post", "Sponsored post"], ["reel", "Reel or short video"], ["story", "Story"],
    ["youtube-dedicated", "Dedicated YouTube video"], ["youtube-integration", "YouTube integration"],
    ["live-stream", "Live stream"], ["podcast", "Podcast feature"], ["blog", "Blog or article"],
    ["ugc", "User-generated content (UGC)"], ["review", "Product review or unboxing"],
    ["giveaway", "Giveaway or contest"], ["takeover", "Account takeover"],
    ["partnership-ad", "Paid partnership ad (whitelisting)"],
  ] },
  { group: "Longer partnerships", types: [
    ["ambassador", "Brand ambassador"], ["affiliate", "Affiliate or referral"],
    ["co-created", "Co-created product or line"], ["retainer", "Monthly content retainer"],
    ["barter", "Barter or product exchange"],
  ] },
  { group: "Modelling and shoots", types: [
    ["print-shoot", "Print or lookbook shoot"], ["catalogue", "E-commerce catalogue"],
    ["runway", "Runway or fashion show"], ["commercial", "TV or digital commercial"],
    ["fitting", "Fitting or showroom"], ["music-video", "Music video"], ["voice-over", "Voice-over"],
  ] },
  { group: "Events and places", types: [
    ["store-visit", "Store launch or visit"], ["event-appearance", "Event appearance"],
    ["event-hosting", "Event hosting or emcee"], ["performance", "Live performance"],
    ["travel-stay", "Travel or hotel stay"], ["food-tasting", "Restaurant or café feature"],
    ["workshop", "Workshop or talk"], ["charity", "Cause or charity campaign"],
  ] },
] as const;

type Pair = readonly [string, string];
export const COLLAB_TYPES: readonly Pair[] = COLLAB_GROUPS.flatMap((g) => g.types as readonly Pair[]);

export const KINDS: readonly Pair[] = [
  ["influencer", "Influencer"], ["model", "Model"], ["ugc-creator", "UGC creator"], ["youtuber", "YouTuber"],
  ["actor", "Actor"], ["artist", "Artist or musician"], ["athlete", "Athlete"], ["photographer", "Photographer"],
  ["podcaster", "Podcaster"], ["expert", "Expert or educator"],
];

export const NICHES: readonly Pair[] = [
  ["fashion", "Fashion"], ["beauty", "Beauty and skincare"], ["fitness", "Fitness and health"], ["food", "Food"],
  ["travel", "Travel"], ["tech", "Technology"], ["finance", "Finance and business"], ["education", "Education"],
  ["gaming", "Gaming"], ["comedy", "Comedy and entertainment"], ["music", "Music and dance"],
  ["parenting", "Parenting and family"], ["home", "Home and décor"], ["auto", "Automobiles"], ["sports", "Sports"],
  ["art", "Art and design"], ["photography", "Photography"], ["pets", "Pets"], ["sustainability", "Sustainability"],
  ["spirituality", "Spirituality and wellness"], ["lifestyle", "Lifestyle"],
];

export const PLATFORMS: readonly Pair[] = [
  ["instagram", "Instagram"], ["youtube", "YouTube"], ["facebook", "Facebook"], ["x", "X"], ["linkedin", "LinkedIn"],
  ["snapchat", "Snapchat"], ["threads", "Threads"], ["pinterest", "Pinterest"], ["moj", "Moj"], ["sharechat", "ShareChat"],
  ["telegram", "Telegram"], ["twitch", "Twitch"],
];

/** A profile link must point at the platform it claims to be. */
export const PLATFORM_HOSTS: Record<string, string[]> = {
  instagram: ["instagram.com"], youtube: ["youtube.com"], facebook: ["facebook.com"], x: ["x.com", "twitter.com"],
  linkedin: ["linkedin.com"], snapchat: ["snapchat.com"], threads: ["threads.net", "threads.com"],
  pinterest: ["pinterest.com"], moj: ["mojapp.in"], sharechat: ["sharechat.com"], telegram: ["t.me"], twitch: ["twitch.tv"],
};

export const AGE_BANDS: readonly Pair[] = [["13-17", "13 to 17"], ["18-24", "18 to 24"], ["25-34", "25 to 34"], ["35-44", "35 to 44"], ["45+", "45 and over"]];

export const LANGUAGES: readonly Pair[] = [
  "Hindi", "English", "Telugu", "Tamil", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati", "Punjabi", "Odia",
  "Assamese", "Urdu", "Konkani", "Bhojpuri",
].map((l) => [l.toLowerCase(), l] as const);

export const GENDERS: readonly Pair[] = [["woman", "Woman"], ["man", "Man"], ["non-binary", "Non-binary"]];

export const STATES: readonly Pair[] = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
].map((s) => [s, s] as const);

export const FOLLOWER_BANDS: readonly Pair[] = [
  ["1000", "1,000+"], ["10000", "10,000+"], ["50000", "50,000+"], ["100000", "1 lakh+"], ["500000", "5 lakh+"],
  ["1000000", "10 lakh+"],
];

/**
 * Brands may only search with these budgets. With a free number box, a brand could repeat the search with
 * slightly different amounts and work out a creator's exact asking price.
 */
export const BUDGETS: readonly Pair[] = [
  ["10000", "₹10,000"], ["25000", "₹25,000"], ["50000", "₹50,000"], ["100000", "₹1 lakh"], ["250000", "₹2.5 lakh"],
  ["500000", "₹5 lakh"], ["1000000", "₹10 lakh"], ["2500000", "₹25 lakh"], ["5000000", "₹50 lakh"],
  ["10000000", "₹1 crore"], ["50000000", "₹5 crore"],
];

export const INDUSTRIES: readonly Pair[] = [
  "Fashion and apparel", "Beauty and personal care", "Food and beverage", "Health and fitness", "Travel and hospitality",
  "Technology", "Finance", "Education", "Media and entertainment", "Retail and e-commerce", "Automotive", "Real estate",
  "Home and furniture", "Jewellery", "Sports", "Agency", "Non-profit", "Other",
].map((s) => [s, s] as const);

export const label = (list: readonly Pair[], key: string) => list.find(([k]) => k === key)?.[1] ?? key;
export const keys = (list: readonly Pair[]) => list.map(([k]) => k);

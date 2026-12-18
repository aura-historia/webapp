export const LANDING_PAGE_FRAGMENTS = {
    hero: "hero",
    coverage: "coverage",
    howItWorks: "how-it-works",
    newsletter: "newsletter",
    faq: "faq",
} as const;

/**
 * Fragments of landing sections that moved to their own page, and where they went. Old links
 * still point at them: the backend sends plan-locked listings with `https://aura-historia.com/#pricing`.
 */
export const MOVED_LANDING_FRAGMENTS = {
    pricing: "/$lng/pricing",
    dealers: "/$lng/partner-program",
} as const;

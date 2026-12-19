// Imported by vite.config.ts, so keep imports relative and free of app runtime code.
import { SUPPORTED_LANGUAGES } from "../../i18n/languages.ts";

/**
 * Pages prerendered at build time for every supported language, without the language prefix.
 * `indexable: false` pages send `noindex` from their route head and stay out of the sitemap.
 * Dynamic source search and profile routes are intentionally excluded; see the public-source
 * discovery guidance before adding a static sitemap or prerender entry for them.
 */
export const STATIC_PAGES = [
    { path: "/", indexable: true },
    { path: "/about-us", indexable: true },
    { path: "/ai-agents", indexable: true },
    // Careers: the index and one entry per role in src/features/careers/content, indexable while
    // the role is open (careerRoles.test.ts checks both).
    { path: "/careers", indexable: true },
    { path: "/careers/co-founder-growth", indexable: true },
    { path: "/compare/1stdibs", indexable: true },
    { path: "/compare/art-price-databases", indexable: true },
    { path: "/compare/artsy", indexable: true },
    { path: "/compare/barnebys", indexable: true },
    { path: "/compare/catawiki", indexable: true },
    { path: "/compare/ebay", indexable: true },
    { path: "/compare/invaluable", indexable: true },
    { path: "/compare/liveauctioneers", indexable: true },
    { path: "/compare/vinted", indexable: true },
    { path: "/imprint", indexable: false },
    { path: "/partner-program", indexable: true },
    { path: "/partner-program/custom-integration", indexable: true },
    { path: "/press", indexable: true },
    { path: "/pricing", indexable: true },
    { path: "/privacy", indexable: false },
    { path: "/terms-and-conditions", indexable: false },
] as const;

/**
 * The page's URL below a language prefix, without a trailing slash: `/de`, `/de/about-us`. Asset
 * serving drops trailing slashes (`assets.htmlHandling` in `cloudflare.config.ts`), so this is the URL that
 * answers without a redirect, matching canonical and hreflang links.
 */
export function localizedStaticPagePath(code: string, path: string): string {
    return path === "/" ? `/${code}` : `/${code}${path}`;
}

export const PRERENDER_PAGES = SUPPORTED_LANGUAGES.flatMap(({ code }) =>
    STATIC_PAGES.map(({ path, indexable }) => ({
        path: localizedStaticPagePath(code, path),
        sitemap: { exclude: !indexable },
    })),
);

import { getPublicListingSourceCoverage, simpleSearchProductListings } from "@/client";
import type { Currency } from "@/data/internal/common/Currency.ts";
import type { Language } from "@/data/internal/common/Language.ts";
import { listingGeographyQuerySerializer } from "@/data/internal/geography/GeographicQuerySerializer.ts";
import {
    HERO_SHOWCASE_MIN_LISTINGS,
    type HeroShowcase,
    type HeroShowcaseStep,
    selectHeroShowcaseListings,
} from "@/data/internal/landing/HeroShowcase.ts";
import { env } from "@/env.ts";
import { resources } from "@/i18n/resources.ts";
import { getApiBaseUrl } from "@/lib/apiBaseUrl.ts";

export type HeroShowcaseInput = {
    readonly language: Language;
    readonly currency: Currency;
};

/** How long the edge keeps a showcase: the wall is a sample of the index, not its latest state. */
export const HERO_SHOWCASE_EDGE_CACHE_TTL_SECONDS = 3600;
/**
 * How long the edge keeps a showcase that is missing steps (a backend error, a timeout, too few
 * listings) or the coverage: short, so it is soon tried again, but long enough that a backend
 * outage is not asked once per visitor.
 */
export const HERO_SHOWCASE_DEGRADED_TTL_SECONDS = 60;
/** How long the edge keeps the covered countries, which are the same for every language. */
export const HERO_SHOWCASE_COVERAGE_TTL_SECONDS = 3600;
/** One page of this size per query; the selection keeps a fraction of it (about 10–45%). */
export const HERO_SHOWCASE_SEARCH_SIZE = 100;
/** The search accepts at most this many countries in one geography predicate. */
const MAX_COUNTRIES = 100;
/** A search that takes longer than this leaves its step out. */
const BACKEND_TIMEOUT_MS = 8000;
/** The coverage runs before the searches, so it gets less time; without it the wall has no countries. */
const COVERAGE_TIMEOUT_MS = 3000;
/**
 * Bump when the selection rules change, so the edge stops serving showcases selected the old way.
 */
const CACHE_VERSION = "v2";

/** The hero's example queries in a language, from the same translations the page types them from. */
export function heroShowcaseQueries(language: Language): string[] {
    const queries: unknown = resources[language].translation.landingPage.hero.wall.queries;
    return Array.isArray(queries)
        ? queries.filter((query): query is string => typeof query === "string").slice(0, 3)
        : [];
}

/** The Workers Cache API's default cache; absent outside workerd, such as in unit tests. */
function getEdgeCache(): Cache | undefined {
    return (globalThis as { caches?: { default?: Cache } }).caches?.default;
}

/**
 * One key per language, currency and query list, on the site's own origin like the agent
 * discovery documents: nothing about the visitor.
 */
export function heroShowcaseCacheKey(
    input: HeroShowcaseInput,
    queries: readonly string[],
    origin: string,
): Request {
    const url = new URL(
        `/__hero-showcase/${CACHE_VERSION}/${input.language}/${input.currency}`,
        origin,
    );
    for (const query of queries) url.searchParams.append("q", query);
    return new Request(url.href);
}

/** The covered countries' own key: one for every language and currency. */
export function heroShowcaseCoverageKey(origin: string): Request {
    return new Request(new URL(`/__hero-showcase/${CACHE_VERSION}/coverage`, origin).href);
}

/**
 * The countries with monitored sources, most sources first, as a geography predicate: only
 * geographic search summaries carry their provider's country. Listings the backend cannot place
 * in a country are left out of the wall. Kept at the edge under its own key, since it does not
 * depend on the language or the currency. `undefined` when the coverage cannot be read: the wall
 * then runs without countries.
 */
async function coveredCountries(
    cache: Cache | undefined,
    origin: string,
): Promise<string[] | undefined> {
    const key = heroShowcaseCoverageKey(origin);
    const cached = cache ? await readCached<string[]>(cache, key) : undefined;
    if (cached) return cached;
    const countries = await fetchCoveredCountries();
    if (cache && countries) await store(cache, key, countries, HERO_SHOWCASE_COVERAGE_TTL_SECONDS);
    return countries;
}

async function fetchCoveredCountries(): Promise<string[] | undefined> {
    try {
        const { data } = await getPublicListingSourceCoverage({
            baseUrl: getApiBaseUrl(env.VITE_API_URL),
            // Anonymous, like the searches: the result is shared at the edge.
            security: [],
            signal: AbortSignal.timeout(COVERAGE_TIMEOUT_MS),
            throwOnError: true,
        });
        const total = ({ sources }: (typeof data.byCountry)[number]) =>
            sources.dealers +
            sources.auctionHouses +
            sources.marketplaces +
            sources.auctionPlatforms;
        const countries = data.byCountry
            .filter((entry) => total(entry) > 0)
            .sort((a, b) => total(b) - total(a))
            .slice(0, MAX_COUNTRIES)
            .map((entry) => entry.country);
        return countries.length > 0 ? countries : undefined;
    } catch {
        return undefined;
    }
}

async function searchStep(
    query: string,
    input: HeroShowcaseInput,
    countries: string[] | undefined,
): Promise<HeroShowcaseStep> {
    const { data } = await simpleSearchProductListings({
        baseUrl: getApiBaseUrl(env.VITE_API_URL),
        // Anonymous: the showcase is the same for every visitor and is cached at the edge.
        security: [],
        query: {
            productQuery: [query],
            size: HERO_SHOWCASE_SEARCH_SIZE,
            language: input.language,
            currency: input.currency,
            ...(countries ? { geography: { countries } } : {}),
        },
        querySerializer: listingGeographyQuerySerializer,
        signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
        throwOnError: true,
    });
    return { query, listings: selectHeroShowcaseListings(data.items, input.language) };
}

async function readCached<T>(cache: Cache, key: Request): Promise<T | undefined> {
    try {
        const cached = await cache.match(key);
        return cached ? ((await cached.json()) as T) : undefined;
    } catch {
        return undefined;
    }
}

async function store(cache: Cache, key: Request, value: unknown, ttl: number): Promise<void> {
    try {
        await cache.put(
            key,
            new Response(JSON.stringify(value), {
                headers: {
                    "Content-Type": "application/json",
                    "Cache-Control": `public, max-age=${ttl}`,
                },
            }),
        );
    } catch {
        // The edge copy is an optimisation; the visitor still gets the showcase.
    }
}

/**
 * Runs each example query against the public search and keeps the listings the wall may show.
 * A query that fails or leaves fewer than `HERO_SHOWCASE_MIN_LISTINGS` listings is left out, so
 * the sequence skips it. A complete showcase (every query, with the countries) is kept at the
 * edge for an hour; any other, empty ones included, for a minute only, so a passing backend error
 * is neither served for an hour nor repeated for every visitor.
 */
export async function loadHeroShowcase(
    input: HeroShowcaseInput,
    origin: string,
): Promise<HeroShowcase> {
    const queries = heroShowcaseQueries(input.language);
    if (queries.length === 0) return { steps: [] };
    const cache = getEdgeCache();
    const key = heroShowcaseCacheKey(input, queries, origin);
    const cached = cache ? await readCached<HeroShowcase>(cache, key) : undefined;
    if (cached) return cached;

    const countries = await coveredCountries(cache, origin);
    const results = await Promise.allSettled(
        queries.map((query) => searchStep(query, input, countries)),
    );
    const steps = results.flatMap((result) =>
        result.status === "fulfilled" && result.value.listings.length >= HERO_SHOWCASE_MIN_LISTINGS
            ? [result.value]
            : [],
    );
    const showcase: HeroShowcase = { steps };

    const complete = countries !== undefined && steps.length === queries.length;
    if (cache) {
        const ttl = complete
            ? HERO_SHOWCASE_EDGE_CACHE_TTL_SECONDS
            : HERO_SHOWCASE_DEGRADED_TTL_SECONDS;
        await store(cache, key, showcase, ttl);
    }
    return showcase;
}

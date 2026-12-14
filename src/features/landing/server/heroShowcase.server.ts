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
/** One page of this size per query; the selection keeps a fraction of it (about 10–45%). */
export const HERO_SHOWCASE_SEARCH_SIZE = 100;
/** The search accepts at most this many countries in one geography predicate. */
const MAX_COUNTRIES = 100;
/** A backend call that takes longer than this leaves its step (or the countries) out. */
const BACKEND_TIMEOUT_MS = 8000;
/**
 * Bump when the selection rules change, so the edge stops serving showcases selected the old way.
 */
const CACHE_VERSION = "v1";

/** The hero's example queries in a language, from the same translations the page types them from. */
export function heroShowcaseQueries(language: Language): string[] {
    const queries: unknown = resources[language].translation.landingPage.hero.wall.queries;
    return Array.isArray(queries)
        ? queries.filter((query): query is string => typeof query === "string").slice(0, 3)
        : [];
}

// TEMPORARY DIAGNOSTIC (PR #1537): why the preview deployment's wall stays empty. Collects
// public facts only (statuses, counts, error messages), logs them and returns them with the
// showcase. Remove before merging.
type Diagnostic = Record<string, unknown>;
let diagnostics: Diagnostic[] = [];
function diagnose(entry: Diagnostic): void {
    diagnostics.push(entry);
}
function describeError(error: unknown): string {
    if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 300);
    try {
        return JSON.stringify(error).slice(0, 300);
    } catch {
        return String(error).slice(0, 300);
    }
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

/**
 * The countries with monitored sources, most sources first, as a geography predicate: only
 * geographic search summaries carry their provider's country. Listings the backend cannot place
 * in a country are left out of the wall. `undefined` when the coverage cannot be read: the wall
 * then runs without countries.
 */
async function coveredCountries(): Promise<string[] | undefined> {
    try {
        const { data } = await getPublicListingSourceCoverage({
            baseUrl: getApiBaseUrl(env.VITE_API_URL),
            signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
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
        diagnose({ step: "coverage", countries });
        return countries.length > 0 ? countries : undefined;
    } catch (error) {
        diagnose({ step: "coverage", error: describeError(error) });
        return undefined;
    }
}

async function searchStep(
    query: string,
    input: HeroShowcaseInput,
    countries: string[] | undefined,
): Promise<HeroShowcaseStep> {
    let result: Awaited<ReturnType<typeof simpleSearchProductListings<false>>>;
    try {
        result = await simpleSearchProductListings({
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
        });
    } catch (error) {
        diagnose({ step: "search", query, error: describeError(error) });
        throw error;
    }
    const status = result.response?.status;
    if (result.error || !result.data) {
        diagnose({ step: "search", query, status, error: describeError(result.error) });
        throw new Error(`Search failed with ${status}`);
    }
    const items = result.data.items.map(({ item }) => item);
    const listings = selectHeroShowcaseListings(result.data.items, input.language);
    diagnose({
        step: "search",
        query,
        status,
        url: result.request?.url.replace(/countries%5D%5B\d+%5D=[A-Z]{2}&?/g, "").slice(0, 300),
        items: items.length,
        withHttpsImage: items.filter((i) => i.image?.url?.startsWith("https://")).length,
        withPrice: items.filter((i) => i.displayPrice?.type === "MONETARY").length,
        allowed: items.filter((i) => i.contentPolicy?.decision === "ALLOWED").length,
        titleLanguages: [...new Set(items.map((i) => i.title?.localized.language))].slice(0, 5),
        withCountry: items.filter((i) => i.geography?.country).length,
        kept: listings.length,
    });
    return { query, listings };
}

async function readCached(cache: Cache, key: Request): Promise<HeroShowcase | undefined> {
    try {
        const cached = await cache.match(key);
        return cached ? ((await cached.json()) as HeroShowcase) : undefined;
    } catch {
        return undefined;
    }
}

async function store(cache: Cache, key: Request, showcase: HeroShowcase): Promise<void> {
    try {
        await cache.put(
            key,
            new Response(JSON.stringify(showcase), {
                headers: {
                    "Content-Type": "application/json",
                    "Cache-Control": `public, max-age=${HERO_SHOWCASE_EDGE_CACHE_TTL_SECONDS}`,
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
 * the sequence skips it. Only a complete result is kept at the edge, so a passing backend error
 * is not served for an hour.
 */
export async function loadHeroShowcase(
    input: HeroShowcaseInput,
    origin: string,
): Promise<HeroShowcase> {
    diagnostics = [];
    const queries = heroShowcaseQueries(input.language);
    diagnose({ step: "start", input, queries, apiBaseUrl: getApiBaseUrl(env.VITE_API_URL) });
    if (queries.length === 0) return finish({ steps: [] });
    const cache = getEdgeCache();
    const key = heroShowcaseCacheKey(input, queries, origin);
    const cached = cache ? await readCached(cache, key) : undefined;
    diagnose({ step: "cache", available: cache !== undefined, hit: cached !== undefined });
    if (cached) return finish(cached);

    const countries = await coveredCountries();
    const results = await Promise.allSettled(
        queries.map((query) => searchStep(query, input, countries)),
    );
    const steps = results.flatMap((result) =>
        result.status === "fulfilled" && result.value.listings.length >= HERO_SHOWCASE_MIN_LISTINGS
            ? [result.value]
            : [],
    );
    const showcase: HeroShowcase = { steps };

    const complete = countries !== undefined && results.every((r) => r.status === "fulfilled");
    if (cache && complete) await store(cache, key, showcase);
    return finish(showcase);
}

function finish(showcase: HeroShowcase): HeroShowcase {
    const collected = diagnostics;
    console.log("[hero-showcase:diagnostic]", JSON.stringify(collected));
    return { ...showcase, diagnostics: collected } as HeroShowcase;
}

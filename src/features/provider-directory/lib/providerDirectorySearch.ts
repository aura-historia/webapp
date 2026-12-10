import {
    type CountryCode,
    parseCountryCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import type { PublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import type { ProviderDirectoryFilters } from "@/features/provider-directory/api/providerDirectoryQueries.ts";

/** The longest name search the API accepts (`query`, `maxLength: 256`). */
export const PROVIDER_DIRECTORY_QUERY_MAX_LENGTH = 256;

/** The "Find a dealer" section (on a place page its A–Z list), a link target of its own. */
export const FIND_DEALER_SECTION_ID = "find-dealer";

/** The heading of "Find a dealer", which names its section and search form. */
export const FIND_DEALER_HEADING_ID = "provider-directory-find";

/**
 * The directory's URL state: the name search (`q`), the country (`country`, an ISO code) and the
 * continuation a crawlable "Show more dealers" link starts after (`after`). All URL-safe strings.
 */
export type ProviderDirectorySearch = {
    readonly q?: string;
    readonly country?: CountryCode;
    readonly after?: string;
};

/** The API's continuation is URL-safe base64; anything else is dropped before it is sent. */
const CONTINUATION = /^[\w-]{1,1024}={0,2}$/u;

/** Keeps the values the directory can use and drops the rest, so a stray parameter never 400s. */
export function validateProviderDirectorySearch(
    search: Record<string, unknown>,
): ProviderDirectorySearch {
    // Cut by code points, so a cut never leaves half a surrogate pair (which `encodeURIComponent`
    // refuses); the API counts characters the same way.
    const q =
        typeof search.q === "string"
            ? Array.from(search.q).slice(0, PROVIDER_DIRECTORY_QUERY_MAX_LENGTH).join("").trim()
            : "";
    const country = parseCountryCode(search.country);
    const after =
        typeof search.after === "string" && CONTINUATION.test(search.after)
            ? search.after
            : undefined;
    return {
        ...(q && { q }),
        ...(country && { country }),
        ...(after && { after }),
    };
}

/**
 * The URL state after the reader changes the name or the country: the list starts again from its
 * first dealer, since a continuation belongs to one search.
 */
export function applyDirectorySearchChange(
    previous: ProviderDirectorySearch,
    change: Pick<ProviderDirectorySearch, "q" | "country">,
): ProviderDirectorySearch {
    const { after: _after, ...rest } = { ...previous, ...change };
    return validateProviderDirectorySearch(rest);
}

/**
 * The list "Find a dealer" shows: monitored dealers, narrowed by name and country, or fixed to
 * the `scope` of a place page, whose URL holds no country. Loader and page build it from the same
 * URL state, so they share one cache entry.
 */
export function providerDirectoryFilters(
    search: ProviderDirectorySearch,
    scope?: { readonly country: CountryCode; readonly subdivision?: SubdivisionCode },
): ProviderDirectoryFilters {
    const country = scope?.country ?? search.country;
    return {
        types: ["DEALER"],
        ...(country && { country }),
        ...(scope?.subdivision && { subdivision: scope.subdivision }),
        ...(search.q && { query: search.q }),
    };
}

/**
 * A place page's URL state: the directory's without the country, which the path fixes. Anything
 * else is dropped, so a stray parameter never reaches the API.
 */
export type ProviderPlaceSearch = Omit<ProviderDirectorySearch, "country">;

export function validateProviderPlaceSearch(search: Record<string, unknown>): ProviderPlaceSearch {
    const { country: _country, ...rest } = validateProviderDirectorySearch(search);
    return rest;
}

/**
 * Whether the URL narrows or pages the list. Such views are endless combinations of one page, so
 * they are `noindex, follow`: crawlers still reach every provider page through them.
 */
export function isNarrowedDirectory(search: ProviderDirectorySearch): boolean {
    return Boolean(search.q || search.country || search.after);
}

/**
 * The regions the location lines of `sources` name. Loader and page derive them alike, so the
 * names the server prefetched are the ones the page asks for.
 */
export function regionCodesOf(sources: readonly PublicListingSource[]): SubdivisionCode[] {
    return sources
        .map((source) => source.subdivision)
        .filter((code): code is SubdivisionCode => code !== undefined);
}

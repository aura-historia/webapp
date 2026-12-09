import {
    type CountryCode,
    parseCountryCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import type { PublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import type { ProviderDirectoryFilters } from "@/features/provider-directory/api/providerDirectoryQueries.ts";

/** The longest name search the API accepts (`query`, `maxLength: 256`). */
export const PROVIDER_DIRECTORY_QUERY_MAX_LENGTH = 256;

/** The "Find a dealer" section, which country links and "Show more dealers" scroll to. */
export const FIND_DEALER_SECTION_ID = "find-dealer";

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
    const q =
        typeof search.q === "string"
            ? search.q.slice(0, PROVIDER_DIRECTORY_QUERY_MAX_LENGTH).trim()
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
 * The list "Find a dealer" shows: monitored dealers, narrowed by name and country. Loader and
 * page build it from the same URL state, so they share one cache entry.
 */
export function providerDirectoryFilters(
    search: ProviderDirectorySearch,
): ProviderDirectoryFilters {
    return {
        types: ["DEALER"],
        ...(search.country && { country: search.country }),
        ...(search.q && { query: search.q }),
    };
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

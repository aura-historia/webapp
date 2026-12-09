import {
    type InfiniteData,
    infiniteQueryOptions,
    keepPreviousData,
    queryOptions,
    useInfiniteQuery,
    useQuery,
} from "@tanstack/react-query";
import {
    getPublicListingSourceCoverage,
    type PublicListingSourceCoverageData,
    type PublicListingSourceSearchCollectionData,
    searchPublicListingSources,
    type SearchPublicListingSourcesData,
} from "@/client";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    LISTING_SOURCE_TYPES,
    type ListingSourceType,
} from "@/data/internal/listing-source/ListingSourceType.ts";
import { isApiError } from "@/lib/api/apiError.ts";
import { mapToListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import {
    mapPublicListingSourcePage,
    type PublicListingSourcePage,
} from "@/data/internal/shop/PublicListingSource.ts";

export const PROVIDER_DIRECTORY_PAGE_SIZE = 30;

/** Anonymous responses are shared at the edge for five minutes; refetching sooner gains nothing. */
const PROVIDER_DIRECTORY_STALE_TIME = 5 * 60 * 1000;

/**
 * What narrows the directory. Omit a field to leave it open; filters combine with each other and
 * with `query`. A subdivision may be given without its country, but not with another country.
 */
export type ProviderDirectoryFilters = {
    readonly types?: readonly ListingSourceType[];
    readonly country?: CountryCode;
    readonly subdivision?: SubdivisionCode;
    readonly query?: string;
};

/**
 * The canonical form of `filters`: types once each in a fixed order, no type filter when none or
 * every type is chosen, and the query trimmed with inner whitespace collapsed, none when blank.
 * Equal directories therefore share one cache entry and one request.
 */
export function normalizeProviderDirectoryFilters(
    filters: ProviderDirectoryFilters,
): ProviderDirectoryFilters {
    const types = LISTING_SOURCE_TYPES.filter((type) => filters.types?.includes(type));
    const normalized: {
        -readonly [K in keyof ProviderDirectoryFilters]: ProviderDirectoryFilters[K];
    } = {};
    if (types.length > 0 && types.length < LISTING_SOURCE_TYPES.length) normalized.types = types;
    if (filters.country) normalized.country = filters.country;
    if (filters.subdivision) normalized.subdivision = filters.subdivision;
    // The API trims and collapses whitespace itself; so `Antik ` shares the entry of `Antik`.
    const query = filters.query?.trim().replace(/\s+/gu, " ");
    if (query) normalized.query = query;
    return normalized;
}

const all = ["providerDirectory"] as const;

/** Every directory query lives under `all`; the data is anonymous and the same for every viewer. */
export const providerDirectoryQueryKeys = {
    all,
    lists: () => [...all, "list"] as const,
    list: (filters: ProviderDirectoryFilters, startAfter?: string) =>
        [
            ...all,
            "list",
            {
                ...normalizeProviderDirectoryFilters(filters),
                size: PROVIDER_DIRECTORY_PAGE_SIZE,
                ...(startAfter && { startAfter }),
            },
        ] as const,
    coverage: () => [...all, "coverage"] as const,
};

type SearchQuery = NonNullable<SearchPublicListingSourcesData["query"]>;

function buildDirectorySearchQuery(
    filters: ProviderDirectoryFilters,
    searchAfter: string | undefined,
): SearchQuery {
    const { types, country, subdivision, query } = normalizeProviderDirectoryFilters(filters);
    // The directory lists only the sources Aura Historia monitors, like the coverage counts.
    const request: SearchQuery = { ingested: true, size: PROVIDER_DIRECTORY_PAGE_SIZE };
    if (types) request.type = [...types];
    if (country) request.country = country;
    if (subdivision) request.subdivision = subdivision;
    if (query) request.query = query;
    if (searchAfter) request.searchAfter = searchAfter;
    return request;
}

function selectDirectoryPages(
    data: InfiniteData<PublicListingSourceSearchCollectionData, string | undefined>,
): InfiniteData<PublicListingSourcePage, string | undefined> {
    return { pageParams: data.pageParams, pages: data.pages.map(mapPublicListingSourcePage) };
}

/**
 * The monitored sources (`ingested=true`) matching `filters`, one page of
 * `PROVIDER_DIRECTORY_PAGE_SIZE` at a time, alphabetical without a query. Route loaders
 * (`ensureInfiniteQueryData`) and components use the same options, so a page rendered on the
 * server is not fetched again on hydration. The cache keeps the response bodies, which SSR
 * dehydrates as they are; `select` maps them, so components only see `PublicListingSourcePage`s.
 * Errors are thrown as the API problem body.
 *
 * `startAfter` starts the list after that continuation instead of at the top, for a page reached
 * through a crawlable "Show more" link (`?after=`); it is part of the key.
 */
export function providerDirectoryListQueryOptions(
    filters: ProviderDirectoryFilters,
    startAfter?: string,
) {
    return infiniteQueryOptions({
        queryKey: providerDirectoryQueryKeys.list(filters, startAfter),
        queryFn: async ({ pageParam, signal }) => {
            const { data } = await searchPublicListingSources({
                // Anonymous even for signed-in visitors: a bearer makes the response private and
                // uncached, a stale one turns it into a 401, and it never widens the public list.
                security: [],
                query: buildDirectorySearchQuery(filters, pageParam),
                signal,
                throwOnError: true,
            });
            return data;
        },
        initialPageParam: (startAfter || undefined) as string | undefined,
        getNextPageParam: (page) => page.searchAfter || undefined,
        staleTime: PROVIDER_DIRECTORY_STALE_TIME,
        select: selectDirectoryPages,
    });
}

/**
 * Monitored sources by type, country and subdivision, with the countries' estimates, from one
 * snapshot. Shared by route loaders and components like the list; `select` maps and checks the
 * body, so an unreadable snapshot surfaces as the query's error.
 */
export function providerCoverageQueryOptions() {
    return queryOptions({
        queryKey: providerDirectoryQueryKeys.coverage(),
        queryFn: async ({ signal }): Promise<PublicListingSourceCoverageData> => {
            const { data } = await getPublicListingSourceCoverage({ signal, throwOnError: true });
            return data;
        },
        staleTime: PROVIDER_DIRECTORY_STALE_TIME,
        select: mapToListingSourceCoverage,
    });
}

export function useProviderDirectoryList(filters: ProviderDirectoryFilters, startAfter?: string) {
    return useInfiniteQuery({
        ...providerDirectoryListQueryOptions(filters, startAfter),
        // A continuation that no longer fits its search answers 400 every time: no retries.
        ...(startAfter && {
            retry: (failureCount: number, error: unknown) =>
                !(isApiError(error) && error.status < 500) && failureCount < 3,
        }),
        // A new name or country keeps the cards on screen until its first page arrives.
        placeholderData: keepPreviousData,
    });
}

export function useProviderCoverage() {
    return useQuery(providerCoverageQueryOptions());
}

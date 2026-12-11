import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { simpleSearchProductListings, type SimpleSearchProductListingsData } from "@/client";
import { mapPersonalizedProductListingSummary } from "@/data/internal/product/ProductListing.ts";
import {
    type InfiniteData,
    useInfiniteQuery,
    type UseInfiniteQueryResult,
} from "@tanstack/react-query";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import {
    mapListingSearchCursor,
    serializeListingSearchCursor,
    type ListingSearchCursor,
    type SearchResultData,
} from "@/data/internal/search/SearchResultData.ts";
import {
    mapToListingAvailabilityQuery,
    matchesNoListingAvailability,
} from "@/data/internal/search/ListingAvailabilityQuery.ts";
import { toMinorCurrencyAmount } from "@/data/internal/price/Price.ts";
import { mapToBackendSortModeArguments } from "@/data/internal/search/SortMode.ts";
import { useApiError } from "@/hooks/common/useApiError.ts";
import { mapToInternalApiError } from "@/data/internal/hooks/ApiError.ts";
import { useTranslation } from "react-i18next";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { parseLanguage } from "@/data/internal/common/Language.ts";
import { listingGeographyQuerySerializer } from "@/data/internal/geography/GeographicQuerySerializer.ts";
import { mapToBackendGeographicSearch } from "@/data/internal/geography/GeographicSearch.ts";
import { mapSearchLocationToGeographicSearch } from "@/data/internal/search/SearchLocation.ts";
import type { SearchOrigin } from "@/features/search/products/hooks/useSearchOrigin.ts";
import {
    GeographySearchError,
    ShippingSearchError,
} from "@/features/search/products/lib/searchErrors.ts";
import {
    mapToBackendShippingSearch,
    shippingSearchQueryKeyPart,
} from "@/data/internal/shipping/ShippingSearch.ts";
import { toCalendarDayBounds } from "@/lib/calendarDate.ts";

const PAGE_SIZE = 30;

const EMPTY_RESULT: SearchResultData = { products: [], size: 0, total: 0, searchAfter: undefined };

function getProductQuery(searchArgs: SearchFilterArguments): string[] {
    if (searchArgs.queryTerms?.length) return searchArgs.queryTerms;
    if (searchArgs.q) return [searchArgs.q];
    return [];
}

/**
 * Builds filter query parameters from search arguments.
 * Returns a strongly typed Partial of SimpleSearchProductListingsData's query object,
 * ensuring all field names and values conform to the API contract.
 */
function buildFilterQuery(
    searchArgs: SearchFilterArguments,
    currency: string,
): Partial<NonNullable<SimpleSearchProductListingsData["query"]>> {
    const filters: Partial<NonNullable<SimpleSearchProductListingsData["query"]>> = {};

    if (searchArgs.priceFrom != null || searchArgs.priceTo != null) {
        filters.price = {
            min:
                searchArgs.priceFrom == null
                    ? undefined
                    : toMinorCurrencyAmount(searchArgs.priceFrom, currency),
            max:
                searchArgs.priceTo == null
                    ? undefined
                    : toMinorCurrencyAmount(searchArgs.priceTo, currency),
        };
    }

    Object.assign(filters, mapToListingAvailabilityQuery(searchArgs));

    // Date filters are whole local calendar days; each range includes its last day. `created`
    // and `updated` take an inclusive maximum, `lotBiddingOpens` an exclusive one.
    const created = toCalendarDayBounds(
        { from: searchArgs.creationDateFrom, to: searchArgs.creationDateTo },
        "inclusive",
    );
    if (created) filters.created = created;

    const updated = toCalendarDayBounds(
        { from: searchArgs.updateDateFrom, to: searchArgs.updateDateTo },
        "inclusive",
    );
    if (updated) filters.updated = updated;

    const lotBiddingOpens = toCalendarDayBounds(
        { from: searchArgs.auctionDateFrom, to: searchArgs.auctionDateTo },
        "exclusive",
    );
    if (lotBiddingOpens) filters.lotBiddingOpens = lotBiddingOpens;

    return filters;
}

const NO_ORIGIN: SearchOrigin = { status: "none" };

/**
 * Listing search. A distance search waits for its starting point; without one (the current
 * location after a reload, a saved address that is gone) it searches without the distance limit.
 * Query keys name the starting point by reference, never by its coordinates.
 */
export function useSearch(
    searchArgs: SearchFilterArguments,
    origin: SearchOrigin = NO_ORIGIN,
): UseInfiniteQueryResult<InfiniteData<SearchResultData>> {
    const { getErrorMessage } = useApiError();
    const { i18n } = useTranslation();
    const { preferences } = useUserPreferences();
    const point = origin.status === "ready" ? origin.point : undefined;
    const geography = mapSearchLocationToGeographicSearch(searchArgs.location, point);
    const searchCriteria = {
        ...searchArgs,
        location: geography ? searchArgs.location : undefined,
        origin: origin.status === "ready" ? origin.key : undefined,
        // The complete predicate, in a stable order: a changed member restarts pagination.
        shipping: shippingSearchQueryKeyPart(searchArgs.shipping),
    };
    delete searchCriteria.listingSourceLabels;
    delete searchCriteria.excludeListingSourceLabels;

    return useInfiniteQuery({
        queryKey: productListingQueryKeys.search(searchCriteria, {
            language: parseLanguage(i18n.language),
            currency: preferences.currency,
        }),
        enabled: origin.status !== "loading",
        queryFn: async ({ pageParam }) => {
            if (matchesNoListingAvailability(searchArgs)) return EMPTY_RESULT;

            const result = await simpleSearchProductListings({
                query: {
                    language: parseLanguage(i18n.language),
                    currency: preferences.currency,
                    productQuery: getProductQuery(searchArgs),
                    enhancedSearchDescription: searchArgs.enhancedSearchDescription,
                    excludeProductListingId: searchArgs.excludeProductId,
                    listingSourceId: searchArgs.listingSourceId,
                    excludeListingSourceId: searchArgs.excludeListingSourceId,
                    auctionId: searchArgs.auctionId,
                    searchAfter: pageParam ? serializeListingSearchCursor(pageParam) : undefined,
                    size: PAGE_SIZE,
                    // A distance order replaces the ordinary sort; the API rejects both at once.
                    ...(geography?.distanceOrder
                        ? {}
                        : mapToBackendSortModeArguments({
                              field: searchArgs.sortField ?? "RELEVANCE",
                              order: searchArgs.sortOrder ?? "DESC",
                          })),
                    ...buildFilterQuery(searchArgs, preferences.currency),
                    ...(geography ? { geography: mapToBackendGeographicSearch(geography) } : {}),
                    // Sent only as a whole, valid predicate; no filter sends no `shipping`.
                    ...(searchArgs.shipping
                        ? { shipping: mapToBackendShippingSearch(searchArgs.shipping) }
                        : {}),
                },
                querySerializer: listingGeographyQuerySerializer,
            });

            if (result.error) {
                const apiError = mapToInternalApiError(result.error);
                const message = getErrorMessage(apiError);
                if (apiError.status === 400 && apiError.source?.field.startsWith("geography")) {
                    throw new GeographySearchError(message);
                }
                if (apiError.status === 400 && apiError.source?.field.startsWith("shipping")) {
                    throw new ShippingSearchError(message);
                }
                throw new Error(message);
            }

            return {
                products:
                    result.data?.items?.map((product) =>
                        mapPersonalizedProductListingSummary(product, i18n.language),
                    ) ?? [],
                size: result.data?.size,
                total: result.data?.total ?? undefined,
                searchAfter: mapListingSearchCursor(result.data?.searchAfter),
            };
        },
        initialPageParam: undefined as ListingSearchCursor | undefined,
        getNextPageParam: (lastPage) => lastPage.searchAfter,
    });
}

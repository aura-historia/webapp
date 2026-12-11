import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { previewUserSearchFilterMatches } from "@/client";
import {
    mapPersonalizedProductListingSummary,
    type ProductListing,
} from "@/data/internal/product/ProductListing.ts";
import { mapToBackendPreviewUserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import type { GeographicSearch } from "@/data/internal/geography/GeographicSearch.ts";
import {
    type ShippingSearch,
    shippingSearchQueryKeyPart,
} from "@/data/internal/shipping/ShippingSearch.ts";
import { matchesNoListingAvailability } from "@/data/internal/search/ListingAvailabilityQuery.ts";
import { mapToInternalApiError } from "@/data/internal/hooks/ApiError.ts";
import { useApiError } from "@/hooks/common/useApiError.ts";
import { parseLanguage } from "@/data/internal/common/Language.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

export type SearchFilterPreviewResult = {
    readonly items: ProductListing[];
    /** Fewer than four matches were found among the candidates the preview evaluates. */
    readonly candidateLimitReached: boolean;
};

/** Carries the backend error code so the confirm step can tell a transient outage from a 422. */
export class SearchFilterPreviewError extends Error {
    constructor(
        readonly code: string,
        message: string,
    ) {
        super(message);
        this.name = "SearchFilterPreviewError";
    }
}

const NO_MATCHES_RESULT: SearchFilterPreviewResult = { items: [], candidateLimitReached: false };

/**
 * The saved filter's geography for the preview. `key` names it in the query key, so the cache
 * never holds the starting point's coordinates (for example `address:<id>:<version>`).
 */
export type PreviewGeography = {
    readonly geography: GeographicSearch;
    readonly key: string;
};

export function useSearchFilterPreviewProducts(
    search: SearchFilterArguments,
    enabled: boolean,
    geography?: PreviewGeography,
    shipping?: ShippingSearch,
): UseQueryResult<SearchFilterPreviewResult> {
    const { getErrorMessage } = useApiError();
    const { i18n } = useTranslation();
    const { preferences } = useUserPreferences();

    return useQuery({
        queryKey: productListingQueryKeys.savedSearchPreview(
            {
                ...search,
                geography: geography?.key,
                shipping: shippingSearchQueryKeyPart(shipping),
            },
            {
                language: parseLanguage(i18n.language),
                currency: preferences.currency,
            },
        ),
        enabled,
        // Each request costs up to 16 classifier calls: retry a transient outage once, never a
        // restricted-field or other error that a retry cannot fix.
        retry: (failureCount, error) =>
            failureCount < 1 &&
            error instanceof SearchFilterPreviewError &&
            error.code === "SEARCH_FILTER_TEMPORARILY_UNAVAILABLE",
        queryFn: async () => {
            if (matchesNoListingAvailability(search)) return NO_MATCHES_RESULT;

            const currency = search.currency ?? preferences.currency;
            const result = await previewUserSearchFilterMatches({
                body: mapToBackendPreviewUserSearchFilter(
                    { ...search, currency },
                    geography?.geography,
                    shipping,
                ),
            });

            if (result.error) {
                const apiError = mapToInternalApiError(result.error);
                throw new SearchFilterPreviewError(apiError.error, getErrorMessage(apiError));
            }

            return {
                items: result.data.items.map((item) =>
                    mapPersonalizedProductListingSummary(item, i18n.language),
                ),
                candidateLimitReached: result.data.candidateLimitReached,
            };
        },
    });
}

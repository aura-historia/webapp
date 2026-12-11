import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { GEOGRAPHY_VIEWER_SCOPED_QUERY_ROOTS } from "@/data/internal/geography/GeographyQueryKeys.ts";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { stripPrivateShipping } from "@/data/internal/shipping/PrivateShippingCache.ts";
import { SHIPPING_VIEWER_SCOPED_QUERY_ROOTS } from "@/data/internal/shipping/ShippingQueryKeys.ts";

const viewerScopedQueryPrefixes = new Set<string>([
    ...GEOGRAPHY_VIEWER_SCOPED_QUERY_ROOTS,
    ...SHIPPING_VIEWER_SCOPED_QUERY_ROOTS,
    "oauthClient",
    "ownListingSources",
    "own-partnership-applications",
    "admin",
    "access-tokens",
    // Every listing query carries personalized `userState`; see `productListingQueryKeys`.
    productListingQueryKeys.all[0],
    "getNotifications",
    "userAccount",
    "userSearchFilters",
    "userSearchFilter",
]);

export function clearViewerScopedQueries(queryClient: QueryClient) {
    queryClient.removeQueries({
        predicate: ({ queryKey }) => isViewerScopedQuery(queryKey),
    });
    // Pending listing writes (e.g. watchlist toggles) must not overlay the next viewer's state.
    const mutationCache = queryClient.getMutationCache();
    for (const mutation of mutationCache.findAll({ mutationKey: productListingQueryKeys.all })) {
        mutationCache.remove(mutation);
    }
}

/**
 * The session can no longer prove who the viewer is (a failed token refresh). Removing a cached
 * read does not update a screen that still shows it, so listings on screen lose their private
 * delivery assessment first, without a refetch the expired session could not authorize; then
 * every viewer-scoped read is dropped as on sign-out.
 */
export function clearViewerAfterSessionLoss(queryClient: QueryClient) {
    queryClient.setQueriesData({ queryKey: productListingQueryKeys.all }, (data: unknown) =>
        stripPrivateShipping(data),
    );
    clearViewerScopedQueries(queryClient);
}

export function isViewerScopedQuery(queryKey: QueryKey): boolean {
    return typeof queryKey[0] === "string" && viewerScopedQueryPrefixes.has(queryKey[0]);
}

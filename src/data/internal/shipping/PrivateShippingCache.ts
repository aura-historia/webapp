import type { QueryClient } from "@tanstack/react-query";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { isFirstLoadInFlight } from "@/lib/query/cancelRefetches.ts";

function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

/**
 * Removes every `userState.shipping` from cached listing data of any shape (a detail read, pages
 * of search results, a watchlist). Unchanged branches keep their identity, so components that
 * did not show an assessment do not re-render.
 */
export function stripPrivateShipping<T>(data: T): T {
    if (Array.isArray(data)) {
        let changed = false;
        const next = data.map((entry) => {
            const stripped = stripPrivateShipping(entry);
            if (stripped !== entry) changed = true;
            return stripped;
        });
        return (changed ? next : data) as T;
    }
    if (!isPlainObject(data)) return data;

    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
        if (key === "userState" && isPlainObject(value) && "shipping" in value) {
            const { shipping: _shipping, ...rest } = value;
            next[key] = rest;
            changed = true;
            continue;
        }
        const stripped = stripPrivateShipping(value);
        if (stripped !== value) changed = true;
        next[key] = stripped;
    }
    return (changed ? next : data) as T;
}

/**
 * Drops every cached delivery assessment after the search location changed or the viewer lost
 * access to it: inactive listing reads are removed, the shown ones lose `userState.shipping` at
 * once (so no assessment for the previous destination stays on screen) and are refetched.
 */
export function discardPrivateShipping(queryClient: QueryClient): void {
    // A first load in flight may land with the previous destination's assessment, and the
    // invalidation below joins it instead of fetching again: strip and refetch it once it lands.
    const queryCache = queryClient.getQueryCache();
    for (const query of queryCache.findAll({ queryKey: productListingQueryKeys.all })) {
        if (!isFirstLoadInFlight(query)) continue;
        void query.promise?.then(
            () => {
                // Skip queries removed meanwhile, e.g. by a viewer change.
                if (queryCache.get(query.queryHash) !== query) return;
                queryClient.setQueryData(query.queryKey, (data: unknown) =>
                    stripPrivateShipping(data),
                );
                void queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true });
            },
            () => undefined,
        );
    }
    queryClient.removeQueries({ queryKey: productListingQueryKeys.all, type: "inactive" });
    queryClient.setQueriesData({ queryKey: productListingQueryKeys.all }, (data: unknown) =>
        stripPrivateShipping(data),
    );
    void queryClient.invalidateQueries({ queryKey: productListingQueryKeys.all });
}

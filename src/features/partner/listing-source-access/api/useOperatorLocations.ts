import type { PartyLocation } from "@/data/internal/geography/PartyLocation.ts";
import type { SourceLocationDefault } from "@/data/internal/geography/SourceLocationDefault.ts";
import {
    PartyLocationRequestError,
    usePartyLocationList,
} from "@/features/party-locations/api/usePartyLocations.ts";
import type { ProviderLocationDefaultScope } from "./useProviderLocationDefault.ts";

/** What the default does to listing geography; only advertised inventory on an active site places listings. */
export type GeographyEffect = "none" | "inherits" | "noInventory" | "retired" | "unknown";

export function geographyEffect(current: SourceLocationDefault): GeographyEffect {
    if (!current.assignment) return "none";
    if (current.eligibility === "RETIRED") return "retired";
    if (current.eligibility !== "ACTIVE") return "unknown";
    return current.assignment.advertisedInventory === undefined ? "noInventory" : "inherits";
}

/**
 * The operator Party's locations for a provider's default: every loaded location (to name the
 * current reference) and the active ones (the only selectable sites). Empty after a failed read.
 */
export function useOperatorLocations(scope: ProviderLocationDefaultScope) {
    const query = usePartyLocationList({
        viewerCacheKey: scope.viewerCacheKey,
        partyId: scope.operatorPartyId,
    });
    const failed =
        Boolean(query.error) &&
        (!query.data ||
            (query.error instanceof PartyLocationRequestError && query.error.isAccessLoss));
    const all: readonly PartyLocation[] = failed
        ? []
        : (query.data?.pages.flatMap((page) => page.items) ?? []);
    return {
        query,
        failed,
        all,
        active: all.filter((location) => location.lifecycle === "ACTIVE"),
    };
}

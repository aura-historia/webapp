import type {
    UserSearchFilterData,
    ProductListingSearchData,
    PostUserSearchFilterData,
    PatchProductListingSearchData,
    PatchUserSearchFilterData,
    PreviewUserSearchFilterMatchesData,
} from "@/client";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import {
    mapToBackendAcceptShippingDestination,
    mapToBackendShippingSearch,
    mapToShippingSearch,
    type ShippingDestinationAcceptance,
    type ShippingSearch,
    type UnsupportedShippingSearch,
} from "@/data/internal/shipping/ShippingSearch.ts";
import { mapToBackendCurrency, parseCurrency } from "@/data/internal/common/Currency.ts";
import { toMajorCurrencyAmount, toMinorCurrencyAmount } from "@/data/internal/price/Price.ts";
import { parseListingAvailability } from "@/data/internal/product/ListingAvailability.ts";
import { parseListingOrderability } from "@/data/internal/product/ListingOrderability.ts";
import {
    parseResourceState,
    type ResourceState,
    type PatchResourceState,
} from "@/data/internal/common/ResourceState.ts";
import {
    mapToBackendGeographicSearch,
    mapToGeographicSearch,
    type GeographicSearch,
    type UnsupportedGeography,
} from "@/data/internal/geography/GeographicSearch.ts";

export type UserSearchFilter = {
    readonly userId: string;
    readonly id: string;
    readonly name: string;
    readonly enhancedSearchDescription?: string;
    readonly notifications: boolean;
    readonly state: ResourceState;
    readonly search: SearchFilterArguments;
    /**
     * Private, immutable geography snapshot. Address or preference edits never move it; only
     * replacing or clearing it does. `UNSUPPORTED` means a stored predicate this app cannot show.
     */
    readonly geography?: GeographicSearch | UnsupportedGeography;
    /**
     * Private shipping predicate: a pinned country, release, interpretation and maximum, never an
     * address reference. `UNSUPPORTED` means a stored predicate this app cannot show.
     */
    readonly shipping?: ShippingSearch | UnsupportedShippingSearch;
    readonly created: Date;
    readonly updated: Date;
};

export type UserSearchFilterCreateData = {
    readonly name: string;
    /** Email notifications for new matches; the backend enables them when omitted. */
    readonly notifications?: boolean;
    readonly enhancedSearchDescription?: string;
    readonly search: SearchFilterArguments;
    readonly geography?: GeographicSearch;
    readonly shipping?: ShippingSearch;
    /** Guards the authored shipping country against an owned address or the preference. */
    readonly acceptShippingDestination?: ShippingDestinationAcceptance;
};

export type UserSearchFilterPatchData = {
    readonly name?: string;
    readonly enhancedSearchDescription?: string | null;
    readonly notifications?: boolean;
    readonly state?: PatchResourceState;
    readonly search?: SearchFilterArguments;
    /** Omit to keep the stored snapshot, `null` clears it and a value replaces it as a whole. */
    readonly geography?: GeographicSearch | null;
    /** Omit to keep the stored predicate, `null` clears it and a value replaces it as a whole. */
    readonly shipping?: ShippingSearch | null;
    readonly acceptShippingDestination?: ShippingDestinationAcceptance;
};

export function mapProductSearchDataToSearchFilterArguments(
    data: ProductListingSearchData,
): SearchFilterArguments {
    return {
        q: data.productQuery?.[0] ?? "",
        currency: data.currency ? parseCurrency(data.currency) : undefined,
        queryTerms: data.productQuery,
        priceFrom:
            data.price?.min == null
                ? undefined
                : toMajorCurrencyAmount(data.price.min, data.currency ?? "EUR"),
        priceTo:
            data.price?.max == null
                ? undefined
                : toMajorCurrencyAmount(data.price.max, data.currency ?? "EUR"),
        enhancedSearchDescription: data.enhancedSearchDescription ?? undefined,
        excludeProductId: data.excludeProductListingId,
        listingSourceId: data.listingSourceId,
        excludeListingSourceId: data.excludeListingSourceId ?? undefined,
        auctionId: data.auctionId ?? undefined,
        availability: parseListingAvailability(data.availability),
        orderability: parseListingOrderability(data.orderability),
        includeUnspecifiedAvailability: data.includeUnspecifiedAvailability,
        creationDateFrom: data.created?.min ? new Date(data.created.min) : undefined,
        creationDateTo: data.created?.max ? new Date(data.created.max) : undefined,
        updateDateFrom: data.updated?.min ? new Date(data.updated.min) : undefined,
        updateDateTo: data.updated?.max ? new Date(data.updated.max) : undefined,
        auctionDateFrom: data.lotBiddingOpens?.min ? new Date(data.lotBiddingOpens.min) : undefined,
        auctionDateTo: data.lotBiddingOpens?.max ? new Date(data.lotBiddingOpens.max) : undefined,
    };
}

export function mapSearchFilterArgumentsToProductSearchData(
    args: SearchFilterArguments,
): ProductListingSearchData {
    const availabilityCriteria = mapAvailabilityCriteria(args);
    return {
        currency: args.currency ? (mapToBackendCurrency(args.currency) ?? undefined) : undefined,
        productQuery: args.queryTerms?.length ? args.queryTerms : args.q ? [args.q] : [],
        price:
            args.priceFrom != null || args.priceTo != null
                ? {
                      min:
                          args.priceFrom == null
                              ? undefined
                              : toMinorCurrencyAmount(args.priceFrom, args.currency ?? "EUR"),
                      max:
                          args.priceTo == null
                              ? undefined
                              : toMinorCurrencyAmount(args.priceTo, args.currency ?? "EUR"),
                  }
                : undefined,
        enhancedSearchDescription: args.enhancedSearchDescription,
        excludeProductListingId: args.excludeProductId,
        listingSourceId: args.listingSourceId,
        excludeListingSourceId: args.excludeListingSourceId,
        auctionId: args.auctionId,
        ...availabilityCriteria,
        created:
            args.creationDateFrom != null || args.creationDateTo != null
                ? {
                      min: args.creationDateFrom?.toISOString(),
                      max: args.creationDateTo?.toISOString(),
                  }
                : undefined,
        updated:
            args.updateDateFrom != null || args.updateDateTo != null
                ? {
                      min: args.updateDateFrom?.toISOString(),
                      max: args.updateDateTo?.toISOString(),
                  }
                : undefined,
        lotBiddingOpens:
            args.auctionDateFrom != null || args.auctionDateTo != null
                ? {
                      min: args.auctionDateFrom?.toISOString(),
                      max: args.auctionDateTo?.toISOString(),
                  }
                : undefined,
    };
}

function mapAvailabilityCriteria(
    args: SearchFilterArguments,
): Pick<
    ProductListingSearchData,
    "availability" | "orderability" | "includeUnspecifiedAvailability"
> {
    if (args.availability == null) {
        return {
            availability: null,
            orderability: null,
            includeUnspecifiedAvailability: null,
        };
    }

    return {
        availability: args.availability,
        orderability: args.orderability ?? null,
        includeUnspecifiedAvailability: args.includeUnspecifiedAvailability ?? null,
    };
}

function mapSearchFilterArgumentsToPatchProductSearchData(
    args: SearchFilterArguments,
): PatchProductListingSearchData {
    const mapped = mapSearchFilterArgumentsToProductSearchData(args);
    return {
        currency: mapped.currency,
        productQuery: mapped.productQuery,
        enhancedSearchDescription: mapped.enhancedSearchDescription ?? null,
        listingSourceId: mapped.listingSourceId ?? [],
        excludeListingSourceId: mapped.excludeListingSourceId ?? [],
        auctionId: mapped.auctionId ?? [],
        price: mapped.price ?? null,
        availability: mapped.availability ?? null,
        orderability: mapped.orderability ?? null,
        includeUnspecifiedAvailability: mapped.includeUnspecifiedAvailability ?? null,
        created: mapped.created ?? null,
        updated: mapped.updated ?? null,
        lotBiddingOpens: mapped.lotBiddingOpens ?? null,
    };
}

/**
 * Names each referenced listing source from the filter's `listingSources` cards, in ID order. An
 * ID whose source no longer exists has no card and keeps its ID as the label, so the labels always
 * line up with the IDs.
 */
function mapListingSourceLabels(
    ids: readonly string[] | undefined,
    sources: UserSearchFilterData["listingSources"] | undefined,
): string[] | undefined {
    if (!ids?.length) return undefined;
    const names = new Map(sources?.map((source) => [source.listingSourceId, source.name]));
    return ids.map((id) => names.get(id) ?? id);
}

export function mapToInternalUserSearchFilter(data: UserSearchFilterData): UserSearchFilter {
    const geography = mapToGeographicSearch(data.search.geography);
    const shipping = mapToShippingSearch(data.search.shipping);
    const search = mapProductSearchDataToSearchFilterArguments(data.search);
    const listingSourceLabels = mapListingSourceLabels(search.listingSourceId, data.listingSources);
    const excludeListingSourceLabels = mapListingSourceLabels(
        search.excludeListingSourceId,
        data.listingSources,
    );
    return {
        userId: data.userId,
        id: data.userSearchFilterId,
        name: data.name,
        enhancedSearchDescription: data.search.enhancedSearchDescription ?? undefined,
        notifications: data.notifications,
        state: parseResourceState(data.state),
        search: {
            ...search,
            ...(listingSourceLabels ? { listingSourceLabels } : {}),
            ...(excludeListingSourceLabels ? { excludeListingSourceLabels } : {}),
        },
        ...(geography ? { geography } : {}),
        ...(shipping ? { shipping } : {}),
        created: new Date(data.created),
        updated: new Date(data.updated),
    };
}

export function mapToBackendCreateUserSearchFilter(
    data: UserSearchFilterCreateData,
): PostUserSearchFilterData {
    const search = mapSearchFilterArgumentsToProductSearchData(data.search);
    return {
        name: data.name,
        ...(data.notifications === undefined ? {} : { notifications: data.notifications }),
        search: {
            ...search,
            enhancedSearchDescription: data.enhancedSearchDescription,
            ...(data.geography ? { geography: mapToBackendGeographicSearch(data.geography) } : {}),
            ...(data.shipping ? { shipping: mapToBackendShippingSearch(data.shipping) } : {}),
        },
        ...(data.acceptShippingDestination
            ? {
                  acceptShippingDestination: mapToBackendAcceptShippingDestination(
                      data.acceptShippingDestination,
                  ),
              }
            : {}),
    };
}

/**
 * Same `search` mapping as `mapToBackendCreateUserSearchFilter`, without `name`: the preview gets
 * the geography and shipping predicate the save will send, so it shows what the saved filter will
 * match.
 */
export function mapToBackendPreviewUserSearchFilter(
    search: SearchFilterArguments,
    geography?: GeographicSearch,
    shipping?: ShippingSearch,
): PreviewUserSearchFilterMatchesData {
    return {
        search: {
            ...mapSearchFilterArgumentsToProductSearchData(search),
            ...(geography ? { geography: mapToBackendGeographicSearch(geography) } : {}),
            ...(shipping ? { shipping: mapToBackendShippingSearch(shipping) } : {}),
        },
    };
}

export function mapToBackendPatchUserSearchFilter(
    data: UserSearchFilterPatchData,
): PatchUserSearchFilterData {
    let search: PatchProductListingSearchData | undefined;

    if (data.search) {
        const mapped = mapSearchFilterArgumentsToPatchProductSearchData(data.search);
        search = {
            ...mapped,
        };
    }

    if (data.enhancedSearchDescription !== undefined) {
        if (search === undefined) {
            search = {};
        }
        search.enhancedSearchDescription = data.enhancedSearchDescription;
    }

    if (data.geography !== undefined) {
        search = {
            ...search,
            geography: data.geography && mapToBackendGeographicSearch(data.geography),
        };
    }

    if (data.shipping !== undefined) {
        search = {
            ...search,
            shipping: data.shipping && mapToBackendShippingSearch(data.shipping),
        };
    }

    return {
        name: data.name,
        notifications: data.notifications,
        state: data.state,
        search: search,
        ...(data.acceptShippingDestination
            ? {
                  acceptShippingDestination: mapToBackendAcceptShippingDestination(
                      data.acceptShippingDestination,
                  ),
              }
            : {}),
    };
}

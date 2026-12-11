import type { SearchSchemaInput } from "@tanstack/react-router";

import { parseListingAvailability } from "@/data/internal/product/ListingAvailability.ts";
import type { ListingAvailability } from "@/data/internal/product/ProductListingDomain.ts";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import {
    DISTANCE_SORT_FIELD,
    parseSearchLocation,
    serializeSearchLocation,
    type SearchLocationUrlParams,
} from "@/data/internal/search/SearchLocation.ts";
import {
    parseSearchShipping,
    serializeSearchShipping,
    type SearchShippingUrlParams,
} from "@/data/internal/search/SearchShipping.ts";
import { SEARCH_RESULT_SORT_FIELDS, type SortMode } from "@/data/internal/search/SortMode.ts";
import type { SearchUrlParams } from "@/features/search/products/lib/searchUrlParams.ts";
import { formatCalendarDate, parseCalendarDate } from "@/lib/calendarDate.ts";

export type RawSearchParams = {
    q?: string;
    enhancedSearchDescription?: string;
    excludeProductId?: string | string[];
    listingSourceId?: string | string[];
    excludeListingSourceId?: string | string[];
    listingSourceLabels?: string | string[];
    excludeListingSourceLabels?: string | string[];
    priceFrom?: number;
    priceTo?: number;
    availability?: ListingAvailability[];
    creationDateFrom?: string;
    creationDateTo?: string;
    updateDateFrom?: string;
    updateDateTo?: string;
    auctionDateFrom?: string;
    auctionDateTo?: string;
    sortField?: string;
    sortOrder?: string;
    countries?: string | string[];
    regions?: string | string[];
    near?: string;
    radius?: number | string;
    unit?: string;
    shipTo?: string;
    shipService?: string;
    shipMax?: number | string;
    shipCurrency?: string;
    shipCompare?: string;
    pickup?: boolean | string;
} & SearchSchemaInput;

function parseOptionalNumber(value: unknown): number | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
}

function parseStringArray(value: string | string[] | undefined): string[] | undefined {
    if (value === undefined) return undefined;
    const values = Array.isArray(value) ? value : [value];
    return [...new Set(values.filter((item) => typeof item === "string" && item.length > 0))];
}

function parseSortField(field: string | undefined): SortMode["field"] {
    return SEARCH_RESULT_SORT_FIELDS.includes(field as SortMode["field"])
        ? (field as SortMode["field"])
        : "RELEVANCE";
}

function parseSortOrder(order: string | undefined): SortMode["order"] {
    return order === "ASC" || order === "DESC" ? order : "DESC";
}

export function validateSearchParams(
    search: Omit<RawSearchParams, keyof SearchSchemaInput>,
): SearchFilterArguments {
    const location = parseSearchLocation(search);
    // A distance order lives in `location`; without a distance search it falls back to the default.
    const distanceSort = search.sortField === DISTANCE_SORT_FIELD;
    return {
        q: typeof search.q === "string" ? search.q : "",
        enhancedSearchDescription: search.enhancedSearchDescription,
        excludeProductId: parseStringArray(search.excludeProductId),
        listingSourceId: parseStringArray(search.listingSourceId),
        excludeListingSourceId: parseStringArray(search.excludeListingSourceId),
        listingSourceLabels: parseStringArray(search.listingSourceLabels),
        excludeListingSourceLabels: parseStringArray(search.excludeListingSourceLabels),
        priceFrom: parseOptionalNumber(search.priceFrom),
        priceTo: parseOptionalNumber(search.priceTo),
        availability: parseListingAvailability(search.availability),
        creationDateFrom: parseCalendarDate(search.creationDateFrom),
        creationDateTo: parseCalendarDate(search.creationDateTo),
        updateDateFrom: parseCalendarDate(search.updateDateFrom),
        updateDateTo: parseCalendarDate(search.updateDateTo),
        auctionDateFrom: parseCalendarDate(search.auctionDateFrom),
        auctionDateTo: parseCalendarDate(search.auctionDateTo),
        sortField: distanceSort ? "RELEVANCE" : parseSortField(search.sortField),
        sortOrder: distanceSort ? "DESC" : parseSortOrder(search.sortOrder),
        location,
        shipping: parseSearchShipping(search),
    };
}

/** Date filters are calendar days in the URL (`2026-11-14`), never instants. */
function serializeOptionalDate(date: Date | string | undefined): string | undefined {
    return typeof date === "string" || date === undefined ? date : formatCalendarDate(date);
}

/** Route search state must stay URL-safe so canonicalization is stable across reloads. */
export function validateSearchUrlParams(search: RawSearchParams): SearchUrlParams {
    return serializeSearchParams(validateSearchParams(search));
}

/** Converts validated search arguments back to URL-safe query values. */
export function serializeSearchParams(
    params: SearchFilterArguments | SearchUrlParams,
): SearchUrlParams {
    // Validated arguments carry `location` and `shipping` (possibly undefined); URL state carries
    // their flat params.
    const fromArguments = "location" in params || "shipping" in params;
    const urlParams = params as SearchUrlParams;
    const location: SearchLocationUrlParams = fromArguments
        ? serializeSearchLocation((params as SearchFilterArguments).location)
        : {
              countries: urlParams.countries,
              regions: urlParams.regions,
              near: urlParams.near,
              radius: urlParams.radius,
              unit: urlParams.unit,
          };
    const shipping: SearchShippingUrlParams = fromArguments
        ? serializeSearchShipping((params as SearchFilterArguments).shipping)
        : {
              shipTo: urlParams.shipTo,
              shipService: urlParams.shipService,
              shipMax: urlParams.shipMax,
              shipCurrency: urlParams.shipCurrency,
              shipCompare: urlParams.shipCompare,
              pickup: urlParams.pickup,
          };
    const argumentLocation = fromArguments ? (params as SearchFilterArguments).location : undefined;
    const distanceOrder =
        argumentLocation?.kind === "DISTANCE" ? argumentLocation.distanceOrder : undefined;
    return {
        q: params.q,
        enhancedSearchDescription: params.enhancedSearchDescription,
        excludeProductId: params.excludeProductId,
        listingSourceId: params.listingSourceId,
        excludeListingSourceId: params.excludeListingSourceId,
        listingSourceLabels: params.listingSourceLabels,
        excludeListingSourceLabels: params.excludeListingSourceLabels,
        priceFrom: params.priceFrom,
        priceTo: params.priceTo,
        availability: params.availability,
        creationDateFrom: serializeOptionalDate(params.creationDateFrom),
        creationDateTo: serializeOptionalDate(params.creationDateTo),
        updateDateFrom: serializeOptionalDate(params.updateDateFrom),
        updateDateTo: serializeOptionalDate(params.updateDateTo),
        auctionDateFrom: serializeOptionalDate(params.auctionDateFrom),
        auctionDateTo: serializeOptionalDate(params.auctionDateTo),
        sortField: distanceOrder ? DISTANCE_SORT_FIELD : params.sortField,
        sortOrder: distanceOrder ?? params.sortOrder,
        ...location,
        ...shipping,
    };
}

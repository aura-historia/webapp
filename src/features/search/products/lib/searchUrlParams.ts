import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import { SEARCHABLE_LISTING_AVAILABILITIES } from "@/data/internal/product/ListingAvailability.ts";
import type {
    DISTANCE_SORT_FIELD,
    SearchLocationUrlParams,
} from "@/data/internal/search/SearchLocation.ts";
import type { SearchShippingUrlParams } from "@/data/internal/search/SearchShipping.ts";
import type { SortMode } from "@/data/internal/search/SortMode.ts";
import { formatCalendarDate } from "@/lib/calendarDate.ts";

export type SearchFilterData = {
    query: string;
    priceSpan?: { min?: number; max?: number };
    availability?: NonNullable<SearchFilterArguments["availability"]>;
    listingSourceId?: string[];
    excludeListingSourceId?: string[];
    listingSourceLabels?: string[];
    excludeListingSourceLabels?: string[];
    creationDate?: { from?: Date; to?: Date };
    updateDate?: { from?: Date; to?: Date };
    auctionDate?: { from?: Date; to?: Date };
};

export type SearchUrlParams = Omit<
    SearchFilterArguments,
    | "queryTerms"
    | "creationDateFrom"
    | "creationDateTo"
    | "updateDateFrom"
    | "updateDateTo"
    | "auctionDateFrom"
    | "auctionDateTo"
    | "location"
    | "shipping"
    | "sortField"
> &
    SearchLocationUrlParams &
    SearchShippingUrlParams & {
        /** `DISTANCE` while a distance search is ordered by distance. */
        sortField?: SortMode["field"] | typeof DISTANCE_SORT_FIELD;
        creationDateFrom?: string;
        creationDateTo?: string;
        updateDateFrom?: string;
        updateDateTo?: string;
        auctionDateFrom?: string;
        auctionDateTo?: string;
    };

function mapDateRangeToParams(range?: { from?: Date; to?: Date }) {
    return {
        from: range?.from && formatCalendarDate(range.from),
        to: range?.to && formatCalendarDate(range.to),
    };
}

/** Converts the product search form into canonical listing-search URL parameters. */
export function mapFiltersToUrlParams(data: SearchFilterData): SearchUrlParams {
    const creationDate = mapDateRangeToParams(data.creationDate);
    const updateDate = mapDateRangeToParams(data.updateDate);
    const auctionDate = mapDateRangeToParams(data.auctionDate);

    return {
        q: data.query,
        priceFrom: data.priceSpan?.min,
        priceTo: data.priceSpan?.max,
        availability:
            data.availability?.length === SEARCHABLE_LISTING_AVAILABILITIES.length
                ? undefined
                : data.availability,
        listingSourceId: data.listingSourceId?.length ? data.listingSourceId : undefined,
        excludeListingSourceId: data.excludeListingSourceId?.length
            ? data.excludeListingSourceId
            : undefined,
        listingSourceLabels: data.listingSourceLabels?.length
            ? data.listingSourceLabels
            : undefined,
        excludeListingSourceLabels: data.excludeListingSourceLabels?.length
            ? data.excludeListingSourceLabels
            : undefined,
        creationDateFrom: creationDate.from,
        creationDateTo: creationDate.to,
        updateDateFrom: updateDate.from,
        updateDateTo: updateDate.to,
        auctionDateFrom: auctionDate.from,
        auctionDateTo: auctionDate.to,
    };
}

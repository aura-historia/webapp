import type {
    EstimatedEligibleByTypeData,
    ListingSourceCountsByTypeData,
    PublicListingSourceCountryCoverageData,
    PublicListingSourceCoverageData,
    PublicListingSourceSubdivisionCoverageData,
} from "@/client";
import {
    type CountryCode,
    getSubdivisionCountry,
    parseCountryCode,
    parseSubdivisionCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import {
    LISTING_SOURCE_TYPES,
    type ListingSourceType,
} from "@/data/internal/listing-source/ListingSourceType.ts";

/** Sources per type and in all; every type is present, zeros included. */
export type ListingSourceTypeCounts = {
    readonly total: number;
    readonly byType: Readonly<Record<ListingSourceType, number>>;
};

/**
 * Administrators' estimate of how many eligible sources a country has, per type. A type that is
 * not estimated is absent; `estimatedAt` is when an estimated value last changed.
 */
export type EligibleSourceEstimate = {
    readonly byType: Readonly<Partial<Record<ListingSourceType, number>>>;
    readonly estimatedAt: Date;
};

export type SubdivisionCoverage = {
    readonly subdivision: SubdivisionCode;
    readonly sources: ListingSourceTypeCounts;
};

export type CountryCoverage = {
    readonly country: CountryCode;
    readonly sources: ListingSourceTypeCounts;
    /** Sources in the country whose location gives no subdivision. */
    readonly withoutSubdivision: ListingSourceTypeCounts;
    /** Subdivisions with at least one source, ordered by code. */
    readonly bySubdivision: readonly SubdivisionCoverage[];
    /** Absent while no type of the country is estimated. */
    readonly estimate?: EligibleSourceEstimate;
};

/**
 * Monitored sources (those with at least one ingestion method, the directory's `ingested=true`)
 * by type and location, all counted in one snapshot at `asOf`. Each count equals the `total` of
 * the directory list with the same type, country and subdivision at that time. The public
 * overview counts sources with live listings instead, so the two can differ either way.
 */
export type ListingSourceCoverage = {
    readonly asOf: Date;
    readonly total: ListingSourceTypeCounts;
    /** Sources whose location gives no country, including those located by subdivision only. */
    readonly withoutCountry: ListingSourceTypeCounts;
    /** Countries with at least one source or an estimate, ordered by code. */
    readonly byCountry: readonly CountryCoverage[];
};

export class InvalidListingSourceCoverageError extends Error {}

const COUNT_FIELDS = {
    DEALER: "dealers",
    AUCTION_HOUSE: "auctionHouses",
    MARKETPLACE: "marketplaces",
    AUCTION_PLATFORM: "auctionPlatforms",
} as const satisfies Record<ListingSourceType, keyof ListingSourceCountsByTypeData>;

const MAX_ESTIMATE = 1_000_000;

function invalid(reason: string): never {
    throw new InvalidListingSourceCoverageError(`Invalid listing source coverage: ${reason}`);
}

function count(value: unknown, field: string, max = Number.MAX_SAFE_INTEGER): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > max) {
        invalid(`count ${field}`);
    }
    return value;
}

function timestamp(value: unknown, field: string): Date {
    const date = typeof value === "string" ? new Date(value) : undefined;
    if (!date || Number.isNaN(date.getTime())) invalid(`timestamp ${field}`);
    return date;
}

function mapCounts(data: ListingSourceCountsByTypeData | undefined, field: string) {
    if (data == null) invalid(`missing ${field}`);
    const byType = Object.fromEntries(
        LISTING_SOURCE_TYPES.map((type) => [
            type,
            count(data[COUNT_FIELDS[type]], `${field}.${COUNT_FIELDS[type]}`),
        ]),
    ) as Record<ListingSourceType, number>;
    const total = LISTING_SOURCE_TYPES.reduce((sum, type) => sum + byType[type], 0);
    if (!Number.isSafeInteger(total)) invalid(`count ${field}`);
    return { total, byType } satisfies ListingSourceTypeCounts;
}

/** Requires `parts` to add up to `whole` for every type, as the contract states. */
function requireSum(
    whole: ListingSourceTypeCounts,
    parts: readonly ListingSourceTypeCounts[],
    field: string,
) {
    for (const type of LISTING_SOURCE_TYPES) {
        const sum = parts.reduce((total, part) => total + part.byType[type], 0);
        if (sum !== whole.byType[type]) invalid(`${field} do not add up for ${type}`);
    }
}

/** Requires codes in strictly ascending order, which also rules out repeats. */
function requireOrdered(codes: readonly string[], field: string) {
    for (let index = 1; index < codes.length; index++) {
        if (codes[index - 1] >= codes[index]) invalid(`${field} out of order or repeated`);
    }
}

function mapEstimate(
    data: EstimatedEligibleByTypeData | undefined,
    estimatedAt: string | undefined,
    field: string,
): EligibleSourceEstimate | undefined {
    if (data == null && estimatedAt == null) return undefined;
    if (data == null || estimatedAt == null) invalid(`${field} estimate without its time`);
    const byType: Partial<Record<ListingSourceType, number>> = {};
    for (const type of LISTING_SOURCE_TYPES) {
        const value = data[COUNT_FIELDS[type]];
        if (value != null) {
            byType[type] = count(value, `${field}.estimatedEligible.${type}`, MAX_ESTIMATE);
        }
    }
    if (Object.keys(byType).length === 0) invalid(`${field} estimate without a type`);
    return { byType, estimatedAt: timestamp(estimatedAt, `${field}.estimatedAt`) };
}

function mapSubdivision(
    data: PublicListingSourceSubdivisionCoverageData,
    country: CountryCode,
): SubdivisionCoverage {
    const subdivision = parseSubdivisionCode(data.subdivision);
    if (!subdivision || getSubdivisionCountry(subdivision) !== country) {
        invalid(`subdivision of ${country}`);
    }
    return { subdivision, sources: mapCounts(data.sources, subdivision) };
}

function mapCountry(data: PublicListingSourceCountryCoverageData): CountryCoverage {
    const country = parseCountryCode(data.country);
    if (!country) invalid("country code");
    if (!Array.isArray(data.bySubdivision)) invalid(`missing ${country}.bySubdivision`);
    const sources = mapCounts(data.sources, country);
    const withoutSubdivision = mapCounts(data.withoutSubdivision, `${country}.withoutSubdivision`);
    const bySubdivision = data.bySubdivision.map((item) => mapSubdivision(item, country));
    requireOrdered(
        bySubdivision.map((item) => item.subdivision),
        `${country}.bySubdivision`,
    );
    requireSum(
        sources,
        [withoutSubdivision, ...bySubdivision.map((item) => item.sources)],
        `${country} subdivisions`,
    );
    const estimate = mapEstimate(data.estimatedEligible, data.estimatedAt, country);
    return { country, sources, withoutSubdivision, bySubdivision, ...(estimate && { estimate }) };
}

/**
 * Maps `getPublicListingSourceCoverage`. Fails closed on an unreadable snapshot: a missing part,
 * a negative or non-integer count, an unknown code, a subdivision outside its country, codes out
 * of order or repeated, parts that do not add up to their whole, or an estimate without its time
 * (or a time without an estimate), without an estimated type or above the contract's maximum.
 */
export function mapToListingSourceCoverage(
    data: PublicListingSourceCoverageData,
): ListingSourceCoverage {
    if (!Array.isArray(data.byCountry)) invalid("missing byCountry");
    const total = mapCounts(data.total, "total");
    const withoutCountry = mapCounts(data.withoutCountry, "withoutCountry");
    const byCountry = data.byCountry.map(mapCountry);
    requireOrdered(
        byCountry.map((item) => item.country),
        "byCountry",
    );
    requireSum(total, [withoutCountry, ...byCountry.map((item) => item.sources)], "countries");
    return { asOf: timestamp(data.asOf, "asOf"), total, withoutCountry, byCountry };
}

/** Countries with at least one monitored dealer. */
export function countDealerCountries(coverage: ListingSourceCoverage): number {
    return coverage.byCountry.filter(({ sources }) => sources.byType.DEALER > 0).length;
}

/**
 * The share of the estimated eligible sources that are monitored, or `undefined` when the type is
 * not estimated or estimated at 0. It can exceed 1 when the estimate was low; do not clamp it
 * without saying so.
 */
export function estimatedCoverageShare(
    monitored: number,
    estimated: number | undefined,
): number | undefined {
    return estimated ? monitored / estimated : undefined;
}

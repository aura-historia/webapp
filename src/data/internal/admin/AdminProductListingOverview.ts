import type {
    AdminProductListingContentStatisticsData,
    AdminProductListingOverviewData,
    AdminValueDistributionData,
} from "@/client";
import {
    type AdminDailyProductListingStatistics,
    mapProductListingHistory,
} from "./AdminDailyStatistics.ts";
import type { AdminHistory } from "./AdminHistory.ts";
import {
    ADMIN_LISTING_AVAILABILITY_KEYS,
    ADMIN_LISTING_LIFECYCLE_KEYS,
    type AdminListingAvailabilityKey,
    type AdminListingLifecycleKey,
} from "./AdminOverview.ts";
import {
    type AdminStatisticsScope,
    byScope,
    checkSchemaVersion,
    count,
    InvalidAdminStatisticsError,
    measure,
    share,
} from "./AdminStatistics.ts";

/** `EXACT`: every active listing was measured. `SAMPLE`: a random sample; figures are approximate. */
export type AdminListingMeasurement = "EXACT" | "SAMPLE";

export type AdminValueDistribution = {
    readonly mean: number;
    readonly p10: number;
    readonly median: number;
    readonly p90: number;
};

export type AdminListingContentDistributionKey = "titleLength" | "descriptionLength" | "imageCount";

export const ADMIN_LISTING_CONTENT_DISTRIBUTION_KEYS: readonly AdminListingContentDistributionKey[] =
    ["titleLength", "descriptionLength", "imageCount"];

export type AdminListingCoverageKey =
    | "title"
    | "description"
    | "images"
    | "availability"
    | "embedding";

export const ADMIN_LISTING_COVERAGE_KEYS: readonly AdminListingCoverageKey[] = [
    "title",
    "description",
    "images",
    "availability",
    "embedding",
];

export type AdminListingPriceKindKey = "monetary" | "range" | "onRequest" | "none";

export const ADMIN_LISTING_PRICE_KIND_KEYS: readonly AdminListingPriceKindKey[] = [
    "monetary",
    "range",
    "onRequest",
    "none",
];

/** Content statistics of one group of active listings (all, or one source type). */
export type AdminListingContentStatistics = {
    /** Listings measured; with `SAMPLE`, the sample size, not the catalogue size. */
    readonly listings: number;
    readonly distributions: Readonly<
        Record<AdminListingContentDistributionKey, AdminValueDistribution>
    >;
    /** Shares from 0 to 1. */
    readonly coverage: Readonly<Record<AdminListingCoverageKey, number>>;
    /** Shares by asking-price kind, from 0 to 1. */
    readonly priceKinds: Readonly<Record<AdminListingPriceKindKey, number>>;
    /** Shares per current source availability, from 0 to 1; they add up to `coverage.availability`. */
    readonly availability: Readonly<Record<AdminListingAvailabilityKey, number>>;
};

/**
 * Live listing counts, the `productListings` part of the landing overview: exact below about
 * 100,000 listings, estimated from database statistics above.
 */
export type AdminProductListingCounts = {
    readonly total: number;
    readonly byLifecycle: Readonly<Record<AdminListingLifecycleKey, number>>;
    /** Active listings only. */
    readonly activeAvailability: Readonly<Record<AdminListingAvailabilityKey, number>>;
    readonly activeWithoutAvailability: number;
};

/** Live content statistics of the active product listings. */
export type AdminProductListingOverview = {
    readonly counts: AdminProductListingCounts;
    readonly measurement: AdminListingMeasurement;
    readonly groups: Readonly<Record<AdminStatisticsScope, AdminListingContentStatistics>>;
    /** Figures recorded once per closed UTC day (`history`); a missing day was not recorded. */
    readonly history: AdminHistory<AdminDailyProductListingStatistics>;
};

function valueDistribution(data: AdminValueDistributionData): AdminValueDistribution {
    return {
        mean: measure(data.mean),
        p10: measure(data.p10),
        median: measure(data.median),
        p90: measure(data.p90),
    };
}

function content(data: AdminProductListingContentStatisticsData): AdminListingContentStatistics {
    return {
        listings: count(data.listings),
        distributions: {
            titleLength: valueDistribution(data.titleLength),
            descriptionLength: valueDistribution(data.descriptionLength),
            imageCount: valueDistribution(data.imageCount),
        },
        coverage: {
            title: share(data.coverage.title),
            description: share(data.coverage.description),
            images: share(data.coverage.images),
            availability: share(data.coverage.availability),
            embedding: share(data.coverage.embedding),
        },
        priceKinds: {
            monetary: share(data.coverage.price.monetary),
            range: share(data.coverage.price.range),
            onRequest: share(data.coverage.price.onRequest),
            none: share(data.coverage.price.none),
        },
        availability: Object.fromEntries(
            ADMIN_LISTING_AVAILABILITY_KEYS.map((key) => [
                key,
                share(data.coverage.byAvailability[key]),
            ]),
        ) as Record<AdminListingAvailabilityKey, number>,
    };
}

function counts(data: AdminProductListingOverviewData["counts"]): AdminProductListingCounts {
    const record = <Key extends string>(
        source: Readonly<Record<Key, number>>,
        keys: readonly Key[],
    ) => Object.fromEntries(keys.map((key) => [key, count(source[key])])) as Record<Key, number>;
    return {
        total: count(data.total),
        byLifecycle: record(data.byLifecycle, ADMIN_LISTING_LIFECYCLE_KEYS),
        activeAvailability: record(data.activeAvailability, ADMIN_LISTING_AVAILABILITY_KEYS),
        activeWithoutAvailability: count(data.activeWithoutAvailability),
    };
}

export function mapToAdminProductListingOverview(
    data: AdminProductListingOverviewData,
): AdminProductListingOverview {
    checkSchemaVersion(data.schemaVersion, "product listing overview");
    // An unknown measurement would leave the figures unlabelled; refuse it.
    if (data.measurement !== "EXACT" && data.measurement !== "SAMPLE") {
        throw new InvalidAdminStatisticsError(
            `Unknown product listing measurement: ${String(data.measurement)}`,
        );
    }
    return {
        history: mapProductListingHistory(data.history),
        counts: counts(data.counts),
        measurement: data.measurement,
        groups: byScope(data.all, data.byType, content),
    };
}

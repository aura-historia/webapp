import type {
    AdminProductListingContentStatisticsData,
    AdminProductListingOverviewData,
    AdminValueDistributionData,
} from "@/client";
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
};

/** Live content statistics of the active product listings. */
export type AdminProductListingOverview = {
    readonly measurement: AdminListingMeasurement;
    readonly groups: Readonly<Record<AdminStatisticsScope, AdminListingContentStatistics>>;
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
        measurement: data.measurement,
        groups: byScope(data.all, data.byType, content),
    };
}

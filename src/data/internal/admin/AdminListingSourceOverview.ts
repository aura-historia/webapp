import type {
    AdminListingCountDistributionData,
    AdminListingSourceGroupStatisticsData,
    AdminListingSourceOverviewData,
} from "@/client";
import {
    type AdminDailyListingSourceStatistics,
    mapListingSourceHistory,
} from "./AdminDailyStatistics.ts";
import type { AdminHistory } from "./AdminHistory.ts";
import { ADMIN_INGESTION_METHOD_KEYS, type AdminIngestionMethodKey } from "./AdminOverview.ts";
import {
    ADMIN_SOURCE_TYPE_KEYS,
    type AdminCountDistribution,
    type AdminSourceTypeKey,
    type AdminStatisticsScope,
    byScope,
    checkSchemaVersion,
    count,
    countDistribution,
    timestamp,
} from "./AdminStatistics.ts";

/** Mean, median, P90 and max of a per-source listing count. */
export type AdminListingCountDistribution = AdminCountDistribution;

export type AdminListingsPerSourceKey =
    | "total"
    | "active"
    | "activeSoldOrUnavailable"
    | "activeOther"
    | "withdrawn";

/** Table order: `active` splits into its two parts, then `withdrawn`. */
export const ADMIN_LISTINGS_PER_SOURCE_KEYS: readonly AdminListingsPerSourceKey[] = [
    "total",
    "active",
    "activeSoldOrUnavailable",
    "activeOther",
    "withdrawn",
];

export type AdminListingSourcePresenceKey =
    | "withActiveListings"
    | "onlyWithdrawnListings"
    | "withoutListings";

export const ADMIN_LISTING_SOURCE_PRESENCE_KEYS: readonly AdminListingSourcePresenceKey[] = [
    "withActiveListings",
    "onlyWithdrawnListings",
    "withoutListings",
];

/** One group of sources (all, or one type) in the stored calculation. */
export type AdminListingSourceGroupStatistics = {
    /** The group's current sources by whether they had listings at `asOf`; they add up to them. */
    readonly presence: Readonly<Record<AdminListingSourcePresenceKey, number>>;
    /** Over the sources with at least one listing. */
    readonly listingsPerSource: Readonly<
        Record<AdminListingsPerSourceKey, AdminListingCountDistribution>
    >;
    readonly activity: {
        readonly listingsCreatedLast7Days: number;
        readonly sourcesWithNewListingsLast7Days: number;
        /** Sources with active listings whose newest listing is older than 30 days. */
        readonly quietSources: number;
    };
};

export type AdminListingSourceCountryCount = {
    /** ISO 3166-1 alpha-2, as the API sends it. */
    readonly country: string;
    readonly sources: number;
};

export type AdminListingSourcePlatformCount = {
    readonly platformTechnology: string;
    readonly sources: number;
};

export type AdminListingSourceOverview = {
    /** Live and exact: read on every request. */
    readonly sources: {
        readonly total: number;
        readonly byType: Readonly<Record<AdminSourceTypeKey, number>>;
        /** Most sources first, as the API orders them. */
        readonly byCountry: readonly AdminListingSourceCountryCount[];
        readonly withoutCountry: number;
        readonly byPlatformTechnology: readonly AdminListingSourcePlatformCount[];
        readonly withoutPlatformTechnology: number;
        readonly withoutIngestionMethod: number;
        /**
         * Source-method assignments. A source with several methods counts for each, so these
         * values may add up to more than `total`.
         */
        readonly methodAssignments: Readonly<Record<AdminIngestionMethodKey, number>>;
    };
    /**
     * A stored calculation, exact as of `asOf` and refreshed about every six hours. Absent until
     * the first calculation after a deploy is stored.
     */
    readonly listingStatistics?: {
        readonly asOf: Date;
        readonly groups: Readonly<Record<AdminStatisticsScope, AdminListingSourceGroupStatistics>>;
    };
    /** Figures recorded once per closed UTC day (`history`); a missing day was not recorded. */
    readonly history: AdminHistory<AdminDailyListingSourceStatistics>;
};

function distribution(data: AdminListingCountDistributionData): AdminListingCountDistribution {
    return countDistribution(data);
}

function group(data: AdminListingSourceGroupStatisticsData): AdminListingSourceGroupStatistics {
    return {
        presence: {
            withActiveListings: count(data.presence.withActiveListings),
            onlyWithdrawnListings: count(data.presence.onlyWithdrawnListings),
            withoutListings: count(data.presence.withoutListings),
        },
        listingsPerSource: {
            total: distribution(data.listingsPerSource.total),
            active: distribution(data.listingsPerSource.active),
            activeSoldOrUnavailable: distribution(data.listingsPerSource.activeSoldOrUnavailable),
            activeOther: distribution(data.listingsPerSource.activeOther),
            withdrawn: distribution(data.listingsPerSource.withdrawn),
        },
        activity: {
            listingsCreatedLast7Days: count(data.activity.listingsCreatedLast7Days),
            sourcesWithNewListingsLast7Days: count(data.activity.sourcesWithNewListingsLast7Days),
            quietSources: count(data.activity.quietSources),
        },
    };
}

export function mapToAdminListingSourceOverview(
    data: AdminListingSourceOverviewData,
): AdminListingSourceOverview {
    checkSchemaVersion(data.schemaVersion, "listing source overview");
    const { sources, listingStatistics } = data;
    return {
        history: mapListingSourceHistory(data.history),
        sources: {
            total: count(sources.total),
            byType: Object.fromEntries(
                ADMIN_SOURCE_TYPE_KEYS.map((key) => [key, count(sources.byType[key])]),
            ) as Record<AdminSourceTypeKey, number>,
            byCountry: sources.byCountry.map((entry) => ({
                country: entry.country,
                sources: count(entry.sources),
            })),
            withoutCountry: count(sources.withoutCountry),
            byPlatformTechnology: sources.byPlatformTechnology.map((entry) => ({
                platformTechnology: entry.platformTechnology,
                sources: count(entry.sources),
            })),
            withoutPlatformTechnology: count(sources.withoutPlatformTechnology),
            withoutIngestionMethod: count(sources.withoutIngestionMethod),
            methodAssignments: Object.fromEntries(
                ADMIN_INGESTION_METHOD_KEYS.map((key) => [
                    key,
                    count(sources.methodAssignments[key]),
                ]),
            ) as Record<AdminIngestionMethodKey, number>,
        },
        ...(listingStatistics && {
            listingStatistics: {
                asOf: timestamp(listingStatistics.asOf),
                groups: byScope(listingStatistics.all, listingStatistics.byType, group),
            },
        }),
    };
}

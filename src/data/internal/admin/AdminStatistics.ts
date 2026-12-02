import type {
    AdminCountDistributionData,
    AdminOverviewUserTierCountsData,
    AdminWindowCountsData,
} from "@/client";

/**
 * Shared shapes and checks for the admin statistics responses: the listing source and product
 * listing overviews, which group their figures by listing source type, and the user, saved-search
 * and watchlist overviews.
 */

export const SUPPORTED_ADMIN_STATISTICS_SCHEMA_VERSION = 1;

export type AdminSourceTypeKey = "dealer" | "auctionHouse" | "marketplace" | "auctionPlatform";

/** The API's order, which the type switch follows. */
export const ADMIN_SOURCE_TYPE_KEYS: readonly AdminSourceTypeKey[] = [
    "dealer",
    "auctionHouse",
    "marketplace",
    "auctionPlatform",
];

/** "all" plus one entry per source type: what the statistics' type switch can show. */
export type AdminStatisticsScope = "all" | AdminSourceTypeKey;

export const ADMIN_STATISTICS_SCOPES: readonly AdminStatisticsScope[] = [
    "all",
    ...ADMIN_SOURCE_TYPE_KEYS,
];

/** The response does not match the semantics this client understands. */
export class InvalidAdminStatisticsError extends Error {}

export function checkSchemaVersion(version: number, name: string): void {
    // A newer contract version may change what a figure means; refuse it rather than mislabel it.
    if (version !== SUPPORTED_ADMIN_STATISTICS_SCHEMA_VERSION) {
        throw new InvalidAdminStatisticsError(
            `Unsupported ${name} schema version: ${String(version)}`,
        );
    }
}

/** A count of sources or listings: a non-negative safe integer. */
export function count(value: number): number {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new InvalidAdminStatisticsError("Statistics counts must be non-negative integers");
    }
    return value;
}

/** A count the contract says is at least one (an entry of a "by …" list). */
export function positiveCount(value: number): number {
    if (count(value) < 1) {
        throw new InvalidAdminStatisticsError("Listed statistics entries must count at least one");
    }
    return value;
}

/** A mean or percentile: a finite, non-negative number (percentiles may be fractional). */
export function measure(value: number): number {
    if (!Number.isFinite(value) || value < 0) {
        throw new InvalidAdminStatisticsError("Statistics figures must be finite and not negative");
    }
    return value;
}

/** A share of listings, from 0 to 1. */
export function share(value: number): number {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
        throw new InvalidAdminStatisticsError("Statistics shares must lie between 0 and 1");
    }
    return value;
}

export function byScope<Source, Target>(
    all: Source,
    byType: Readonly<Record<AdminSourceTypeKey, Source>>,
    map: (value: Source) => Target,
): Readonly<Record<AdminStatisticsScope, Target>> {
    return {
        all: map(all),
        ...(Object.fromEntries(
            ADMIN_SOURCE_TYPE_KEYS.map((key) => [key, map(byType[key])]),
        ) as Record<AdminSourceTypeKey, Target>),
    };
}

/** A stored calculation's `asOf`, or another time the API sends. */
export function timestamp(value: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new InvalidAdminStatisticsError("Statistics times must be date-times");
    }
    return date;
}

/** Counts per window before a reference time (the read, or a calculation's `asOf`). */
export type AdminWindowCounts = {
    readonly last24Hours: number;
    readonly last7Days: number;
    readonly last30Days: number;
};

export type AdminWindowKey = keyof AdminWindowCounts;

export const ADMIN_WINDOW_KEYS: readonly AdminWindowKey[] = [
    "last24Hours",
    "last7Days",
    "last30Days",
];

export function windowCounts(data: AdminWindowCountsData): AdminWindowCounts {
    const windows = {
        last24Hours: count(data.last24Hours),
        last7Days: count(data.last7Days),
        last30Days: count(data.last30Days),
    };
    // Each window contains the shorter ones; anything else is not a count this client understands.
    if (windows.last24Hours > windows.last7Days || windows.last7Days > windows.last30Days) {
        throw new InvalidAdminStatisticsError("Statistics windows must contain the shorter ones");
    }
    return windows;
}

/**
 * Counts per run of UTC calendar days that ends with the read's UTC day, today included. Unlike
 * {@link AdminWindowCounts}, these are days, not the hours before the read.
 */
export type AdminDayWindowCounts = {
    readonly today: number;
    readonly last7Days: number;
    readonly last30Days: number;
};

export type AdminDayWindowKey = keyof AdminDayWindowCounts;

export const ADMIN_DAY_WINDOW_KEYS: readonly AdminDayWindowKey[] = [
    "today",
    "last7Days",
    "last30Days",
];

export function dayWindowCounts(data: AdminDayWindowCounts): AdminDayWindowCounts {
    const windows = {
        today: count(data.today),
        last7Days: count(data.last7Days),
        last30Days: count(data.last30Days),
    };
    if (windows.today > windows.last7Days || windows.last7Days > windows.last30Days) {
        throw new InvalidAdminStatisticsError("Statistics windows must contain the shorter ones");
    }
    return windows;
}

/** Mean, median, P90 and max of a count over the members of a group. */
export type AdminCountDistribution = {
    readonly mean: number;
    readonly median: number;
    readonly p90: number;
    readonly max: number;
};

export function countDistribution(data: AdminCountDistributionData): AdminCountDistribution {
    return {
        mean: measure(data.mean),
        median: measure(data.median),
        p90: measure(data.p90),
        max: count(data.max),
    };
}

export type AdminTierKey = "free" | "pro" | "ultimate";

export const ADMIN_TIER_KEYS: readonly AdminTierKey[] = ["free", "pro", "ultimate"];

export function tierCounts(
    data: AdminOverviewUserTierCountsData,
): Readonly<Record<AdminTierKey, number>> {
    return { free: count(data.free), pro: count(data.pro), ultimate: count(data.ultimate) };
}

/** A part derived by subtracting one count from another; negative means the counts disagree. */
export function difference(whole: number, part: number): number {
    if (part > whole) {
        throw new InvalidAdminStatisticsError("Statistics parts must not exceed their whole");
    }
    return whole - part;
}

/**
 * Shared shapes and checks for the admin statistics responses (`getAdminListingSourceOverview`,
 * `getAdminProductListingOverview`). Both group their figures by listing source type.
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

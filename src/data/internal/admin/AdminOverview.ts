import type { AdminDailyTrendsData, AdminOverviewData } from "@/client";
import { type AdminHistory, mapHistory } from "./AdminHistory.ts";

export const SUPPORTED_ADMIN_OVERVIEW_SCHEMA_VERSION = 1;

/** Named counters that belong to one aggregate group. Keys keep the API's order. */
export type AdminOverviewBreakdown<Key extends string> = Readonly<Record<Key, number>>;

export type AdminUserTierKey = "free" | "pro" | "ultimate";
export type AdminUserRoleKey = "user" | "admin";
export type AdminApplicationStateKey =
    "submitted" | "inReview" | "approved" | "rejected" | "withdrawn";
export type AdminContentNoticeStateKey = "submitted";
export type AdminIngestionMethodKey = "webCrawl" | "shopify" | "woocommerce" | "partnerApi";
export type AdminListingLifecycleKey = "active" | "withdrawn";
export type AdminListingAvailabilityKey =
    | "available"
    | "inStock"
    | "limitedAvailability"
    | "backOrder"
    | "madeToOrder"
    | "preOrder"
    | "preSale"
    | "unavailable"
    | "reserved"
    | "outOfStock"
    | "soldOut";

export type AdminOverview = {
    readonly users: {
        readonly total: number;
        readonly byTier: AdminOverviewBreakdown<AdminUserTierKey>;
        readonly byRole: AdminOverviewBreakdown<AdminUserRoleKey>;
        readonly withMarketingConsent: number;
        /** Users created in the 168 hours before the read. */
        readonly signupsLast7Days: number;
    };
    readonly searchFilters: { readonly active: number };
    readonly watchlist: { readonly activeEntries: number };
    readonly partnershipApplications: {
        readonly total: number;
        readonly byState: AdminOverviewBreakdown<AdminApplicationStateKey>;
    };
    /** Content notices; only the open (`submitted`) count is kept, the decided counts are not shown. */
    readonly contentNotices: {
        readonly total: number;
        readonly byState: AdminOverviewBreakdown<AdminContentNoticeStateKey>;
    };
    readonly parties: { readonly total: number };
    readonly partnerships: { readonly total: number };
    readonly listingSources: {
        readonly total: number;
        readonly withoutIngestionMethod: number;
    };
    readonly productListings: {
        readonly total: number;
        readonly byLifecycle: AdminOverviewBreakdown<AdminListingLifecycleKey>;
        /** Availability counts include ACTIVE listings only. */
        readonly activeAvailability: AdminOverviewBreakdown<AdminListingAvailabilityKey>;
        readonly activeWithoutAvailability: number;
    };
    /** Headline figures of the last 30 closed UTC days. */
    readonly trends: AdminHistory<AdminDailyTrends>;
};

/** Headline figures of one day; each is the same as in its drill-down's history. */
export type AdminDailyTrends = {
    readonly users: number;
    /** Flow: users created within the day. */
    readonly signups: number;
    /** Users active on the day. */
    readonly activeUsers: number;
    readonly activeSearchFilters: number;
    readonly activeWatchlistEntries: number;
    readonly activeProductListings: number;
    /** Flow: listings created within the day. */
    readonly productListingsCreated: number;
};

/**
 * Applications that still need a decision: submitted and in review. They are distinct states, so
 * their sum is exact; approved, rejected and withdrawn applications are closed.
 */
export function applicationsAwaitingReview(overview: AdminOverview): number {
    const { submitted, inReview } = overview.partnershipApplications.byState;
    return submitted + inReview;
}

/** Content notices that still need a decision: the submitted ones, the only state the overview reads. */
export function noticesAwaitingReview(overview: AdminOverview): number {
    return overview.contentNotices.byState.submitted;
}

/** The response does not match the counter semantics this client understands. */
export class InvalidAdminOverviewError extends Error {}

function count(value: number): number {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new InvalidAdminOverviewError(
            "Admin overview counters must be non-negative integers",
        );
    }
    return value;
}

function breakdown<Key extends string>(
    source: Readonly<Record<Key, number>>,
    keys: readonly Key[],
): AdminOverviewBreakdown<Key> {
    return Object.fromEntries(keys.map((key) => [key, count(source[key])])) as Record<Key, number>;
}

export const ADMIN_USER_TIER_KEYS: readonly AdminUserTierKey[] = ["free", "pro", "ultimate"];
export const ADMIN_USER_ROLE_KEYS: readonly AdminUserRoleKey[] = ["user", "admin"];
export const ADMIN_APPLICATION_STATE_KEYS: readonly AdminApplicationStateKey[] = [
    "submitted",
    "inReview",
    "approved",
    "rejected",
    "withdrawn",
];
/** Later states arrive as new keys; this client reads only the ones it knows. */
export const ADMIN_CONTENT_NOTICE_STATE_KEYS: readonly AdminContentNoticeStateKey[] = ["submitted"];
export const ADMIN_INGESTION_METHOD_KEYS: readonly AdminIngestionMethodKey[] = [
    "webCrawl",
    "shopify",
    "woocommerce",
    "partnerApi",
];
export const ADMIN_LISTING_LIFECYCLE_KEYS: readonly AdminListingLifecycleKey[] = [
    "active",
    "withdrawn",
];
export const ADMIN_LISTING_AVAILABILITY_KEYS: readonly AdminListingAvailabilityKey[] = [
    "available",
    "inStock",
    "limitedAvailability",
    "backOrder",
    "madeToOrder",
    "preOrder",
    "preSale",
    "unavailable",
    "reserved",
    "outOfStock",
    "soldOut",
];

export function mapToAdminOverview(data: AdminOverviewData): AdminOverview {
    // A newer contract version may change counter semantics; refuse it rather than mislabel it.
    if (data.schemaVersion !== SUPPORTED_ADMIN_OVERVIEW_SCHEMA_VERSION) {
        throw new InvalidAdminOverviewError(
            `Unsupported admin overview schema version: ${String(data.schemaVersion)}`,
        );
    }

    return {
        users: {
            total: count(data.users.total),
            byTier: breakdown(data.users.byTier, ADMIN_USER_TIER_KEYS),
            byRole: breakdown(data.users.byRole, ADMIN_USER_ROLE_KEYS),
            withMarketingConsent: count(data.users.withMarketingConsent),
            signupsLast7Days: count(data.users.signupsLast7Days),
        },
        searchFilters: { active: count(data.searchFilters.active) },
        watchlist: { activeEntries: count(data.watchlist.activeEntries) },
        partnershipApplications: {
            total: count(data.partnershipApplications.total),
            byState: breakdown(data.partnershipApplications.byState, ADMIN_APPLICATION_STATE_KEYS),
        },
        contentNotices: {
            total: count(data.contentNotices.total),
            byState: breakdown(data.contentNotices.byState, ADMIN_CONTENT_NOTICE_STATE_KEYS),
        },
        parties: { total: count(data.parties.total) },
        partnerships: { total: count(data.partnerships.total) },
        listingSources: {
            total: count(data.listingSources.total),
            withoutIngestionMethod: count(data.listingSources.withoutIngestionMethod),
        },
        productListings: {
            total: count(data.productListings.total),
            byLifecycle: breakdown(data.productListings.byLifecycle, ADMIN_LISTING_LIFECYCLE_KEYS),
            activeAvailability: breakdown(
                data.productListings.activeAvailability,
                ADMIN_LISTING_AVAILABILITY_KEYS,
            ),
            activeWithoutAvailability: count(data.productListings.activeWithoutAvailability),
        },
        trends: mapHistory(
            data.trends,
            dailyTrends,
            (message) => new InvalidAdminOverviewError(message),
        ),
    };
}

function dailyTrends(data: AdminDailyTrendsData): AdminDailyTrends {
    return {
        users: count(data.users),
        signups: count(data.signups),
        activeUsers: count(data.activeUsers),
        activeSearchFilters: count(data.activeSearchFilters),
        activeWatchlistEntries: count(data.activeWatchlistEntries),
        activeProductListings: count(data.activeProductListings),
        productListingsCreated: count(data.productListingsCreated),
    };
}

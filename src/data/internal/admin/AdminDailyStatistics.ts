import type {
    AdminDailyListingSourceStatisticsData,
    AdminDailyProductListingStatisticsData,
    AdminDailySearchFilterStatisticsData,
    AdminDailyUserStatisticsData,
    AdminDailyWatchlistStatisticsData,
    AdminListingSourceHistoryData,
    AdminProductListingHistoryData,
    AdminSearchFilterHistoryData,
    AdminUserHistoryData,
    AdminWatchlistHistoryData,
} from "@/client";
import { type AdminHistory, checkParts, mapHistory } from "./AdminHistory.ts";
import { ADMIN_LISTING_LIFECYCLE_KEYS, type AdminListingLifecycleKey } from "./AdminOverview.ts";
import type { AdminListingMeasurement } from "./AdminProductListingOverview.ts";
import type {
    AdminActivationStateKey,
    AdminMatchFeedback,
    AdminMatchingEvidencePolicyKey,
    AdminMatchingRunStatus,
} from "./AdminSearchFilterOverview.ts";
import {
    ADMIN_DAY_WINDOW_KEYS,
    ADMIN_SOURCE_TYPE_KEYS,
    ADMIN_TIER_KEYS,
    type AdminDayWindowCounts,
    type AdminSourceTypeKey,
    type AdminTierKey,
    count,
    dayWindowCounts,
    InvalidAdminStatisticsError,
    share,
    tierCounts,
} from "./AdminStatistics.ts";

/**
 * The figures recorded for one closed UTC day, per admin overview (the `history` of the section
 * overviews and the `trends` of the landing overview). Levels are counted at the day's `asOf`;
 * flows count what was created within the day and still existed then.
 */

const invalidStatistics = (message: string) => new InvalidAdminStatisticsError(message);

const EVIDENCE_POLICY_KEYS: readonly AdminMatchingEvidencePolicyKey[] = [
    "textOnly",
    "textAndOneImage",
    "enhancedTextAndFourImages",
];

function activationStates(
    data: AdminDailySearchFilterStatisticsData["byState"],
): Readonly<Record<AdminActivationStateKey, number>> {
    return {
        active: count(data.active),
        inactiveByUser: count(data.inactiveByUser),
        inactiveByRestrictedPlan: count(data.inactiveByRestrictedPlan),
    };
}

// ─── Users ──────────────────────────────────────────────────────────────────

export type AdminDailyUserStatistics = {
    readonly total: number;
    readonly byTier: Readonly<Record<AdminTierKey, number>>;
    readonly suspended: number;
    /** Flow: users created within the day. */
    readonly signups: number;
    /** Flow: accounts deleted within the day. */
    readonly deletions: number;
    /** Runs of UTC days ending with the day; `today` counts the users active on it. */
    readonly active: AdminDayWindowCounts;
    readonly activeByTier: Readonly<Record<AdminTierKey, AdminDayWindowCounts>>;
    readonly withMarketingConsent: number;
    /** Flow: users whose consent is granted and last changed within the day. */
    readonly marketingConsentGranted: number;
    /** Flow: users whose consent is withdrawn and last changed within the day. */
    readonly marketingConsentWithdrawn: number;
    readonly withActiveSearchFilter: number;
    readonly withActiveWatchlist: number;
    readonly withIntegration: number;
    readonly withIntegrationUsedLast7Days: number;
};

function dailyUser(data: AdminDailyUserStatisticsData): AdminDailyUserStatistics {
    const total = count(data.total);
    const byTier = tierCounts(data.byTier);
    checkParts(total, byTier, invalidStatistics);
    const active = dayWindowCounts(data.active);
    const activeByTier = Object.fromEntries(
        ADMIN_TIER_KEYS.map((key) => [key, dayWindowCounts(data.activeByTier[key])]),
    ) as Record<AdminTierKey, AdminDayWindowCounts>;
    for (const window of ADMIN_DAY_WINDOW_KEYS) {
        checkParts(
            active[window],
            Object.fromEntries(ADMIN_TIER_KEYS.map((key) => [key, activeByTier[key][window]])),
            invalidStatistics,
        );
    }
    return {
        total,
        byTier,
        suspended: count(data.suspended),
        signups: count(data.signups),
        deletions: count(data.deletions),
        active,
        activeByTier,
        withMarketingConsent: count(data.withMarketingConsent),
        marketingConsentGranted: count(data.marketingConsentGranted),
        marketingConsentWithdrawn: count(data.marketingConsentWithdrawn),
        withActiveSearchFilter: count(data.withActiveSearchFilter),
        withActiveWatchlist: count(data.withActiveWatchlist),
        withIntegration: count(data.withIntegration),
        withIntegrationUsedLast7Days: count(data.withIntegrationUsedLast7Days),
    };
}

export function mapUserHistory(data: AdminUserHistoryData): AdminHistory<AdminDailyUserStatistics> {
    return mapHistory(data, dailyUser, invalidStatistics);
}

// ─── Saved searches ─────────────────────────────────────────────────────────

export type AdminDailyMatchingRun = {
    readonly status: AdminMatchingRunStatus;
    /** Saved searches the run matches. */
    readonly filters: number;
    readonly failedFilters: number;
};

export type AdminDailySearchFilterStatistics = {
    readonly total: number;
    readonly byState: Readonly<Record<AdminActivationStateKey, number>>;
    readonly activeWithNotifications: number;
    readonly activeByMatchingEvidencePolicy: Readonly<
        Record<AdminMatchingEvidencePolicyKey, number>
    >;
    /** Flow: saved searches created within the day. */
    readonly created: number;
    /** Flow: matches created within the day. */
    readonly matchesCreated: number;
    /** Feedback on the matches of the 720 hours before the day ended: a rolling level. */
    readonly matchFeedbackLast30Days: AdminMatchFeedback;
    /** The latest run whose window ended within the day; absent for a day without one. */
    readonly matchingRun?: AdminDailyMatchingRun;
};

const RUN_STATUSES: readonly AdminMatchingRunStatus[] = ["RUNNING", "COMPLETED", "INTERRUPTED"];

function dailySearchFilters(
    data: AdminDailySearchFilterStatisticsData,
): AdminDailySearchFilterStatistics {
    const total = count(data.total);
    const byState = activationStates(data.byState);
    checkParts(total, byState, invalidStatistics);
    const activeByMatchingEvidencePolicy = Object.fromEntries(
        EVIDENCE_POLICY_KEYS.map((key) => [key, count(data.activeByMatchingEvidencePolicy[key])]),
    ) as Record<AdminMatchingEvidencePolicyKey, number>;
    let matchingRun: AdminDailyMatchingRun | undefined;
    if (data.matchingRun) {
        // A status this client does not know could mean anything; refuse it rather than mislabel it.
        const status = RUN_STATUSES.find((value) => value === data.matchingRun?.status);
        if (!status) throw invalidStatistics("Unknown matching run status");
        matchingRun = {
            status,
            filters: count(data.matchingRun.filters),
            failedFilters: count(data.matchingRun.failedFilters),
        };
    }
    return {
        total,
        byState,
        activeWithNotifications: count(data.activeWithNotifications),
        activeByMatchingEvidencePolicy,
        created: count(data.created),
        matchesCreated: count(data.matchesCreated),
        matchFeedbackLast30Days: {
            positive: count(data.matchFeedbackLast30Days.positive),
            negative: count(data.matchFeedbackLast30Days.negative),
            none: count(data.matchFeedbackLast30Days.none),
        },
        ...(matchingRun && { matchingRun }),
    };
}

export function mapSearchFilterHistory(
    data: AdminSearchFilterHistoryData,
): AdminHistory<AdminDailySearchFilterStatistics> {
    return mapHistory(data, dailySearchFilters, invalidStatistics);
}

// ─── Watchlist ──────────────────────────────────────────────────────────────

export type AdminDailyWatchlistStatistics = {
    readonly total: number;
    readonly byState: Readonly<Record<AdminActivationStateKey, number>>;
    readonly activeWithNotifications: number;
    /** Flow: entries created within the day. */
    readonly created: number;
    /** Listings with at least one active entry. */
    readonly watchedListings: number;
    /** Watched active listings sold out, unavailable or out of stock. */
    readonly watchedListingsActiveSoldOrUnavailable: number;
    /** Flow: price notifications created within the day. */
    readonly priceChangedAlerts: number;
    /** Flow: availability notifications created within the day. */
    readonly availabilityChangedAlerts: number;
};

function dailyWatchlist(data: AdminDailyWatchlistStatisticsData): AdminDailyWatchlistStatistics {
    const total = count(data.total);
    const byState = activationStates(data.byState);
    checkParts(total, byState, invalidStatistics);
    return {
        total,
        byState,
        activeWithNotifications: count(data.activeWithNotifications),
        created: count(data.created),
        watchedListings: count(data.watchedListings),
        watchedListingsActiveSoldOrUnavailable: count(data.watchedListingsActiveSoldOrUnavailable),
        priceChangedAlerts: count(data.priceChangedAlerts),
        availabilityChangedAlerts: count(data.availabilityChangedAlerts),
    };
}

export function mapWatchlistHistory(
    data: AdminWatchlistHistoryData,
): AdminHistory<AdminDailyWatchlistStatistics> {
    return mapHistory(data, dailyWatchlist, invalidStatistics);
}

// ─── Listing sources ────────────────────────────────────────────────────────

export type AdminDailyListingSourceStatistics = {
    readonly total: number;
    readonly byType: Readonly<Record<AdminSourceTypeKey, number>>;
    /** Sources with a listing created within the day; not summable across days. */
    readonly withNewListings: number;
};

function dailyListingSources(
    data: AdminDailyListingSourceStatisticsData,
): AdminDailyListingSourceStatistics {
    const total = count(data.total);
    const byType = Object.fromEntries(
        ADMIN_SOURCE_TYPE_KEYS.map((key) => [key, count(data.byType[key])]),
    ) as Record<AdminSourceTypeKey, number>;
    checkParts(total, byType, invalidStatistics);
    return { total, byType, withNewListings: count(data.withNewListings) };
}

export function mapListingSourceHistory(
    data: AdminListingSourceHistoryData,
): AdminHistory<AdminDailyListingSourceStatistics> {
    return mapHistory(data, dailyListingSources, invalidStatistics);
}

// ─── Product listings ───────────────────────────────────────────────────────

export type AdminDailyProductListingStatistics = {
    /** Estimated from about 100,000 listings on, like the live counts. */
    readonly total: number;
    readonly byLifecycle: Readonly<Record<AdminListingLifecycleKey, number>>;
    /** Flow: listings created within the day. */
    readonly created: number;
    /** Shares of the active listings, from 0 to 1. */
    readonly coverage: {
        readonly measurement: AdminListingMeasurement;
        readonly images: number;
        readonly availability: number;
        readonly embedding: number;
    };
};

function dailyProductListings(
    data: AdminDailyProductListingStatisticsData,
): AdminDailyProductListingStatistics {
    const total = count(data.total);
    const byLifecycle = Object.fromEntries(
        ADMIN_LISTING_LIFECYCLE_KEYS.map((key) => [key, count(data.byLifecycle[key])]),
    ) as Record<AdminListingLifecycleKey, number>;
    checkParts(total, byLifecycle, invalidStatistics);
    const measurement = data.coverage.measurement;
    if (measurement !== "EXACT" && measurement !== "SAMPLE") {
        throw invalidStatistics("Unknown coverage measurement");
    }
    return {
        total,
        byLifecycle,
        created: count(data.created),
        coverage: {
            measurement,
            images: share(data.coverage.images),
            availability: share(data.coverage.availability),
            embedding: share(data.coverage.embedding),
        },
    };
}

export function mapProductListingHistory(
    data: AdminProductListingHistoryData,
): AdminHistory<AdminDailyProductListingStatistics> {
    return mapHistory(data, dailyProductListings, invalidStatistics);
}

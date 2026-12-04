import type { AdminWatchlistOverviewData } from "@/client";
import { type AdminDailyWatchlistStatistics, mapWatchlistHistory } from "./AdminDailyStatistics.ts";
import type { AdminHistory } from "./AdminHistory.ts";
import type { AdminListingLifecycleKey } from "./AdminOverview.ts";
import { type AdminActivationStateKey, activationStates } from "./AdminSearchFilterOverview.ts";
import {
    ADMIN_SOURCE_TYPE_KEYS,
    type AdminCountDistribution,
    type AdminSourceTypeKey,
    type AdminTierKey,
    type AdminWindowCounts,
    checkSchemaVersion,
    count,
    countDistribution,
    tierCounts,
    timestamp,
    windowCounts,
} from "./AdminStatistics.ts";

/** Watchlist metrics (`getAdminWatchlistOverview`). */
export type AdminWatchlistOverview = {
    /** Live and exact. */
    readonly entries: {
        readonly total: number;
        readonly byState: Readonly<Record<AdminActivationStateKey, number>>;
        readonly activeWithNotifications: number;
        readonly created: AdminWindowCounts;
    };
    /** Live and exact. */
    readonly perUser: {
        /** Over the users with at least one active entry. */
        readonly activeEntriesPerUser: AdminCountDistribution;
        /** `0` for a tier without a limit. */
        readonly usersAtQuota: Readonly<Record<AdminTierKey, number>>;
    };
    /** Live and exact: listings with at least one active entry, each counted once. */
    readonly watchedListings: {
        readonly total: number;
        readonly byLifecycle: Readonly<Record<AdminListingLifecycleKey, number>>;
        /** Active listings sold out, unavailable or out of stock. */
        readonly activeSoldOrUnavailable: number;
        readonly bySourceType: Readonly<Record<AdminSourceTypeKey, number>>;
        readonly withMultipleWatchers: number;
        /** The most active entries of one listing. */
        readonly maxWatchers: number;
    };
    /**
     * Watchlist notifications kept at `asOf`, from a stored calculation refreshed about every six
     * hours. Absent until the first calculation after a deploy is stored.
     */
    readonly alerts?: {
        readonly asOf: Date;
        readonly priceChanged: AdminWindowCounts;
        readonly availabilityChanged: AdminWindowCounts;
    };
    /** Figures recorded once per closed UTC day (`history`); a missing day was not recorded. */
    readonly history: AdminHistory<AdminDailyWatchlistStatistics>;
};

export function mapToAdminWatchlistOverview(
    data: AdminWatchlistOverviewData,
): AdminWatchlistOverview {
    checkSchemaVersion(data.schemaVersion, "watchlist overview");
    const { entries, perUser, watchedListings, alerts } = data;
    return {
        history: mapWatchlistHistory(data.history),
        entries: {
            total: count(entries.total),
            byState: activationStates(entries.byState),
            activeWithNotifications: count(entries.activeWithNotifications),
            created: windowCounts(entries.created),
        },
        perUser: {
            activeEntriesPerUser: countDistribution(perUser.activeEntriesPerUser),
            usersAtQuota: tierCounts(perUser.usersAtQuota),
        },
        watchedListings: {
            total: count(watchedListings.total),
            byLifecycle: {
                active: count(watchedListings.byLifecycle.active),
                withdrawn: count(watchedListings.byLifecycle.withdrawn),
            },
            activeSoldOrUnavailable: count(watchedListings.activeSoldOrUnavailable),
            bySourceType: Object.fromEntries(
                ADMIN_SOURCE_TYPE_KEYS.map((key) => [
                    key,
                    count(watchedListings.bySourceType[key]),
                ]),
            ) as Record<AdminSourceTypeKey, number>,
            withMultipleWatchers: count(watchedListings.withMultipleWatchers),
            maxWatchers: count(watchedListings.maxWatchers),
        },
        ...(alerts && {
            alerts: {
                asOf: timestamp(alerts.asOf),
                priceChanged: windowCounts(alerts.priceChanged),
                availabilityChanged: windowCounts(alerts.availabilityChanged),
            },
        }),
    };
}

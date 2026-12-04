import type {
    AdminIntegrationUsersData,
    AdminUserActivityData,
    AdminUserOverviewData,
} from "@/client";
import { type AdminDailyUserStatistics, mapUserHistory } from "./AdminDailyStatistics.ts";
import type { AdminHistory } from "./AdminHistory.ts";
import type { AdminUserRoleKey } from "./AdminOverview.ts";
import {
    ADMIN_DAY_WINDOW_KEYS,
    ADMIN_TIER_KEYS,
    type AdminDayWindowCounts,
    type AdminTierKey,
    type AdminWindowCounts,
    checkSchemaVersion,
    count,
    dayWindowCounts,
    difference,
    InvalidAdminStatisticsError,
    positiveCount,
    tierCounts,
    windowCounts,
} from "./AdminStatistics.ts";

/** A connected third-party app, such as ChatGPT or Claude, and its users. */
export type AdminIntegrationUsers = {
    /** The host of the app's `client_id`; verified, so it is what identifies the app. */
    readonly host: string;
    /** The name the app gives itself; self-asserted, so never shown without the host. */
    readonly name: string;
    readonly users: number;
    readonly usedLast7Days: number;
    /** Users who connected it within an hour of creating their account. */
    readonly signedUpThrough: number;
};

/** Live, exact counts of the current users (`getAdminUserOverview`). */
export type AdminUserOverview = {
    readonly accounts: {
        readonly total: number;
        readonly byTier: Readonly<Record<AdminTierKey, number>>;
        readonly byRole: Readonly<Record<AdminUserRoleKey, number>>;
        readonly suspended: number;
        /** Users on a paid tier. */
        readonly paying: number;
        /** Free users with a Stripe customer: churned subscriptions and abandoned checkouts. */
        readonly stripeCustomersOnFree: number;
        readonly signups: AdminWindowCounts;
    };
    /**
     * Users by the last UTC day a request was authenticated as them (web app session or any Aura
     * access token). A snapshot as of the read, not a history; recording started with the backend
     * release of backend#3224, so the longer windows undercount until it has run for 30 days.
     */
    readonly activity: {
        readonly active: AdminDayWindowCounts;
        /** Adds up to `active` in every window. */
        readonly activeByTier: Readonly<Record<AdminTierKey, AdminDayWindowCounts>>;
    };
    readonly marketingConsent: {
        readonly withConsent: number;
        readonly withoutConsent: number;
        readonly withConsentByTier: Readonly<Record<AdminTierKey, number>>;
        /** Users whose consent is granted and last changed in each window. */
        readonly granted: AdminWindowCounts;
        /** Users whose consent is withdrawn and last changed in each window. */
        readonly withdrawn: AdminWindowCounts;
    };
    /** Users by the features they use now; the four parts add up to the users. */
    readonly engagement: {
        readonly withActiveWatchlist: number;
        readonly withActiveSearchFilter: number;
        readonly withBoth: number;
        readonly watchlistOnly: number;
        readonly searchFilterOnly: number;
        readonly withNeither: number;
        readonly withPersonalAccessToken: number;
    };
    readonly integrations: {
        readonly withIntegration: number;
        readonly withIntegrationUsedLast7Days: number;
        readonly withMultipleIntegrations: number;
        readonly withoutIntegration: number;
        /** The 25 apps with the most users, most first; a user counts once per app. */
        readonly byIntegration: readonly AdminIntegrationUsers[];
        /** Apps with users beyond those listed. */
        readonly unlistedIntegrations: number;
    };
    readonly preferences: {
        /** Most users first, as the API orders them. */
        /** ISO 639-1 codes, as the API sends them. */
        readonly byLanguage: readonly { readonly language: string; readonly users: number }[];
        readonly withoutLanguage: number;
        /** ISO 4217 codes, as the API sends them. */
        readonly byCurrency: readonly { readonly currency: string; readonly users: number }[];
        readonly withoutCurrency: number;
        readonly byMeasurementUnit: { readonly metric: number; readonly imperial: number };
        readonly withoutMeasurementUnit: number;
        readonly browsingDestination: {
            /** Users browsing from one of their saved addresses. */
            readonly address: number;
            /** ISO 3166-1 alpha-2 codes, as the API sends them; most users first. */
            readonly byCountry: readonly { readonly country: string; readonly users: number }[];
            readonly none: number;
        };
        readonly showingSensitiveContent: number;
    };
    readonly deletions: {
        readonly deleted: AdminWindowCounts;
        readonly providerDeletionPending: number;
    };
    /** Figures recorded once per closed UTC day (`history`); a missing day was not recorded. */
    readonly history: AdminHistory<AdminDailyUserStatistics>;
};

function integration(data: AdminIntegrationUsersData): AdminIntegrationUsers {
    // The host identifies the app; an entry without one could not be told apart from another.
    if (data.host.trim().length === 0) {
        throw new InvalidAdminStatisticsError("Integrations need a host");
    }
    return {
        host: data.host,
        name: data.name,
        users: positiveCount(data.users),
        usedLast7Days: count(data.usedLast7Days),
        signedUpThrough: count(data.signedUpThrough),
    };
}

function activity(
    data: AdminUserActivityData | undefined,
    totalUsers: number,
): AdminUserOverview["activity"] {
    // Required since backend#3224; a response without it is not one this client understands.
    if (!data?.active || !data.activeByTier) {
        throw new InvalidAdminStatisticsError("The user overview needs its activity part");
    }
    const active = dayWindowCounts(data.active);
    const activeByTier = Object.fromEntries(
        ADMIN_TIER_KEYS.map((key) => {
            const tier: AdminDayWindowCounts | undefined = data.activeByTier[key];
            if (!tier) {
                throw new InvalidAdminStatisticsError("Active users need every tier");
            }
            return [key, dayWindowCounts(tier)];
        }),
    ) as Record<AdminTierKey, AdminDayWindowCounts>;
    for (const window of ADMIN_DAY_WINDOW_KEYS) {
        const tiers = ADMIN_TIER_KEYS.reduce((sum, key) => sum + activeByTier[key][window], 0);
        if (tiers !== active[window]) {
            throw new InvalidAdminStatisticsError("Active users by tier must add up to all");
        }
    }
    if (active.last30Days > totalUsers) {
        throw new InvalidAdminStatisticsError("Active users must not exceed the users");
    }
    return { active, activeByTier };
}

export function mapToAdminUserOverview(data: AdminUserOverviewData): AdminUserOverview {
    checkSchemaVersion(data.schemaVersion, "user overview");
    const { accounts, marketingConsent, engagement, integrations, preferences, deletions } = data;
    const withActiveWatchlist = count(engagement.withActiveWatchlist);
    const withActiveSearchFilter = count(engagement.withActiveSearchFilter);
    const withBoth = count(engagement.withBoth);
    const total = count(accounts.total);
    return {
        history: mapUserHistory(data.history),
        activity: activity(data.activity, total),
        accounts: {
            total,
            byTier: tierCounts(accounts.byTier),
            byRole: { user: count(accounts.byRole.user), admin: count(accounts.byRole.admin) },
            suspended: count(accounts.suspended),
            paying: count(accounts.paying),
            stripeCustomersOnFree: count(accounts.stripeCustomersOnFree),
            signups: windowCounts(accounts.signups),
        },
        marketingConsent: {
            withConsent: count(marketingConsent.withConsent),
            withoutConsent: count(marketingConsent.withoutConsent),
            withConsentByTier: tierCounts(marketingConsent.withConsentByTier),
            granted: windowCounts(marketingConsent.granted),
            withdrawn: windowCounts(marketingConsent.withdrawn),
        },
        engagement: {
            withActiveWatchlist,
            withActiveSearchFilter,
            withBoth,
            // Derived parts: a user with both counts in neither "only" part.
            watchlistOnly: difference(withActiveWatchlist, withBoth),
            searchFilterOnly: difference(withActiveSearchFilter, withBoth),
            withNeither: count(engagement.withNeither),
            withPersonalAccessToken: count(engagement.withPersonalAccessToken),
        },
        integrations: {
            withIntegration: count(integrations.withIntegration),
            withIntegrationUsedLast7Days: count(integrations.withIntegrationUsedLast7Days),
            withMultipleIntegrations: count(integrations.withMultipleIntegrations),
            withoutIntegration: count(integrations.withoutIntegration),
            byIntegration: integrations.byIntegration.map(integration),
            unlistedIntegrations: count(integrations.unlistedIntegrations),
        },
        preferences: {
            byLanguage: preferences.byLanguage.map((entry) => ({
                language: entry.language,
                users: positiveCount(entry.users),
            })),
            withoutLanguage: count(preferences.withoutLanguage),
            byCurrency: preferences.byCurrency.map((entry) => ({
                currency: entry.currency,
                users: positiveCount(entry.users),
            })),
            withoutCurrency: count(preferences.withoutCurrency),
            byMeasurementUnit: {
                metric: count(preferences.byMeasurementUnit.metric),
                imperial: count(preferences.byMeasurementUnit.imperial),
            },
            withoutMeasurementUnit: count(preferences.withoutMeasurementUnit),
            browsingDestination: {
                address: count(preferences.browsingDestination.address),
                byCountry: preferences.browsingDestination.byCountry.map((entry) => ({
                    country: entry.country,
                    users: positiveCount(entry.users),
                })),
                none: count(preferences.browsingDestination.none),
            },
            showingSensitiveContent: count(preferences.showingSensitiveContent),
        },
        deletions: {
            deleted: windowCounts(deletions.deleted),
            providerDeletionPending: count(deletions.providerDeletionPending),
        },
    };
}

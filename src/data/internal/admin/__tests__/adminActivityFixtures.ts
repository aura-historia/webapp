import type {
    AdminSearchFilterOverviewData,
    AdminUserOverviewData,
    AdminWatchlistOverviewData,
} from "@/client";
import {
    searchFilterHistoryFixture,
    userHistoryFixture,
    watchlistHistoryFixture,
} from "./adminHistoryFixtures.ts";

const windows = (last24Hours: number, last7Days: number, last30Days: number) => ({
    last24Hours,
    last7Days,
    last30Days,
});

export const userOverviewFixture: AdminUserOverviewData = {
    schemaVersion: 1,
    history: userHistoryFixture,
    accounts: {
        total: 12480,
        byTier: { free: 11902, pro: 486, ultimate: 92 },
        byRole: { user: 12474, admin: 6 },
        suspended: 23,
        paying: 578,
        stripeCustomersOnFree: 311,
        signups: windows(41, 268, 1094),
    },
    activity: {
        active: { today: 412, last7Days: 1986, last30Days: 4870 },
        activeByTier: {
            free: { today: 351, last7Days: 1727, last30Days: 4387 },
            pro: { today: 41, last7Days: 198, last30Days: 402 },
            ultimate: { today: 20, last7Days: 61, last30Days: 81 },
        },
    },
    marketingConsent: {
        withConsent: 4212,
        withoutConsent: 8268,
        withConsentByTier: { free: 3890, pro: 254, ultimate: 68 },
        granted: windows(12, 87, 341),
        withdrawn: windows(3, 19, 72),
    },
    engagement: {
        withActiveWatchlist: 3402,
        withActiveSearchFilter: 2051,
        withBoth: 1184,
        withNeither: 8211,
        withPersonalAccessToken: 146,
    },
    integrations: {
        withIntegration: 1318,
        withIntegrationUsedLast7Days: 702,
        withMultipleIntegrations: 214,
        withoutIntegration: 11162,
        byIntegration: [
            {
                host: "claude.ai",
                name: "Claude",
                users: 742,
                usedLast7Days: 411,
                signedUpThrough: 268,
            },
            {
                host: "chatgpt.com",
                name: "ChatGPT",
                users: 655,
                usedLast7Days: 302,
                signedUpThrough: 231,
            },
            {
                host: "assist.gallery-tools.io",
                name: "Aura Historia Assistant",
                users: 4,
                usedLast7Days: 1,
                signedUpThrough: 0,
            },
        ],
        unlistedIntegrations: 0,
    },
    preferences: {
        byLanguage: [
            { language: "en", users: 5210 },
            { language: "de", users: 3980 },
        ],
        withoutLanguage: 3290,
        byCurrency: [
            { currency: "EUR", users: 8940 },
            { currency: "USD", users: 1620 },
        ],
        withoutCurrency: 1920,
        byMeasurementUnit: { metric: 10880, imperial: 1042 },
        withoutMeasurementUnit: 558,
        browsingDestination: {
            address: 1206,
            byCountry: [
                { country: "DE", users: 3402 },
                { country: "FR", users: 1011 },
            ],
            none: 6861,
        },
        showingSensitiveContent: 318,
    },
    deletions: { deleted: windows(2, 9, 37), providerDeletionPending: 3 },
};

export const searchFilterOverviewFixture: AdminSearchFilterOverviewData = {
    schemaVersion: 1,
    history: searchFilterHistoryFixture,
    filters: {
        total: 5604,
        byState: { active: 4812, inactiveByUser: 474, inactiveByRestrictedPlan: 318 },
        activeWithNotifications: 3977,
        activeByMatchingEvidencePolicy: {
            textOnly: 3610,
            textAndOneImage: 902,
            enhancedTextAndFourImages: 300,
        },
        activeByLanguage: [
            { language: "en", filters: 2120 },
            { language: "de", filters: 1602 },
        ],
        created: windows(58, 391, 1522),
        intentTranslation: { pending: 14, failed: 3 },
    },
    perUser: {
        activeFiltersPerUser: { mean: 2.35, median: 2, p90: 5, max: 25 },
        usersAtQuota: { free: 412, pro: 37, ultimate: 4 },
    },
    composition: {
        text: 4104,
        enhancedDescription: 300,
        price: 2210,
        availability: 1488,
        geography: 902,
        shipping: 611,
        listingSources: 488,
        excludedListingSources: 142,
        auctions: 96,
        listingDates: 233,
        lotDates: 77,
    },
    matching: {
        latestRun: {
            windowEnd: "2026-11-29T02:00:00Z",
            status: "COMPLETED",
            filters: 4790,
            failedFilters: 6,
        },
        lastCompletedRunWindowEnd: "2026-11-29T02:00:00Z",
        interruptedRunsLast30Days: 1,
    },
    matchStatistics: {
        asOf: "2026-11-29T08:14:00Z",
        total: 186420,
        created: windows(2104, 14880, 61240),
        perActiveFilterLast7Days: { mean: 3.1, median: 1, p90: 8, max: 212 },
        activeFiltersWithoutMatchesLast30Days: 1206,
        feedbackLast30Days: {
            all: { positive: 4920, negative: 1388, none: 54932 },
            byMatchingEvidencePolicy: {
                textOnly: { positive: 3010, negative: 1012, none: 41000 },
                textAndOneImage: { positive: 1210, negative: 290, none: 9800 },
                enhancedTextAndFourImages: { positive: 700, negative: 86, none: 4132 },
            },
        },
    },
};

export const watchlistOverviewFixture: AdminWatchlistOverviewData = {
    schemaVersion: 1,
    history: watchlistHistoryFixture,
    entries: {
        total: 21904,
        byState: { active: 19210, inactiveByUser: 1902, inactiveByRestrictedPlan: 792 },
        activeWithNotifications: 15377,
        created: windows(180, 1284, 5032),
    },
    perUser: {
        activeEntriesPerUser: { mean: 5.6, median: 3, p90: 12, max: 250 },
        usersAtQuota: { free: 288, pro: 21, ultimate: 0 },
    },
    watchedListings: {
        total: 16844,
        byLifecycle: { active: 15120, withdrawn: 1724 },
        activeSoldOrUnavailable: 2388,
        bySourceType: {
            dealer: 7402,
            auctionHouse: 5110,
            marketplace: 3288,
            auctionPlatform: 1044,
        },
        withMultipleWatchers: 1402,
        maxWatchers: 38,
    },
    alerts: {
        asOf: "2026-11-29T08:14:00Z",
        priceChanged: windows(212, 1488, 6120),
        availabilityChanged: windows(96, 702, 2904),
    },
};

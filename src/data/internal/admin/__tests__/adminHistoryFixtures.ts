import type {
    AdminListingSourceHistoryData,
    AdminProductListingHistoryData,
    AdminSearchFilterHistoryData,
    AdminTrendsHistoryData,
    AdminUserHistoryData,
    AdminWatchlistHistoryData,
} from "@/client";

/**
 * Daily histories for the admin overview fixtures: 28 Nov to 3 Dec 2026 with 30 Nov not
 * recorded and 2 Dec recorded late (03:41 UTC the next day).
 */

const RECORDED = [
    { day: "2026-11-28", asOf: "2026-11-29T00:00:02Z" },
    { day: "2026-11-29", asOf: "2026-11-30T00:00:03Z" },
    { day: "2026-12-01", asOf: "2026-12-02T00:00:02Z" },
    { day: "2026-12-02", asOf: "2026-12-03T03:41:00Z" },
    { day: "2026-12-03", asOf: "2026-12-04T00:00:02Z" },
] as const;

const RANGE = { from: "2026-11-28", to: "2026-12-03" } as const;

const windows = (today: number, last7Days: number, last30Days: number) => ({
    today,
    last7Days,
    last30Days,
});

export const userHistoryFixture: AdminUserHistoryData = {
    ...RANGE,
    days: RECORDED.map((entry, index) => ({
        ...entry,
        total: 12400 + index * 10,
        byTier: { free: 11822 + index * 9, pro: 486 + index, ultimate: 92 },
        suspended: 23,
        signups: 30 + index,
        deletions: index % 2,
        active: windows(400 + index, 2000 + index, 4800 + index),
        activeByTier: {
            free: windows(340 + index, 1740 + index, 4317 + index),
            pro: windows(40, 199, 402),
            ultimate: windows(20, 61, 81),
        },
        withMarketingConsent: 4200 + index,
        marketingConsentGranted: 11,
        marketingConsentWithdrawn: 2,
        withActiveSearchFilter: 2040 + index,
        withActiveWatchlist: 3390 + index,
        withIntegration: 1300 + index,
        withIntegrationUsedLast7Days: 690 + index,
    })),
};

export const searchFilterHistoryFixture: AdminSearchFilterHistoryData = {
    ...RANGE,
    days: RECORDED.map((entry, index) => ({
        ...entry,
        total: 5500 + index,
        byState: { active: 4700 + index, inactiveByUser: 600, inactiveByRestrictedPlan: 200 },
        activeWithNotifications: 3950 + index,
        activeByMatchingEvidencePolicy: {
            textOnly: 2970 + index,
            textAndOneImage: 1400,
            enhancedTextAndFourImages: 430,
        },
        created: 9 + index,
        matchesCreated: 1800 + index * 10,
        matchFeedbackLast30Days: { positive: 800, negative: 200, none: 1200 + index },
        // No run on 29 Nov; 1 Dec's run was interrupted.
        ...(index !== 1 && {
            matchingRun: {
                windowEnd: `${entry.day}T06:00:00Z`,
                status: index === 2 ? ("INTERRUPTED" as const) : ("COMPLETED" as const),
                filters: 4790,
                failedFilters: index === 2 ? 12 : 0,
            },
        }),
    })),
};

export const watchlistHistoryFixture: AdminWatchlistHistoryData = {
    ...RANGE,
    days: RECORDED.map((entry, index) => ({
        ...entry,
        total: 21800 + index * 6,
        byState: {
            active: 19106 + index * 6,
            inactiveByUser: 1902,
            inactiveByRestrictedPlan: 792,
        },
        activeWithNotifications: 15370 + index,
        created: 70 + index,
        watchedListings: 15820 + index,
        watchedListingsActiveSoldOrUnavailable: 2300 + index,
        priceChangedAlerts: 310 + index,
        availabilityChangedAlerts: 180 + index,
    })),
};

export const listingSourceHistoryFixture: AdminListingSourceHistoryData = {
    ...RANGE,
    days: RECORDED.map((entry, index) => ({
        ...entry,
        total: 1923 + index,
        byType: { dealer: 1370 + index, auctionHouse: 324, marketplace: 136, auctionPlatform: 93 },
        withNewListings: 400 + index * 3,
    })),
};

export const productListingHistoryFixture: AdminProductListingHistoryData = {
    ...RANGE,
    days: RECORDED.map((entry, index) => ({
        ...entry,
        total: 2180000 + index * 1000,
        byLifecycle: { active: 2047500 + index * 1000, withdrawn: 132500 },
        created: 2000 + index * 20,
        coverage: {
            measurement: "SAMPLE" as const,
            images: 0.96,
            availability: 0.978,
            embedding: 0.94 + index * 0.001,
        },
    })),
};

export const trendsFixture: AdminTrendsHistoryData = {
    ...RANGE,
    days: RECORDED.map((entry, index) => ({
        ...entry,
        users: 12440 + index * 10,
        signups: 30 + index,
        activeUsers: 400 + index,
        activeSearchFilters: 4800 + index,
        activeWatchlistEntries: 19186 + index * 6,
        activeProductListings: 2047500 + index * 1000,
        productListingsCreated: 2000 + index * 20,
    })),
};

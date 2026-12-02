import { describe, expect, it } from "vitest";
import type {
    AdminSearchFilterOverviewData,
    AdminUserOverviewData,
    AdminWatchlistOverviewData,
} from "@/client";
import { mapToAdminSearchFilterOverview } from "../AdminSearchFilterOverview.ts";
import { InvalidAdminStatisticsError } from "../AdminStatistics.ts";
import { mapToAdminUserOverview } from "../AdminUserOverview.ts";
import { mapToAdminWatchlistOverview } from "../AdminWatchlistOverview.ts";
import {
    searchFilterOverviewFixture,
    userOverviewFixture,
    watchlistOverviewFixture,
} from "./adminActivityFixtures.ts";

describe("mapToAdminUserOverview", () => {
    it("maps accounts, consent and windows", () => {
        const overview = mapToAdminUserOverview(userOverviewFixture);

        expect(overview.accounts.byTier).toEqual({ free: 11902, pro: 486, ultimate: 92 });
        expect(overview.accounts.signups).toEqual({
            last24Hours: 41,
            last7Days: 268,
            last30Days: 1094,
        });
        expect(overview.marketingConsent.withConsentByTier.pro).toBe(254);
        expect(overview.deletions.providerDeletionPending).toBe(3);
    });

    it("derives the 'only' parts of engagement so the four parts add up to the users", () => {
        const { engagement, accounts } = mapToAdminUserOverview(userOverviewFixture);

        expect(engagement.watchlistOnly).toBe(2218);
        expect(engagement.searchFilterOnly).toBe(867);
        expect(
            engagement.withBoth +
                engagement.watchlistOnly +
                engagement.searchFilterOnly +
                engagement.withNeither,
        ).toBe(accounts.total);
    });

    it("maps active users by UTC day, overall and per tier", () => {
        const { activity } = mapToAdminUserOverview(userOverviewFixture);

        expect(activity.active).toEqual({ today: 412, last7Days: 1986, last30Days: 4870 });
        expect(activity.activeByTier.pro).toEqual({ today: 41, last7Days: 198, last30Days: 402 });
        expect(activity.activeByTier.ultimate.last30Days).toBe(81);
    });

    it("accepts a fresh recording where nobody has been active yet", () => {
        const none = { today: 0, last7Days: 0, last30Days: 0 };
        const { activity } = mapToAdminUserOverview({
            ...userOverviewFixture,
            activity: { active: none, activeByTier: { free: none, pro: none, ultimate: none } },
        });

        expect(activity.active).toEqual(none);
    });

    it("keeps each app's verified host beside its self-chosen name, in the API's order", () => {
        const { integrations } = mapToAdminUserOverview(userOverviewFixture);

        expect(integrations.byIntegration.map((entry) => entry.host)).toEqual([
            "claude.ai",
            "chatgpt.com",
            "assist.gallery-tools.io",
        ]);
        expect(integrations.byIntegration[2]).toMatchObject({
            host: "assist.gallery-tools.io",
            name: "Aura Historia Assistant",
        });
    });

    it.each([
        ["an unsupported schema version", { ...userOverviewFixture, schemaVersion: 2 }],
        [
            "more users with both features than with one",
            {
                ...userOverviewFixture,
                engagement: { ...userOverviewFixture.engagement, withBoth: 5000 },
            },
        ],
        [
            "a shorter window counting more than a longer one",
            {
                ...userOverviewFixture,
                accounts: {
                    ...userOverviewFixture.accounts,
                    signups: { last24Hours: 9, last7Days: 3, last30Days: 30 },
                },
            },
        ],
        ["a missing activity part", { ...userOverviewFixture, activity: undefined }],
        [
            "activity without its tiers",
            {
                ...userOverviewFixture,
                activity: { active: userOverviewFixture.activity.active },
            },
        ],
        [
            "activity missing a tier",
            {
                ...userOverviewFixture,
                activity: {
                    ...userOverviewFixture.activity,
                    activeByTier: {
                        free: userOverviewFixture.activity.activeByTier.free,
                        pro: userOverviewFixture.activity.activeByTier.pro,
                    },
                },
            },
        ],
        [
            "a negative active count",
            {
                ...userOverviewFixture,
                activity: {
                    active: { today: -1, last7Days: 1986, last30Days: 4870 },
                    activeByTier: {
                        ...userOverviewFixture.activity.activeByTier,
                        free: { today: -42, last7Days: 1727, last30Days: 4387 },
                    },
                },
            },
        ],
        [
            "a fractional active count",
            {
                ...userOverviewFixture,
                activity: {
                    ...userOverviewFixture.activity,
                    active: { today: 412.5, last7Days: 1986, last30Days: 4870 },
                },
            },
        ],
        [
            "more users active today than in the last 7 days",
            {
                ...userOverviewFixture,
                activity: {
                    active: { today: 2000, last7Days: 1986, last30Days: 4870 },
                    activeByTier: {
                        ...userOverviewFixture.activity.activeByTier,
                        free: { today: 1939, last7Days: 1727, last30Days: 4387 },
                    },
                },
            },
        ],
        [
            "a tier active in 7 days but fewer in 30",
            {
                ...userOverviewFixture,
                activity: {
                    ...userOverviewFixture.activity,
                    activeByTier: {
                        ...userOverviewFixture.activity.activeByTier,
                        ultimate: { today: 20, last7Days: 61, last30Days: 60 },
                    },
                },
            },
        ],
        [
            "tiers that do not add up to all active users",
            {
                ...userOverviewFixture,
                activity: {
                    ...userOverviewFixture.activity,
                    activeByTier: {
                        ...userOverviewFixture.activity.activeByTier,
                        pro: { today: 41, last7Days: 199, last30Days: 402 },
                    },
                },
            },
        ],
        [
            "more users active in 30 days than there are users",
            {
                ...userOverviewFixture,
                accounts: { ...userOverviewFixture.accounts, total: 4869 },
            },
        ],
        [
            "a listed language without users",
            {
                ...userOverviewFixture,
                preferences: {
                    ...userOverviewFixture.preferences,
                    byLanguage: [{ language: "en", users: 0 }],
                },
            },
        ],
        [
            "an app without a host",
            {
                ...userOverviewFixture,
                integrations: {
                    ...userOverviewFixture.integrations,
                    byIntegration: [
                        {
                            host: " ",
                            name: "Claude",
                            users: 1,
                            usedLast7Days: 0,
                            signedUpThrough: 0,
                        },
                    ],
                },
            },
        ],
    ])("rejects %s", (_case, data) => {
        expect(() => mapToAdminUserOverview(data as unknown as AdminUserOverviewData)).toThrow(
            InvalidAdminStatisticsError,
        );
    });
});

describe("mapToAdminSearchFilterOverview", () => {
    it("maps the live counts, criteria and runs", () => {
        const overview = mapToAdminSearchFilterOverview(searchFilterOverviewFixture);

        expect(overview.filters.byState).toEqual({
            active: 4812,
            inactiveByUser: 474,
            inactiveByRestrictedPlan: 318,
        });
        expect(overview.composition.geography).toBe(902);
        expect(overview.perUser.activeFiltersPerUser).toEqual({
            mean: 2.35,
            median: 2,
            p90: 5,
            max: 25,
        });
        expect(overview.matching.latestRun?.status).toBe("COMPLETED");
        expect(overview.matching.latestRun?.windowEnd.toISOString()).toBe(
            "2026-11-29T02:00:00.000Z",
        );
    });

    it("maps the stored match statistics with their time", () => {
        const { matchStatistics } = mapToAdminSearchFilterOverview(searchFilterOverviewFixture);

        expect(matchStatistics?.asOf.toISOString()).toBe("2026-11-29T08:14:00.000Z");
        expect(matchStatistics?.feedbackLast30Days.all).toEqual({
            positive: 4920,
            negative: 1388,
            none: 54932,
        });
        expect(matchStatistics?.feedbackLast30Days.byMatchingEvidencePolicy.textOnly.negative).toBe(
            1012,
        );
    });

    it("leaves out what does not exist yet: runs and the stored calculation", () => {
        const { matchStatistics: _absent, ...withoutCalculation } = searchFilterOverviewFixture;
        const overview = mapToAdminSearchFilterOverview({
            ...withoutCalculation,
            matching: { interruptedRunsLast30Days: 0 },
        });

        expect(overview).not.toHaveProperty("matchStatistics");
        expect(overview.matching).toEqual({ interruptedRunsLast30Days: 0 });
    });

    it.each([
        [
            "an unknown run status",
            {
                ...searchFilterOverviewFixture,
                matching: {
                    ...searchFilterOverviewFixture.matching,
                    latestRun: {
                        ...searchFilterOverviewFixture.matching.latestRun,
                        status: "PAUSED",
                    },
                },
            },
        ],
        [
            "an unreadable calculation time",
            {
                ...searchFilterOverviewFixture,
                matchStatistics: { ...searchFilterOverviewFixture.matchStatistics, asOf: "later" },
            },
        ],
        [
            "a fractional count",
            {
                ...searchFilterOverviewFixture,
                composition: { ...searchFilterOverviewFixture.composition, price: 1.5 },
            },
        ],
    ])("rejects %s", (_case, data) => {
        expect(() =>
            mapToAdminSearchFilterOverview(data as unknown as AdminSearchFilterOverviewData),
        ).toThrow(InvalidAdminStatisticsError);
    });
});

describe("mapToAdminWatchlistOverview", () => {
    it("maps entries, watched listings and the stored alerts", () => {
        const overview = mapToAdminWatchlistOverview(watchlistOverviewFixture);

        expect(overview.entries.byState.inactiveByRestrictedPlan).toBe(792);
        expect(overview.watchedListings.bySourceType).toEqual({
            dealer: 7402,
            auctionHouse: 5110,
            marketplace: 3288,
            auctionPlatform: 1044,
        });
        expect(overview.perUser.usersAtQuota.ultimate).toBe(0);
        expect(overview.alerts?.priceChanged.last30Days).toBe(6120);
    });

    it("leaves the alerts out until the backend has stored a calculation", () => {
        const { alerts: _absent, ...withoutCalculation } = watchlistOverviewFixture;

        expect(mapToAdminWatchlistOverview(withoutCalculation)).not.toHaveProperty("alerts");
    });

    it("rejects a negative count", () => {
        expect(() =>
            mapToAdminWatchlistOverview({
                ...watchlistOverviewFixture,
                watchedListings: { ...watchlistOverviewFixture.watchedListings, maxWatchers: -1 },
            } as AdminWatchlistOverviewData),
        ).toThrow(InvalidAdminStatisticsError);
    });
});

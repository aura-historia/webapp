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

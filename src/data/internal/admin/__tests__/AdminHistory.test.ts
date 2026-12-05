import { describe, expect, it } from "vitest";
import { mapToAdminListingSourceOverview } from "../AdminListingSourceOverview.ts";
import { InvalidAdminOverviewError, mapToAdminOverview } from "../AdminOverview.ts";
import { mapToAdminProductListingOverview } from "../AdminProductListingOverview.ts";
import { mapToAdminSearchFilterOverview } from "../AdminSearchFilterOverview.ts";
import { InvalidAdminStatisticsError } from "../AdminStatistics.ts";
import { mapToAdminUserOverview } from "../AdminUserOverview.ts";
import { mapToAdminWatchlistOverview } from "../AdminWatchlistOverview.ts";
import { dayAfter, dayStart, daysBetween } from "../AdminHistory.ts";
import {
    searchFilterOverviewFixture,
    userOverviewFixture,
    watchlistOverviewFixture,
} from "./adminActivityFixtures.ts";
import { adminOverviewFixture } from "./adminOverviewFixture.ts";
import {
    listingSourceOverviewFixture,
    productListingOverviewFixture,
} from "./adminStatisticsFixtures.ts";

const userHistory = userOverviewFixture.history;

function withUserHistory(history: Partial<typeof userHistory>) {
    return { ...userOverviewFixture, history: { ...userHistory, ...history } };
}

describe("admin history days", () => {
    it("reads only real calendar days and counts the days of a range", () => {
        expect(dayStart("2026-12-03")).toBe(Date.UTC(2026, 11, 3));
        expect(dayStart("2026-02-31")).toBeNaN();
        expect(dayStart("3 Dec 2026")).toBeNaN();
        expect(dayAfter("2026-12-31")).toBe("2027-01-01");
        expect(dayAfter("2026-03-01", -1)).toBe("2026-02-28");
        expect(daysBetween("2026-11-04", "2026-12-03")).toBe(30);
    });
});

describe("mapping the daily history", () => {
    it("keeps the range and the recorded days, leaving a missing day out", () => {
        const { history } = mapToAdminUserOverview(userOverviewFixture);

        expect(history.from).toBe("2026-11-28");
        expect(history.to).toBe("2026-12-03");
        // 30 Nov was not recorded: it stays missing, never a day of zeros.
        expect(history.days.map((day) => day.day)).toEqual([
            "2026-11-28",
            "2026-11-29",
            "2026-12-01",
            "2026-12-02",
            "2026-12-03",
        ]);
        expect(history.days[3].asOf).toEqual(new Date("2026-12-03T03:41:00Z"));
        expect(history.days[4]).toMatchObject({
            total: 12440,
            byTier: { free: 11858, pro: 490, ultimate: 92 },
            signups: 34,
            active: { today: 404, last7Days: 2004, last30Days: 4804 },
        });
    });

    it("maps the history of every section overview", () => {
        const searches = mapToAdminSearchFilterOverview(searchFilterOverviewFixture).history;
        expect(searches.days[1].matchingRun).toBeUndefined();
        expect(searches.days[2].matchingRun).toEqual({
            status: "INTERRUPTED",
            filters: 4790,
            failedFilters: 12,
        });
        expect(mapToAdminWatchlistOverview(watchlistOverviewFixture).history.days).toHaveLength(5);
        expect(
            mapToAdminListingSourceOverview(listingSourceOverviewFixture).history.days[0].byType,
        ).toEqual({ dealer: 1370, auctionHouse: 324, marketplace: 136, auctionPlatform: 93 });
        expect(
            mapToAdminProductListingOverview(productListingOverviewFixture).history.days[0]
                .coverage,
        ).toEqual({ measurement: "SAMPLE", images: 0.96, availability: 0.978, embedding: 0.94 });
    });

    it("accepts an empty history: nothing is recorded right after the release", () => {
        expect(mapToAdminUserOverview(withUserHistory({ days: [] })).history.days).toEqual([]);
    });

    it.each([
        ["a range that ends before it starts", { from: "2026-12-04" }],
        ["a day that is no calendar day", { to: "2026-12-32" }],
        ["days out of order", { days: [userHistory.days[1], userHistory.days[0]] }],
        ["the same day twice", { days: [userHistory.days[0], userHistory.days[0]] }],
        ["a day outside the range", { from: "2026-11-29" }],
        ["an unreadable asOf", { days: [{ ...userHistory.days[0], asOf: "yesterday" }] }],
        ["tiers that do not add up", { days: [{ ...userHistory.days[0], total: 1 }] }],
        [
            "active tiers that do not add up",
            {
                days: [
                    {
                        ...userHistory.days[0],
                        active: { today: 1, last7Days: 2000, last30Days: 4800 },
                    },
                ],
            },
        ],
        ["a negative count", { days: [{ ...userHistory.days[0], signups: -1 }] }],
    ])("rejects %s", (_name, history) => {
        expect(() => mapToAdminUserOverview(withUserHistory(history))).toThrow(
            InvalidAdminStatisticsError,
        );
    });

    it("rejects a response without its history, as from a backend before the change", () => {
        const { history: _history, ...withoutHistory } = userOverviewFixture;
        expect(() => mapToAdminUserOverview(withoutHistory as never)).toThrow(
            InvalidAdminStatisticsError,
        );
    });

    it("rejects a run status or a measurement it does not know, and shares outside 0–1", () => {
        const [day] = searchFilterOverviewFixture.history.days;
        expect(() =>
            mapToAdminSearchFilterOverview({
                ...searchFilterOverviewFixture,
                history: {
                    ...searchFilterOverviewFixture.history,
                    days: [
                        {
                            ...day,
                            matchingRun: {
                                windowEnd: "2026-11-28T06:00:00Z",
                                status: "PAUSED" as never,
                                filters: 1,
                                failedFilters: 0,
                            },
                        },
                    ],
                },
            }),
        ).toThrow(InvalidAdminStatisticsError);
        const [listingDay] = productListingOverviewFixture.history.days;
        for (const coverage of [
            { ...listingDay.coverage, measurement: "GUESS" as never },
            { ...listingDay.coverage, images: 1.2 },
        ]) {
            expect(() =>
                mapToAdminProductListingOverview({
                    ...productListingOverviewFixture,
                    history: {
                        ...productListingOverviewFixture.history,
                        days: [{ ...listingDay, coverage }],
                    },
                }),
            ).toThrow(InvalidAdminStatisticsError);
        }
    });

    it("maps the overview's trends and rejects them as overview errors", () => {
        const { trends } = mapToAdminOverview(adminOverviewFixture);
        expect(trends.days.at(-1)).toMatchObject({
            day: "2026-12-03",
            users: 12480,
            productListingsCreated: 2080,
        });
        expect(() =>
            mapToAdminOverview({
                ...adminOverviewFixture,
                trends: {
                    ...adminOverviewFixture.trends,
                    days: [{ ...adminOverviewFixture.trends.days[0], signups: 1.5 }],
                },
            }),
        ).toThrow(InvalidAdminOverviewError);
    });
});

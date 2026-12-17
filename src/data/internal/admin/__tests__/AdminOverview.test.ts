import { describe, expect, it } from "vitest";
import type { AdminOverviewData } from "@/client";
import {
    InvalidAdminOverviewError,
    applicationsAwaitingReview,
    mapToAdminOverview,
    noticesAwaitingReview,
} from "../AdminOverview.ts";
import { adminOverviewFixture } from "./adminOverviewFixture.ts";

describe("mapToAdminOverview", () => {
    it("maps every aggregate group and keeps zero counts", () => {
        const overview = mapToAdminOverview(adminOverviewFixture);

        expect(overview.users).toEqual({
            total: 12,
            byTier: { free: 9, pro: 2, ultimate: 1 },
            byRole: { user: 11, admin: 1 },
            withMarketingConsent: 4,
            signupsLast7Days: 3,
        });
        expect(overview.searchFilters).toEqual({ active: 7 });
        expect(overview.watchlist).toEqual({ activeEntries: 19 });
        expect(overview.partnershipApplications.byState.rejected).toBe(0);
        expect(overview.parties.total).toBe(0);
        expect(overview.partnerships.total).toBe(2);
        expect(overview.productListings.activeAvailability.soldOut).toBe(4);
        expect(overview.productListings.activeWithoutAvailability).toBe(2);
    });

    it("keeps the sources without an ingestion method for the listing sources tile", () => {
        const overview = mapToAdminOverview(adminOverviewFixture);

        // The method breakdown lives on the listing source statistics, not on the overview.
        expect(overview.listingSources).toEqual({ total: 3, withoutIngestionMethod: 1 });
    });

    it("maps content notice counts and ignores states it does not know yet", () => {
        const overview = mapToAdminOverview({
            ...adminOverviewFixture,
            contentNotices: {
                total: 9,
                byState: {
                    submitted: 7,
                    approved: 1,
                    rejected: 1,
                    appealed: 2,
                } as AdminOverviewData["contentNotices"]["byState"],
            },
        });

        expect(overview.contentNotices).toEqual({ total: 9, byState: { submitted: 7 } });
    });

    it("rejects unsupported schema versions", () => {
        expect(() =>
            mapToAdminOverview({
                ...adminOverviewFixture,
                schemaVersion: 2,
            } as unknown as AdminOverviewData),
        ).toThrow(InvalidAdminOverviewError);
    });

    it("rejects counters that are not non-negative integers", () => {
        expect(() =>
            mapToAdminOverview({
                ...adminOverviewFixture,
                parties: { total: -1 },
            }),
        ).toThrow(InvalidAdminOverviewError);
        expect(() =>
            mapToAdminOverview({
                ...adminOverviewFixture,
                users: {
                    ...adminOverviewFixture.users,
                    byTier: { free: 1.5, pro: 0, ultimate: 0 },
                },
            }),
        ).toThrow(InvalidAdminOverviewError);
    });
});

describe("awaiting review", () => {
    function overviewWith(
        applications: Partial<AdminOverviewData["partnershipApplications"]["byState"]>,
        submittedNotices: number,
    ) {
        return mapToAdminOverview({
            ...adminOverviewFixture,
            partnershipApplications: {
                total: 40,
                byState: {
                    submitted: 0,
                    inReview: 0,
                    approved: 20,
                    rejected: 10,
                    withdrawn: 5,
                    ...applications,
                },
            },
            contentNotices: {
                total: 12,
                byState: { submitted: submittedNotices, approved: 3, rejected: 2 },
            },
        });
    }

    it("counts applications that are submitted or in review, and no decided or withdrawn one", () => {
        expect(applicationsAwaitingReview(overviewWith({ submitted: 4, inReview: 3 }, 0))).toBe(7);
        expect(applicationsAwaitingReview(overviewWith({ submitted: 0, inReview: 3 }, 0))).toBe(3);
        expect(applicationsAwaitingReview(overviewWith({}, 0))).toBe(0);
    });

    it("counts the submitted content notices, and none that were approved or rejected", () => {
        expect(noticesAwaitingReview(overviewWith({}, 7))).toBe(7);
        expect(noticesAwaitingReview(overviewWith({}, 0))).toBe(0);
    });
});

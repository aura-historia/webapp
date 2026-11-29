import { describe, expect, it } from "vitest";
import type { AdminListingSourceOverviewData, AdminProductListingOverviewData } from "@/client";
import { mapToAdminListingSourceOverview } from "../AdminListingSourceOverview.ts";
import { mapToAdminProductListingOverview } from "../AdminProductListingOverview.ts";
import { InvalidAdminStatisticsError } from "../AdminStatistics.ts";
import {
    contentFixture,
    listingSourceOverviewFixture,
    productListingOverviewFixture,
} from "./adminStatisticsFixtures.ts";

describe("mapToAdminListingSourceOverview", () => {
    it("maps the live counts in the API's order", () => {
        const { sources } = mapToAdminListingSourceOverview(listingSourceOverviewFixture);

        expect(sources.total).toBe(1927);
        expect(sources.byType).toEqual({
            dealer: 1412,
            auctionHouse: 318,
            marketplace: 197,
            auctionPlatform: 0,
        });
        expect(sources.byCountry.map((entry) => entry.country)).toEqual([
            "DE",
            "FR",
            "GB",
            "IT",
            "AT",
            "NL",
            "US",
            "CH",
            "BE",
        ]);
        expect(sources.withoutCountry).toBe(373);
        expect(sources.byPlatformTechnology[0]).toEqual({
            platformTechnology: "SHOPIFY",
            sources: 312,
        });
        expect(sources.withoutPlatformTechnology).toBe(1347);
        expect(sources.withoutIngestionMethod).toBe(64);
        // Assignments overlap: a source with several methods counts for each.
        expect(sources.methodAssignments).toEqual({
            webCrawl: 1604,
            shopify: 142,
            woocommerce: 97,
            partnerApi: 38,
        });
    });

    it("maps the stored calculation per scope with its time", () => {
        const { listingStatistics } = mapToAdminListingSourceOverview(listingSourceOverviewFixture);

        expect(listingStatistics?.asOf.toISOString()).toBe("2026-11-29T08:14:00.000Z");
        expect(listingStatistics?.groups.all.presence).toEqual({
            withActiveListings: 1688,
            onlyWithdrawnListings: 74,
            withoutListings: 165,
        });
        expect(listingStatistics?.groups.dealer.activity.quietSources).toBe(18);
        // Percentiles interpolate between sources, so they stay fractional.
        expect(listingStatistics?.groups.all.listingsPerSource.total).toEqual({
            mean: 130.5,
            median: 31.5,
            p90: 288,
            max: 9640,
        });
        expect(listingStatistics?.groups.auctionPlatform.presence.withActiveListings).toBe(0);
    });

    it("leaves the calculation out until the backend has stored one", () => {
        const { listingStatistics: _absent, ...withoutCalculation } = listingSourceOverviewFixture;

        expect(mapToAdminListingSourceOverview(withoutCalculation)).not.toHaveProperty(
            "listingStatistics",
        );
    });

    it.each([
        ["an unsupported schema version", { ...listingSourceOverviewFixture, schemaVersion: 2 }],
        [
            "a negative count",
            {
                ...listingSourceOverviewFixture,
                sources: { ...listingSourceOverviewFixture.sources, withoutCountry: -1 },
            },
        ],
        [
            "an unreadable time",
            {
                ...listingSourceOverviewFixture,
                listingStatistics: {
                    ...listingSourceOverviewFixture.listingStatistics,
                    asOf: "yesterday",
                },
            },
        ],
    ])("rejects %s", (_case, data) => {
        expect(() =>
            mapToAdminListingSourceOverview(data as unknown as AdminListingSourceOverviewData),
        ).toThrow(InvalidAdminStatisticsError);
    });
});

describe("mapToAdminProductListingOverview", () => {
    it("maps the measurement and every scope's content figures", () => {
        const overview = mapToAdminProductListingOverview(productListingOverviewFixture);

        expect(overview.measurement).toBe("EXACT");
        expect(overview.groups.all.listings).toBe(2051770);
        expect(overview.groups.marketplace.coverage.description).toBe(0.786);
        expect(overview.groups.all.priceKinds).toEqual({
            monetary: 0.713,
            range: 0.021,
            onRequest: 0.184,
            none: 0.082,
        });
        expect(overview.groups.all.distributions.descriptionLength).toEqual({
            mean: 842.7,
            p10: 96,
            median: 512,
            p90: 2140,
        });
        expect(overview.groups.auctionPlatform.listings).toBe(0);
        expect(overview.groups.all.availability.available).toBe(0.539);
        expect(overview.groups.all.availability.preSale).toBe(0);
    });

    it("maps the live listing counts", () => {
        const { counts } = mapToAdminProductListingOverview(productListingOverviewFixture);

        expect(counts.total).toBe(2184305);
        expect(counts.byLifecycle).toEqual({ active: 2051770, withdrawn: 132535 });
        expect(counts.activeAvailability.soldOut).toBe(231877);
        expect(counts.activeWithoutAvailability).toBe(43085);
    });

    it("keeps a sample's size as the measured listings", () => {
        const overview = mapToAdminProductListingOverview({
            ...productListingOverviewFixture,
            measurement: "SAMPLE",
            all: contentFixture(10012),
        });

        expect(overview.measurement).toBe("SAMPLE");
        expect(overview.groups.all.listings).toBe(10012);
    });

    it.each([
        ["an unknown measurement", { ...productListingOverviewFixture, measurement: "ESTIMATE" }],
        ["a share above one", { ...productListingOverviewFixture, all: contentFixture(5, 1.2) }],
        [
            "a negative mean",
            {
                ...productListingOverviewFixture,
                all: {
                    ...contentFixture(5),
                    imageCount: { mean: -1, p10: 0, median: 0, p90: 0 },
                },
            },
        ],
    ])("rejects %s", (_case, data) => {
        expect(() =>
            mapToAdminProductListingOverview(data as unknown as AdminProductListingOverviewData),
        ).toThrow(InvalidAdminStatisticsError);
    });
});

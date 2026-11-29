import type {
    AdminListingSourceGroupStatisticsData,
    AdminListingSourceOverviewData,
    AdminProductListingContentStatisticsData,
    AdminProductListingOverviewData,
} from "@/client";

const distribution = (mean: number, median: number, p90: number, max: number) => ({
    mean,
    median,
    p90,
    max,
});

export function sourceGroupFixture(
    presence: [number, number, number],
    scale = 1,
): AdminListingSourceGroupStatisticsData {
    return {
        presence: {
            withActiveListings: presence[0],
            onlyWithdrawnListings: presence[1],
            withoutListings: presence[2],
        },
        listingsPerSource: {
            total: distribution(130.5 * scale, 31.5 * scale, 288 * scale, 9640 * scale),
            active: distribution(120 * scale, 29 * scale, 270 * scale, 9400 * scale),
            withdrawn: distribution(10.5 * scale, 1 * scale, 16 * scale, 1288 * scale),
            activeSoldOrUnavailable: distribution(20 * scale, 2 * scale, 31 * scale, 2204 * scale),
            activeOther: distribution(100 * scale, 25 * scale, 241 * scale, 8890 * scale),
        },
        activity: {
            listingsCreatedLast7Days: 4821 * scale,
            sourcesWithNewListingsLast7Days: 103 * scale,
            quietSources: 9 * scale,
        },
    };
}

const emptyGroup = sourceGroupFixture([0, 0, 0], 0);

export const listingSourceOverviewFixture: AdminListingSourceOverviewData = {
    schemaVersion: 1,
    sources: {
        total: 1927,
        byType: { dealer: 1412, auctionHouse: 318, marketplace: 197, auctionPlatform: 0 },
        byCountry: [
            { country: "DE", sources: 642 },
            { country: "FR", sources: 211 },
            { country: "GB", sources: 188 },
            { country: "IT", sources: 143 },
            { country: "AT", sources: 97 },
            { country: "NL", sources: 84 },
            { country: "US", sources: 71 },
            { country: "CH", sources: 66 },
            { country: "BE", sources: 52 },
        ],
        withoutCountry: 373,
        byPlatformTechnology: [
            { platformTechnology: "SHOPIFY", sources: 312 },
            { platformTechnology: "WOOCOMMERCE", sources: 268 },
        ],
        withoutPlatformTechnology: 1347,
    },
    listingStatistics: {
        asOf: "2026-11-29T08:14:00Z",
        all: sourceGroupFixture([1688, 74, 165]),
        byType: {
            dealer: sourceGroupFixture([1248, 52, 112], 2),
            auctionHouse: sourceGroupFixture([281, 14, 23]),
            marketplace: sourceGroupFixture([159, 8, 30]),
            auctionPlatform: emptyGroup,
        },
    },
};

export function contentFixture(
    listings: number,
    descriptionShare = 0.874,
): AdminProductListingContentStatisticsData {
    return {
        listings,
        titleLength: { mean: 68.4, p10: 24, median: 61, p90: 121 },
        descriptionLength: { mean: 842.7, p10: 96, median: 512, p90: 2140 },
        imageCount: { mean: 6.2, p10: 1, median: 5, p90: 13 },
        coverage: {
            title: 1,
            description: descriptionShare,
            images: 0.961,
            availability: 0.789,
            embedding: 0.912,
            price: { monetary: 0.713, range: 0.021, onRequest: 0.184, none: 0.082 },
        },
    };
}

export const productListingOverviewFixture: AdminProductListingOverviewData = {
    schemaVersion: 1,
    measurement: "EXACT",
    all: contentFixture(2051770),
    byType: {
        dealer: contentFixture(812440, 0.912),
        auctionHouse: contentFixture(401220, 0.958),
        marketplace: contentFixture(838110, 0.786),
        auctionPlatform: contentFixture(0, 0),
    },
};

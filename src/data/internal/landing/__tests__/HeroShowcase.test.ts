import { describe, expect, it } from "vitest";
import type { PersonalizedProductListingSummaryData } from "@/client";
import {
    HERO_SHOWCASE_MAX_LISTINGS,
    providerThumbnailUrl,
    selectHeroShowcaseListings,
} from "@/data/internal/landing/HeroShowcase.ts";

type Item = PersonalizedProductListingSummaryData["item"];

let sequence = 0;

function summary(overrides: Partial<Item> = {}): PersonalizedProductListingSummaryData {
    sequence += 1;
    return {
        item: {
            productListingId: `pl_${sequence}`,
            productListingTitleSlugId: `listing-${sequence}`,
            sourceListingId: `src-${sequence}`,
            eventId: `evt_${sequence}`,
            lifecycle: "ACTIVE",
            title: { localized: { text: `Commode ${sequence}`, language: "en" } },
            source: {
                listingSourceId: `ls_${sequence}`,
                name: `Dealer ${sequence}`,
                slugId: `dealer-${sequence}`,
                operator: { name: `Dealer ${sequence}`, partner: false },
            },
            displayPrice: { type: "MONETARY", amount: 120000, currency: "EUR" },
            contentPolicy: { decision: "ALLOWED" },
            image: { url: `https://dealer${sequence}.example/image.jpg` },
            geography: {
                locationId: `ploc_${sequence}`,
                basis: "SOURCE_DEFAULT_DERIVED",
                referenceRelease: "iso-codes-4.20.1",
                country: "FR",
            },
            url: `https://dealer${sequence}.example/item`,
            updated: "2026-12-01T10:00:00Z",
            ...overrides,
        } as Item,
    };
}

describe("selectHeroShowcaseListings", () => {
    it("maps a usable listing to what a wall card shows", () => {
        const [listing] = selectHeroShowcaseListings([summary()], "en");

        expect(listing).toMatchObject({
            title: expect.stringMatching(/^Commode \d+$/),
            providerName: expect.stringMatching(/^Dealer \d+$/),
            partner: false,
            country: "FR",
            price: { amount: 120000, currency: "EUR" },
            imageUrl: expect.stringMatching(/^https:\/\/dealer\d+\.example\/image\.jpg$/),
        });
    });

    it("keeps only listings with a stated price, an allowed assessment, an HTTPS image and a page", () => {
        const items = [
            summary({ displayPrice: { type: "ON_REQUEST" } }),
            summary({ displayPrice: { type: "RANGE", currency: "EUR", min: 100, max: 200 } }),
            summary({ contentPolicy: { decision: "REQUIRES_CONSENT", category: "NUDITY" } }),
            summary({ contentPolicy: undefined }),
            summary({ image: undefined }),
            summary({ image: { url: "http://dealer.example/insecure.jpg" } }),
            summary({ image: { url: "not a url" } }),
            summary({ productListingTitleSlugId: "" }),
            summary(),
        ];

        expect(selectHeroShowcaseListings(items, "en")).toHaveLength(1);
    });

    it("keeps only titles in the page language", () => {
        const items = [
            summary({ title: { localized: { text: "Kommode", language: "de" } } }),
            summary({ title: { localized: { text: "Commode", language: "en" } } }),
        ];

        expect(selectHeroShowcaseListings(items, "en").map((l) => l.title)).toEqual(["Commode"]);
    });

    it("takes at most three listings per provider and no image twice", () => {
        const source = summary().item.source;
        const sameProvider = Array.from({ length: 5 }, () => summary({ source }));
        const repeated = summary({ image: { url: "https://shared.example/a.jpg" } });
        const sameImage = summary({ image: { url: "https://shared.example/a.jpg" } });

        const listings = selectHeroShowcaseListings([...sameProvider, repeated, sameImage], "en");

        expect(listings).toHaveLength(4);
    });

    it("stops at the listing limit", () => {
        const items = Array.from({ length: HERO_SHOWCASE_MAX_LISTINGS + 10 }, () => summary());

        expect(selectHeroShowcaseListings(items, "en")).toHaveLength(HERO_SHOWCASE_MAX_LISTINGS);
    });

    it("marks a partner's listing for the Partner badge", () => {
        const partnerSource = {
            ...summary().item.source,
            operator: { name: "Partner Gallery", partner: true },
        };
        const [listing] = selectHeroShowcaseListings([summary({ source: partnerSource })], "en");

        expect(listing.partner).toBe(true);
    });

    it("leaves the country out when the backend could not place the listing", () => {
        const [listing] = selectHeroShowcaseListings([summary({ geography: undefined })], "en");

        expect(listing.country).toBeUndefined();
    });
});

describe("providerThumbnailUrl", () => {
    it("asks Shopify's CDN for a smaller rendition", () => {
        expect(
            providerThumbnailUrl(
                new URL("https://shop.example/cdn/shop/files/commode.jpg?v=1&width=2000"),
            ),
        ).toBe("https://shop.example/cdn/shop/files/commode.jpg?v=1&width=600");
        expect(providerThumbnailUrl(new URL("https://cdn.shopify.com/s/files/1/commode.jpg"))).toBe(
            "https://cdn.shopify.com/s/files/1/commode.jpg?width=600",
        );
    });

    it("leaves every other image URL as the provider published it", () => {
        const url = "https://dealer.example/wp-content/uploads/commode-1024x1024.jpg";

        expect(providerThumbnailUrl(new URL(url))).toBe(url);
    });
});

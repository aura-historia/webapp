import type { PublicListingSourceData, PublicListingSourceProfileData } from "@/client";
import { describe, expect, it } from "vitest";
import {
    InvalidPublicListingSourcePageError,
    mapPublicListingSource,
    mapPublicListingSourcePage,
    mapPublicListingSourceProfile,
} from "../PublicListingSource.ts";

const base: PublicListingSourceData = {
    listingSourceId: "ls_01TESTSOURCE",
    listingSourceSlugId: "antique-store",
    name: "Antique Store",
    type: "DEALER",
    operator: { name: "Antique Operator", partner: false },
};

describe("mapPublicListingSource", () => {
    it("maps the allowlisted presentation fields", () => {
        expect(mapPublicListingSource({ ...base, image: "https://example.com/logo.png" })).toEqual({
            listingSourceId: "ls_01TESTSOURCE",
            slugId: "antique-store",
            name: "Antique Store",
            type: "DEALER",
            operatorName: "Antique Operator",
            partner: false,
            image: "https://example.com/logo.png",
            url: undefined,
            viewLink: undefined,
        });
    });

    it("keeps the source's own url next to the view link it passes through unchanged", () => {
        const viewLink = {
            url: "https://prf.hn/click/camref:1100lAbCd/destination:https%3A%2F%2Fexample.com",
            affiliate: true,
        };
        const source = mapPublicListingSource({
            ...base,
            url: "https://example.com",
            viewLink,
        });

        expect(source.url).toBe("https://example.com");
        expect(source.viewLink).toEqual(viewLink);
    });

    it("leaves the view link absent when the response carries only a url", () => {
        const source = mapPublicListingSource({ ...base, url: "https://example.com" });

        expect(source.url).toBe("https://example.com");
        expect(source.viewLink).toBeUndefined();
    });

    it("drops an image, url or view link with a scheme other than http or https", () => {
        const source = mapPublicListingSource({
            ...base,
            image: "data:image/svg+xml,unsafe",
            url: "javascript:alert(1)",
            viewLink: { url: "javascript:alert(1)", affiliate: true },
        });

        expect(source.image).toBeUndefined();
        expect(source.url).toBeUndefined();
        expect(source.viewLink).toBeUndefined();
    });

    it("leaves both links absent for a source without a website", () => {
        const source = mapPublicListingSource(base);

        expect(source.url).toBeUndefined();
        expect(source.viewLink).toBeUndefined();
    });

    it("maps the type and the place where the source is located", () => {
        const source = mapPublicListingSource({
            ...base,
            type: "AUCTION_HOUSE",
            country: "DE",
            subdivision: "DE-BY",
        });

        expect(source).toMatchObject({
            type: "AUCTION_HOUSE",
            country: "DE",
            subdivision: "DE-BY",
        });
    });

    it("keeps a subdivision whose country is unknown", () => {
        const source = mapPublicListingSource({ ...base, subdivision: "DE-BY" });

        expect(source.country).toBeUndefined();
        expect(source.subdivision).toBe("DE-BY");
    });

    it("omits a type, country or subdivision it does not recognise instead of coercing it", () => {
        const source = mapPublicListingSource({
            ...base,
            type: "GALLERY" as PublicListingSourceData["type"],
            country: "de",
            subdivision: "BY",
        });

        expect(source.type).toBeUndefined();
        expect(source.country).toBeUndefined();
        expect(source.subdivision).toBeUndefined();
    });

    it("drops a subdivision that belongs to another country than the one sent", () => {
        const source = mapPublicListingSource({ ...base, country: "AT", subdivision: "DE-BY" });

        expect(source.country).toBe("AT");
        expect(source.subdivision).toBeUndefined();
    });
});

describe("mapPublicListingSourcePage", () => {
    it("maps the items, the total of every page and the continuation", () => {
        const page = mapPublicListingSourcePage({
            items: [base],
            size: 1,
            total: 42,
            searchAfter: "opaque",
        });

        expect(page.sources.map((source) => source.slugId)).toEqual(["antique-store"]);
        expect(page.total).toBe(42);
        expect(page.searchAfter).toBe("opaque");
    });

    it("has no continuation on the last page", () => {
        expect(mapPublicListingSourcePage({ items: [], size: 0, total: 0 }).searchAfter).toBe(
            undefined,
        );
    });

    it.each([-1, 1.5, Number.NaN, undefined])("rejects the total %s", (total) => {
        expect(() =>
            mapPublicListingSourcePage({ items: [], size: 0, total: total as number }),
        ).toThrow(InvalidPublicListingSourcePageError);
    });
});

describe("mapPublicListingSourceProfile", () => {
    const ATTRIBUTION = {
        provider: "AMAZON_LOCATION",
        attributionUrl:
            "https://docs.aws.amazon.com/location/latest/developerguide/data-attribution.html",
    };

    function profile(
        location: PublicListingSourceProfileData["location"],
    ): PublicListingSourceProfileData {
        return { ...base, location };
    }

    it("keeps the card's fields and adds no location when the profile has none", () => {
        const source = mapPublicListingSourceProfile(profile(undefined));

        expect(source.slugId).toBe("antique-store");
        expect(source.location).toBeUndefined();
    });

    it("maps the site's place, roles in display order and point, and drops the attribution", () => {
        const source = mapPublicListingSourceProfile(
            profile({
                country: "DE",
                subdivision: "DE-BY",
                roles: ["WAREHOUSE", "BUSINESS_PREMISES"],
                point: { latitude: 48.137, longitude: 11.575 },
                precision: "PREMISES",
                attribution: ATTRIBUTION,
            }),
        );

        expect(source.location).toEqual({
            country: "DE",
            subdivision: "DE-BY",
            roles: ["BUSINESS_PREMISES", "WAREHOUSE"],
            point: { latitude: 48.137, longitude: 11.575 },
        });
    });

    it("keeps the point of a dealer's registered address the backend pins", () => {
        const source = mapPublicListingSourceProfile(
            profile({
                country: "DE",
                roles: ["REGISTERED_ADDRESS"],
                point: { latitude: 48.137, longitude: 11.575 },
                precision: "PREMISES",
            }),
        );

        expect(source.location?.point).toEqual({ latitude: 48.137, longitude: 11.575 });
        expect(source.location?.roles).toEqual(["REGISTERED_ADDRESS"]);
    });

    it("never keeps a point of a correspondence-only site or a site without roles", () => {
        for (const roles of [["CORRESPONDENCE"], []] as const) {
            const source = mapPublicListingSourceProfile(
                profile({
                    country: "DE",
                    roles: [...roles],
                    point: { latitude: 48.137, longitude: 11.575 },
                    precision: "PREMISES",
                }),
            );

            expect(source.location?.point).toBeUndefined();
        }
    });

    it("drops a point without premises precision or outside the globe", () => {
        expect(
            mapPublicListingSourceProfile(
                profile({
                    country: "DE",
                    roles: ["BUSINESS_PREMISES"],
                    point: { latitude: 48.137, longitude: 11.575 },
                }),
            ).location?.point,
        ).toBeUndefined();
        expect(
            mapPublicListingSourceProfile(
                profile({
                    country: "DE",
                    roles: ["BUSINESS_PREMISES"],
                    point: { latitude: 95, longitude: 11.575 },
                    precision: "PREMISES",
                }),
            ).location?.point,
        ).toBeUndefined();
    });

    it("derives the country from the subdivision and drops a contradicting subdivision", () => {
        expect(
            mapPublicListingSourceProfile(profile({ subdivision: "FR-IDF", roles: [] })).location,
        ).toEqual({ country: "FR", subdivision: "FR-IDF", roles: [] });
        expect(
            mapPublicListingSourceProfile(
                profile({ country: "DE", subdivision: "FR-IDF", roles: [] }),
            ).location,
        ).toEqual({ country: "DE", roles: [] });
    });

    it("drops a location known only by its roles, and unknown roles", () => {
        expect(
            mapPublicListingSourceProfile(profile({ roles: ["BUSINESS_PREMISES"] })).location,
        ).toBeUndefined();
        expect(
            mapPublicListingSourceProfile(
                profile({
                    country: "DE",
                    roles: ["SHOWROOM" as never, "CORRESPONDENCE"],
                }),
            ).location?.roles,
        ).toEqual(["CORRESPONDENCE"]);
    });
});

import type { PublicListingSourceData } from "@/client";
import { describe, expect, it } from "vitest";
import {
    InvalidPublicListingSourcePageError,
    mapPublicListingSource,
    mapPublicListingSourcePage,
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

import type { PublicListingSourceData } from "@/client";
import { describe, expect, it } from "vitest";
import { mapPublicListingSource } from "../PublicListingSource.ts";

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
});

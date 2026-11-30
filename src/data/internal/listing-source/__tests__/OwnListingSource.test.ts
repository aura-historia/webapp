import { describe, expect, it } from "vitest";
import {
    combineOwnListingSourcePages,
    mapToOwnListingSourcePage,
} from "@/data/internal/listing-source/OwnListingSource.ts";

const first = { listingSourceId: "ls_first", listingSourceSlugId: "first", name: "Dealer" };
const namesake = { listingSourceId: "ls_namesake", listingSourceSlugId: "other", name: "Dealer" };
const operatorPartyId = "pty_11bczr8va9ek4abckdkrqda538";

describe("own listing-source pages", () => {
    it("maps the reference fields with the operator Party and keeps the continuation", () => {
        const next = "eyJhZnRlciI6IkRlYWxlciJ9+/=";
        expect(
            mapToOwnListingSourcePage({
                items: [{ ...first, operatorPartyId, operator: { private: true } } as never],
                next,
            }),
        ).toEqual({ items: [{ ...first, operatorPartyId }], next });
    });

    it("leaves out an operator Party ID that is not a Party TypeID", () => {
        expect(
            mapToOwnListingSourcePage({
                items: [{ ...first, operatorPartyId: "Galerie Lenbach" }],
            }),
        ).toStrictEqual({ items: [first] });
    });

    it("marks the last page by omitting the continuation", () => {
        expect(mapToOwnListingSourcePage({ items: [] })).toStrictEqual({ items: [] });
    });

    it("combines pages in order by source ID, keeping equal names and first entries", () => {
        expect(
            combineOwnListingSourcePages([
                { items: [first], next: "cursor" },
                { items: [{ ...first, name: "Renamed" }, namesake] },
            ]),
        ).toEqual([first, namesake]);
    });
});

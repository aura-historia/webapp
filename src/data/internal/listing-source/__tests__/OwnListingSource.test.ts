import { describe, expect, it } from "vitest";
import {
    combineOwnListingSourcePages,
    mapToOwnListingSourcePage,
} from "@/data/internal/listing-source/OwnListingSource.ts";

const first = { listingSourceId: "ls_first", listingSourceSlugId: "first", name: "Dealer" };
const namesake = { listingSourceId: "ls_namesake", listingSourceSlugId: "other", name: "Dealer" };
// The operator Party is context the source picker does not use, so the mapper leaves it out.
const operatorPartyId = "pty_11bczr8va9ek4abckdkrqda538";

describe("own listing-source pages", () => {
    it("maps the reference fields and keeps the continuation unchanged", () => {
        const next = "eyJhZnRlciI6IkRlYWxlciJ9+/=";
        expect(
            mapToOwnListingSourcePage({
                items: [
                    { ...first, operatorPartyId, operator: { private: true } } as typeof first & {
                        operatorPartyId: string;
                    },
                ],
                next,
            }),
        ).toEqual({ items: [first], next });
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

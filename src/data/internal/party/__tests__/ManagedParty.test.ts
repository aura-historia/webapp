import { describe, expect, it } from "vitest";
import type { ManagedPartyData } from "@/client";
import {
    combineManagedPartyPages,
    isPartyId,
    mapToManagedParty,
    mapToManagedPartyPage,
} from "@/data/internal/party/ManagedParty.ts";

const FIRST_ID = "pty_11bczr8va9ek4abckdkrqda538";
const SECOND_ID = "pty_01h455vb4pex5vsknk084sn02q";

const party = (patch: Partial<ManagedPartyData> = {}): ManagedPartyData => ({
    partyId: FIRST_ID,
    name: "Galerie Aurora",
    access: ["PARTNERSHIP_MEMBER"],
    ...patch,
});

describe("isPartyId", () => {
    it.each([FIRST_ID, SECOND_ID])("accepts the Party TypeID %s", (value) => {
        expect(isPartyId(value)).toBe(true);
    });

    it.each([
        ["a missing value", undefined],
        ["a number", 42],
        ["an empty string", ""],
        ["another TypeID prefix", "ls_11bczr8va9ek4abckdkrqda538"],
        ["an upper-case prefix", "PTY_11bczr8va9ek4abckdkrqda538"],
        ["upper-case characters", "pty_11BCZR8VA9EK4ABCKDKRQDA538"],
        ["a suffix that is too short", "pty_11bczr8va9ek4abckdkrqda53"],
        ["a suffix that is too long", "pty_11bczr8va9ek4abckdkrqda5381"],
        ["characters outside the base32 alphabet", "pty_11bczr8va9ek4abckdkrqdai38"],
        ["the letter u", "pty_11bczr8va9ek4abckdkrqdau38"],
        ["surrounding whitespace", ` ${FIRST_ID}`],
    ])("rejects %s", (_name, value) => {
        expect(isPartyId(value)).toBe(false);
    });
});

describe("managed party pages", () => {
    it("keeps known access values in API order and drops unknown ones", () => {
        expect(
            mapToManagedParty(
                party({
                    access: [
                        "LOCATION_GRANT",
                        "ADMIN" as never,
                        "PARTNERSHIP_MEMBER",
                    ] as ManagedPartyData["access"],
                }),
            ),
        ).toEqual({
            partyId: FIRST_ID,
            name: "Galerie Aurora",
            access: ["PARTNERSHIP_MEMBER", "LOCATION_GRANT"],
        });
        expect(
            mapToManagedParty(party({ access: ["OWNER"] as unknown as ManagedPartyData["access"] }))
                .access,
        ).toEqual([]);
    });

    it("drops items with an invalid Party ID and keeps the continuation unchanged", () => {
        const next = "eyJhZnRlciI6Imd9+/=";
        expect(
            mapToManagedPartyPage({
                items: [
                    party(),
                    party({ partyId: "not-a-party", name: "Broken" }),
                    party({ partyId: SECOND_ID, name: "Depot", access: ["LOCATION_GRANT"] }),
                ],
                next,
            }),
        ).toEqual({
            items: [
                { partyId: FIRST_ID, name: "Galerie Aurora", access: ["PARTNERSHIP_MEMBER"] },
                { partyId: SECOND_ID, name: "Depot", access: ["LOCATION_GRANT"] },
            ],
            next,
        });
    });

    it("marks the last page by omitting the continuation", () => {
        expect(mapToManagedPartyPage({ items: [] })).toStrictEqual({ items: [] });
        expect(mapToManagedPartyPage({ items: [], next: "" })).toStrictEqual({ items: [] });
    });

    it("combines pages in order and lists a repeated Party once", () => {
        const first = mapToManagedParty(party());
        const second = mapToManagedParty(party({ partyId: SECOND_ID, name: "Depot" }));
        const moved = { ...first, name: "Galerie Aurora (renamed)" };

        expect(
            combineManagedPartyPages([{ items: [first], next: "a" }, { items: [second, moved] }]),
        ).toEqual([first, second]);
        expect(combineManagedPartyPages([])).toEqual([]);
    });
});

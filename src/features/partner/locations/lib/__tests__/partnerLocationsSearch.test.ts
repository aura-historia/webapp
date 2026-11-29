import { describe, expect, it } from "vitest";
import { validatePartnerLocationsSearch } from "../partnerLocationsSearch.ts";

const PARTY_ID = "pty_11bczr8va9ek4abckdkrqda538";

describe("validatePartnerLocationsSearch", () => {
    it("keeps a valid Party TypeID as the organization", () => {
        expect(validatePartnerLocationsSearch({ organization: PARTY_ID })).toEqual({
            organization: PARTY_ID,
        });
    });

    it("drops other search parameters", () => {
        expect(
            validatePartnerLocationsSearch({ organization: PARTY_ID, tab: "retired" }),
        ).toStrictEqual({ organization: PARTY_ID });
    });

    it.each([
        ["no organization", {}],
        ["an empty organization", { organization: "" }],
        ["another TypeID", { organization: "ls_11bczr8va9ek4abckdkrqda538" }],
        ["a malformed Party ID", { organization: "pty_123" }],
        ["a number", { organization: 42 }],
        ["an array", { organization: [PARTY_ID] }],
    ])("ignores %s", (_name, search) => {
        expect(validatePartnerLocationsSearch(search)).toStrictEqual({});
    });
});

import { describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { PartyLocation } from "@/data/internal/geography/PartyLocation.ts";
import {
    buildCorrectPartyLocationInput,
    buildCreatePartyLocationInput,
    type PartyLocationFormValues,
    parseDecimal,
    partyLocationFormSchema,
    toPartyLocationFormValues,
    toRelocationFormValues,
} from "../partyLocationForm.ts";

const partyLocation: PartyLocation = {
    id: "ploc_1",
    partyId: "pty_1",
    label: "Showroom",
    roles: ["BUSINESS_PREMISES"],
    geography: {
        referenceRelease: "iso-codes-4.20.1",
        addressText: "Maximilianstraße 1\n  Hinterhaus",
        country: "DE" as CountryCode,
        subdivision: "DE-BY" as SubdivisionCode,
        postalCode: "080 31",
        hasUnsupportedValues: false,
    },
    position: { point: { latitude: 48.139, longitude: 11.58 }, precision: "PREMISES" },
    lifecycle: "ACTIVE",
    revision: 4,
    inputRevision: 2,
    evidence: {
        reference: "doc:register-2026",
        scope: "SITE_DESCRIPTION",
        observedAt: new Date("2026-09-01T14:30:00.000Z"),
    },
    hasUnsupportedValues: false,
};

const values = (patch: Partial<PartyLocationFormValues> = {}): PartyLocationFormValues => ({
    ...toPartyLocationFormValues(),
    label: "Warehouse",
    ...patch,
});

const issues = (input: PartyLocationFormValues) => {
    const result = partyLocationFormSchema.safeParse(input);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe("partyLocationFormSchema", () => {
    it("accepts a label-only location, (0, 0) and a comma decimal separator", () => {
        expect(issues(values())).toEqual([]);
        expect(issues(values({ latitude: "0", longitude: "0", precision: "LOCALITY" }))).toEqual(
            [],
        );
        expect(parseDecimal("48,137")).toBe(48.137);
        expect(parseDecimal("1e3")).toBeUndefined();
    });

    it("requires explicit precision and in-range coordinates for a point", () => {
        const point = (patch: Partial<PartyLocationFormValues>) =>
            values({ locateBy: "coordinates", ...patch });
        expect(issues(point({ latitude: "91", longitude: "10" }))).toEqual([
            "partyLocations.validation.latitudeInvalid",
            "partyLocations.validation.precisionRequired",
        ]);
        expect(issues(point({ precision: "STREET" }))).toEqual([
            "partyLocations.validation.latitudeInvalid",
            "partyLocations.validation.longitudeInvalid",
        ]);
    });

    it("ignores the coordinate fields while the location is placed by its address", () => {
        expect(issues(values({ latitude: "91", precision: "" }))).toEqual([]);
    });

    it("rejects multi-line labels and dates without evidence", () => {
        expect(issues(values({ label: "A\nB", evidenceObservedOn: "2026-09-01" }))).toEqual([
            "partyLocations.validation.labelInvalid",
            "partyLocations.validation.evidenceReferenceRequired",
        ]);
    });
});

describe("buildCreatePartyLocationInput", () => {
    it("keeps partial and unresolved locations partial", () => {
        expect(buildCreatePartyLocationInput(values({ label: "  Depot  " }))).toEqual({
            label: "Depot",
            roles: [],
        });
    });

    it("keeps text verbatim, sends a picked address and links a relocation", () => {
        expect(
            buildCreatePartyLocationInput(
                values({
                    roles: ["WAREHOUSE", "BUSINESS_PREMISES"],
                    addressText: "  Rue 1 ",
                    // Entered before switching to the address; never sent with it.
                    latitude: "45,1",
                    longitude: "-0.5",
                    precision: "STREET",
                    evidenceReference: "https://example.test/imprint",
                    evidenceScope: "CORRESPONDENCE_ADDRESS",
                    evidenceObservedOn: "2026-10-01",
                }),
                { id: "ploc_1", revision: 4 },
                "place-1",
            ),
        ).toEqual({
            label: "Warehouse",
            roles: ["BUSINESS_PREMISES", "WAREHOUSE"],
            geography: { addressText: "  Rue 1 " },
            evidence: {
                reference: "https://example.test/imprint",
                scope: "CORRESPONDENCE_ADDRESS",
                observedAt: new Date("2026-10-01T00:00:00.000Z"),
            },
            relocates: { id: "ploc_1", revision: 4 },
            placeId: "place-1",
        });
    });

    it("sends coordinates without the address or a pick", () => {
        expect(
            buildCreatePartyLocationInput(
                values({
                    locateBy: "coordinates",
                    addressText: "Rue 1",
                    latitude: "45,1",
                    longitude: "-0.5",
                    precision: "STREET",
                    accuracyMetres: "25",
                }),
                undefined,
                "place-1",
            ),
        ).toEqual({
            label: "Warehouse",
            roles: [],
            position: {
                point: { latitude: 45.1, longitude: -0.5 },
                precision: "STREET",
                accuracyMetres: 25,
            },
        });
    });

    it("starts a relocation with only the label and roles of the old location", () => {
        expect(toRelocationFormValues(partyLocation)).toEqual({
            ...toPartyLocationFormValues(),
            label: "Showroom",
            roles: ["BUSINESS_PREMISES"],
        });
    });
});

describe("buildCorrectPartyLocationInput", () => {
    it("sends nothing when the draft matches the location, including the observed day", () => {
        expect(
            buildCorrectPartyLocationInput(
                toPartyLocationFormValues(partyLocation),
                partyLocation,
                4,
            ),
        ).toBe(undefined);
        expect(
            buildCorrectPartyLocationInput(
                { ...toPartyLocationFormValues(partyLocation), latitude: "48.1390" },
                partyLocation,
                4,
            ),
        ).toBeUndefined();
    });

    it("sends only changed groups and null for a cleared group", () => {
        expect(
            buildCorrectPartyLocationInput(
                {
                    ...toPartyLocationFormValues(partyLocation),
                    label: "Main showroom",
                    latitude: "",
                    longitude: "",
                    precision: "",
                    roles: [],
                },
                partyLocation,
                4,
            ),
        ).toEqual({ expectedRevision: 4, label: "Main showroom", roles: [], position: null });
    });

    it("replaces a stored country, region and postal code once the address changes", () => {
        const byAddress: PartyLocation = { ...partyLocation, position: undefined };
        const draft = toPartyLocationFormValues(byAddress);
        expect(draft.locateBy).toBe("address");
        expect(
            buildCorrectPartyLocationInput({ ...draft, label: "Renamed" }, byAddress, 4),
        ).toEqual({
            expectedRevision: 4,
            label: "Renamed",
        });
        expect(
            buildCorrectPartyLocationInput(
                { ...draft, addressText: "Residenzstraße 1" },
                byAddress,
                4,
            ),
        ).toEqual({ expectedRevision: 4, geography: { addressText: "Residenzstraße 1" } });
    });

    it("sends a new pick with the address even when its text is unchanged", () => {
        const byAddress: PartyLocation = { ...partyLocation, position: undefined };
        expect(
            buildCorrectPartyLocationInput(
                toPartyLocationFormValues(byAddress),
                byAddress,
                4,
                "place-1",
            ),
        ).toEqual({
            expectedRevision: 4,
            geography: { addressText: "Maximilianstraße 1\n  Hinterhaus" },
            placeId: "place-1",
        });
    });

    it("clears the way left behind when switching between address and coordinates", () => {
        // The fixture has both, recorded before the editor offered one way; it opens on coordinates.
        expect(toPartyLocationFormValues(partyLocation).locateBy).toBe("coordinates");
        expect(
            buildCorrectPartyLocationInput(
                { ...toPartyLocationFormValues(partyLocation), locateBy: "address" },
                partyLocation,
                4,
            ),
        ).toEqual({ expectedRevision: 4, position: null });

        const byAddress: PartyLocation = { ...partyLocation, position: undefined };
        expect(
            buildCorrectPartyLocationInput(
                {
                    ...toPartyLocationFormValues(byAddress),
                    locateBy: "coordinates",
                    latitude: "48.1",
                    longitude: "11.5",
                    precision: "LOCALITY",
                },
                byAddress,
                4,
            ),
        ).toEqual({
            expectedRevision: 4,
            position: { point: { latitude: 48.1, longitude: 11.5 }, precision: "LOCALITY" },
            geography: null,
        });
    });

    it("keeps values it cannot display by omitting unchanged groups", () => {
        const withUnsupported: PartyLocation = {
            ...partyLocation,
            geography: { addressText: "Somewhere", hasUnsupportedValues: true },
            hasUnsupportedValues: true,
        };
        expect(
            buildCorrectPartyLocationInput(
                { ...toPartyLocationFormValues(withUnsupported), label: "Renamed" },
                withUnsupported,
                4,
            ),
        ).toEqual({ expectedRevision: 4, label: "Renamed" });
    });

    it("applies a kept draft to a newer revision without reverting concurrent changes", () => {
        // The draft began at revision 4; another manager then changed the position (revision 5).
        const draft = { ...toPartyLocationFormValues(partyLocation), label: "Renamed" };
        expect(buildCorrectPartyLocationInput(draft, partyLocation, 5)).toEqual({
            expectedRevision: 5,
            label: "Renamed",
        });
    });
});

import { describe, expect, it } from "vitest";
import {
    type CountryCode,
    listCountryCodes,
    listSubdivisionCodes,
    type SubdivisionCode,
} from "../GeographicCodes.ts";
import {
    createPlaceSlugs,
    loadCountryNames,
    loadPlaceSlugs,
    loadSubdivisionNames,
    MissingPlaceSlugError,
    placeLanguage,
} from "../PlaceReference.ts";

const LANGUAGES = ["de", "en", "es", "fr", "it"] as const;
const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const DE = "DE" as CountryCode;
const AT = "AT" as CountryCode;
const ES = "ES" as CountryCode;
const DE_BY = "DE-BY" as SubdivisionCode;

describe.each(LANGUAGES)("place slugs in %s", (language) => {
    it("give every country a unique URL segment that resolves back to its code", async () => {
        const slugs = await loadPlaceSlugs(language);
        const countries = listCountryCodes();
        const segments = countries.map((country) => slugs.countrySlug(country));

        expect(new Set(segments).size).toBe(countries.length);
        for (const [index, country] of countries.entries()) {
            expect(segments[index]).toMatch(SEGMENT);
            expect(slugs.countryFromSlug(segments[index])).toBe(country);
        }
    });

    it("give every subdivision a segment unique in its country that resolves back to its code", async () => {
        const slugs = await loadPlaceSlugs(language);
        for (const country of listCountryCodes()) {
            const subdivisions = listSubdivisionCodes(country);
            const segments = subdivisions.map((code) => slugs.subdivisionSlug(code));

            expect(new Set(segments).size, country).toBe(subdivisions.length);
            for (const [index, subdivision] of subdivisions.entries()) {
                expect(segments[index]).toMatch(SEGMENT);
                expect(slugs.subdivisionFromSlug(country, segments[index])).toBe(subdivision);
            }
        }
    });

    it("name every country and subdivision", async () => {
        const [countryNames, subdivisionNames] = await Promise.all([
            loadCountryNames(language),
            loadSubdivisionNames(language),
        ]);
        for (const country of listCountryCodes()) {
            expect(countryNames[country]?.trim(), country).toBeTruthy();
            for (const subdivision of listSubdivisionCodes(country)) {
                expect(subdivisionNames[subdivision]?.trim(), subdivision).toBeTruthy();
            }
        }
    });
});

describe("place slugs", () => {
    it("follow the names each language shows", async () => {
        const [en, de] = await Promise.all([loadPlaceSlugs("en"), loadPlaceSlugs("de")]);

        expect([en.countrySlug(DE), en.subdivisionSlug(DE_BY)]).toEqual(["germany", "bavaria"]);
        expect([de.countrySlug(DE), de.subdivisionSlug(DE_BY)]).toEqual(["deutschland", "bayern"]);
        expect(de.countrySlug(AT)).toBe("oesterreich");
        expect(de.subdivisionSlug("DE-BW" as SubdivisionCode)).toBe("baden-wuerttemberg");
        expect(en.subdivisionSlug("DE-BW" as SubdivisionCode)).toBe("baden-wurttemberg");
        expect((await loadCountryNames("de"))[DE]).toBe("Deutschland");
    });

    it("resolve a slug only exactly, in its own language and within its country", async () => {
        const [en, de] = await Promise.all([loadPlaceSlugs("en"), loadPlaceSlugs("de")]);

        expect(en.countryFromSlug("Germany")).toBeUndefined();
        expect(en.countryFromSlug(" germany")).toBeUndefined();
        expect(en.countryFromSlug("deutschland")).toBeUndefined();
        expect(de.countryFromSlug("deutschland")).toBe(DE);
        expect(en.subdivisionFromSlug(AT, "bavaria")).toBeUndefined();
        expect(en.subdivisionFromSlug(DE, "bavaria")).toBe(DE_BY);
    });

    it("suffix names that slug alike with each one's own code", () => {
        const slugs = createPlaceSlugs("en", {
            COUNTRY_SLUGS: {},
            SUBDIVISION_SLUGS: { "ES-M": "madrid-m", "ES-MD": "madrid-md" },
        });

        expect(slugs.subdivisionFromSlug(ES, "madrid-m")).toBe("ES-M");
        expect(slugs.subdivisionFromSlug(ES, "madrid-md")).toBe("ES-MD");
        expect(slugs.subdivisionFromSlug(ES, "madrid")).toBeUndefined();
    });

    it("fail loudly for a code the tables do not hold", () => {
        const slugs = createPlaceSlugs("en", { COUNTRY_SLUGS: {}, SUBDIVISION_SLUGS: {} });

        expect(() => slugs.countrySlug(DE)).toThrow(MissingPlaceSlugError);
    });

    it("serve regional and unknown languages with their base language or English", async () => {
        expect(placeLanguage("de-AT")).toBe("de");
        expect(placeLanguage("pt")).toBe("en");
        expect((await loadPlaceSlugs("pt")).language).toBe("en");
        expect(await loadPlaceSlugs("fr")).toBe(await loadPlaceSlugs("fr-CA"));
    });
});

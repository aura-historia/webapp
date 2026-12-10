import { describe, expect, it } from "vitest";
import {
    listCountryCodes,
    parseCountryCode,
    parseSubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import {
    type LocativeTable,
    loadPlaceLocative,
    locativeFrom,
    parseLocative,
} from "@/data/internal/geography/PlaceLocative.ts";
import { loadCountryNames } from "@/data/internal/geography/PlaceReference.ts";

const LANGUAGES = ["de", "en", "es", "fr", "it"] as const;

const TABLES: Record<(typeof LANGUAGES)[number], () => Promise<LocativeTable>> = {
    de: () => import("@/data/internal/geography/locatives/locatives.de.ts"),
    en: () => import("@/data/internal/geography/locatives/locatives.en.ts"),
    es: () => import("@/data/internal/geography/locatives/locatives.es.ts"),
    fr: () => import("@/data/internal/geography/locatives/locatives.fr.ts"),
    it: () => import("@/data/internal/geography/locatives/locatives.it.ts"),
};

describe("place locatives", () => {
    it.each([
        ["de", "CH", "Schweiz", "in der Schweiz"],
        ["de", "US", "Vereinigte Staaten", "in den Vereinigten Staaten"],
        ["de", "DE-NI", "Niedersachsen", "in Niedersachsen"],
        ["de", "DE-SL", "Saarland", "im Saarland"],
        ["de", "NL-NH", "Provinz Nordholland", "in der Provinz Nordholland"],
        ["en", "NL", "Netherlands", "in the Netherlands"],
        ["en", "DE-NI", "Lower Saxony", "in Lower Saxony"],
        ["en", "ES-IB", "Balearic Islands", "in the Balearic Islands"],
        ["fr", "JP", "Japon", "au Japon"],
        ["fr", "NL", "Pays-Bas", "aux Pays-Bas"],
        ["fr", "DE", "Allemagne", "en Allemagne"],
        ["fr", "MX", "Mexique", "au Mexique"],
        ["fr", "DE-NI", "Basse-Saxe", "en Basse-Saxe"],
        ["fr", "DE-BE", "Berlin", "à Berlin"],
        ["fr", "CH-VD", "Canton de Vaud", "dans le canton de Vaud"],
        ["fr", "FR-GES", "Grand Est", "dans le Grand Est"],
        ["it", "GB", "Regno Unito", "nel Regno Unito"],
        ["it", "DE-BY", "Baviera", "in Baviera"],
        ["it", "CH-TI", "Canton Ticino", "nel Canton Ticino"],
        ["es", "NL", "Países Bajos", "en los Países Bajos"],
        ["es", "ES-MD", "Comunidad de Madrid", "en la Comunidad de Madrid"],
        ["es", "DE-BY", "Baviera", "en Baviera"],
    ])("in %s, %s reads “%s”", async (language, code, name, phrase) => {
        const locative = await loadPlaceLocative(language, code, name);
        expect(`${locative.prefix}${locative.name}`).toBe(phrase);
    });

    it("sets the place's name apart from its preposition, declined where the table says", async () => {
        expect(await loadPlaceLocative("de", "US", "Vereinigte Staaten")).toEqual({
            prefix: "in den ",
            name: "Vereinigten Staaten",
        });
        expect(parseLocative("dans l’|Ain", "Ain")).toEqual({ prefix: "dans l’", name: "Ain" });
        expect(parseLocative("in ", "Bavaria")).toEqual({ prefix: "in ", name: "Bavaria" });
    });

    it("serves an unknown language the English table", async () => {
        expect(await loadPlaceLocative("pt", "NL", "Netherlands")).toEqual({
            prefix: "in the ",
            name: "Netherlands",
        });
    });

    it.each(LANGUAGES)(
        "curates only real places, as prepositions before a name (%s)",
        async (language) => {
            const table = await TABLES[language]();
            for (const [code, phrase] of Object.entries(table.LOCATIVES)) {
                expect(parseCountryCode(code) ?? parseSubdivisionCode(code), code).toBeDefined();
                const { prefix, name } = parseLocative(phrase, "");
                expect(phrase, code).toContain("|");
                expect(prefix, code).toMatch(/^\p{Ll}[\p{L} ]*[ ’]$/u);
                expect(name.length, code).toBeGreaterThan(0);
            }
        },
    );

    it.each(LANGUAGES)(
        "gives every country a phrase that ends in a name (%s)",
        async (language) => {
            const [table, names] = await Promise.all([
                TABLES[language](),
                loadCountryNames(language),
            ]);
            for (const code of listCountryCodes()) {
                const locative = locativeFrom(table, code, names[code] ?? code);
                expect(locative.prefix, code).toMatch(/[ ’]$/u);
                expect(locative.name.length, code).toBeGreaterThan(0);
            }
        },
    );
});

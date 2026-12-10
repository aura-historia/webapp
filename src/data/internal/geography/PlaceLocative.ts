import { type PlaceLanguage, placeLanguage } from "@/data/internal/geography/PlaceReference.ts";

/**
 * How a sentence says "in {place}" in one language: the preposition with any article
 * (`in der `, `aux `, `nel `, `dans l’`), and the place's name as it stands after it (usually its
 * shown name; German declines a few, `in den Vereinigten Staaten`). `prefix` carries its own
 * trailing space or apostrophe, so `${prefix}${name}` is the phrase.
 */
export type PlaceLocative = {
    readonly prefix: string;
    readonly name: string;
};

/**
 * One language's locatives: hand-curated phrases for the places whose preposition or article the
 * rule gets wrong, written `prefix|name` (`in der |Schweiz`), and the rule for every other place.
 */
export type LocativeTable = {
    readonly LOCATIVES: Readonly<Record<string, string>>;
    readonly locativeRule: (name: string) => string;
};

const LOCATIVE_LOADERS: Readonly<Record<PlaceLanguage, () => Promise<LocativeTable>>> = {
    de: () => import("@/data/internal/geography/locatives/locatives.de.ts"),
    en: () => import("@/data/internal/geography/locatives/locatives.en.ts"),
    es: () => import("@/data/internal/geography/locatives/locatives.es.ts"),
    fr: () => import("@/data/internal/geography/locatives/locatives.fr.ts"),
    it: () => import("@/data/internal/geography/locatives/locatives.it.ts"),
};

/** Splits a `prefix|name` phrase; a phrase without the marker is all prefix before `name`. */
export function parseLocative(phrase: string, name: string): PlaceLocative {
    const marker = phrase.indexOf("|");
    if (marker < 0) return { prefix: phrase, name };
    return { prefix: phrase.slice(0, marker), name: phrase.slice(marker + 1) };
}

/** The locative of the place `code` named `name` from one language's table. */
export function locativeFrom(table: LocativeTable, code: string, name: string): PlaceLocative {
    return parseLocative(table.LOCATIVES[code] ?? table.locativeRule(name), name);
}

/**
 * The locative of a country or subdivision in `language` ("in Bavaria", "in der Schweiz",
 * "aux Pays-Bas", "nel Regno Unito"), for headlines and sentences that name a place after a
 * preposition. `name` is the place's shown name in that language. The curated tables cover every
 * country and the regions of the countries the provider directory covers; elsewhere the
 * language's rule applies, which is right for most places (see `docs/api-contracts.md`).
 * Deterministic: no `Intl` data is read.
 */
export async function loadPlaceLocative(
    language: string,
    code: string,
    name: string,
): Promise<PlaceLocative> {
    return locativeFrom(await LOCATIVE_LOADERS[placeLanguage(language)](), code, name);
}

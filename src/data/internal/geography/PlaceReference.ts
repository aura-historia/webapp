import {
    type CountryCode,
    getSubdivisionCountry,
    parseCountryCode,
    parseSubdivisionCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";

type Table = Readonly<Record<string, string>>;

type SlugTables = {
    readonly COUNTRY_SLUGS: Table;
    readonly SUBDIVISION_SLUGS: Table;
};

/** The app languages with generated place tables; any other language reads English. */
const PLACE_LANGUAGES = ["de", "en", "es", "fr", "it"] as const;
export type PlaceLanguage = (typeof PLACE_LANGUAGES)[number];
const FALLBACK_LANGUAGE: PlaceLanguage = "en";

const SLUG_LOADERS: Readonly<Record<PlaceLanguage, () => Promise<SlugTables>>> = {
    de: () => import("@/data/internal/geography/reference/placeSlugs.de.gen.ts"),
    en: () => import("@/data/internal/geography/reference/placeSlugs.en.gen.ts"),
    es: () => import("@/data/internal/geography/reference/placeSlugs.es.gen.ts"),
    fr: () => import("@/data/internal/geography/reference/placeSlugs.fr.gen.ts"),
    it: () => import("@/data/internal/geography/reference/placeSlugs.it.gen.ts"),
};

const COUNTRY_NAME_LOADERS: Readonly<Record<PlaceLanguage, () => Promise<{ default: Table }>>> = {
    de: () => import("@/data/internal/geography/reference/countryNames.de.gen.ts"),
    en: () => import("@/data/internal/geography/reference/countryNames.en.gen.ts"),
    es: () => import("@/data/internal/geography/reference/countryNames.es.gen.ts"),
    fr: () => import("@/data/internal/geography/reference/countryNames.fr.gen.ts"),
    it: () => import("@/data/internal/geography/reference/countryNames.it.gen.ts"),
};

const SUBDIVISION_NAME_LOADERS: Readonly<Record<PlaceLanguage, () => Promise<{ default: Table }>>> =
    {
        de: () => import("@/data/internal/geography/reference/subdivisionNames.de.gen.ts"),
        en: () => import("@/data/internal/geography/reference/subdivisionNames.en.gen.ts"),
        es: () => import("@/data/internal/geography/reference/subdivisionNames.es.gen.ts"),
        fr: () => import("@/data/internal/geography/reference/subdivisionNames.fr.gen.ts"),
        it: () => import("@/data/internal/geography/reference/subdivisionNames.it.gen.ts"),
    };

/** The language whose tables serve `language` (`de-AT` → `de`, unknown → `en`). */
export function placeLanguage(language: string): PlaceLanguage {
    const base = language.split("-")[0];
    return PLACE_LANGUAGES.find((candidate) => candidate === base) ?? FALLBACK_LANGUAGE;
}

/**
 * URL slugs of countries and subdivisions in one language, generated from the names that
 * language shows (`/en/…/germany/bavaria`, `/de/…/deutschland/bayern`). A country slug is unique
 * among countries and a subdivision slug among the subdivisions of its country; names that slug
 * alike carry their lowercase code as a suffix (`la-rioja-ri`). Lookups are exact: a slug is
 * never case-folded, trimmed or matched in another language.
 */
export type PlaceSlugs = {
    readonly language: PlaceLanguage;
    countrySlug(country: CountryCode): string;
    subdivisionSlug(subdivision: SubdivisionCode): string;
    countryFromSlug(slug: string): CountryCode | undefined;
    /** Resolves a subdivision slug within `country` only. */
    subdivisionFromSlug(country: CountryCode, slug: string): SubdivisionCode | undefined;
};

export class MissingPlaceSlugError extends Error {}

function slugOf(table: Table, code: string): string {
    const slug = table[code];
    if (slug === undefined) throw new MissingPlaceSlugError(`No place slug for ${code}`);
    return slug;
}

/** Builds lookups over generated tables; exported for tests with small tables. */
export function createPlaceSlugs(language: PlaceLanguage, tables: SlugTables): PlaceSlugs {
    const countries = new Map<string, CountryCode>();
    for (const [code, slug] of Object.entries(tables.COUNTRY_SLUGS)) {
        const country = parseCountryCode(code);
        if (country) countries.set(slug, country);
    }
    const subdivisions = new Map<string, SubdivisionCode>();
    for (const [code, slug] of Object.entries(tables.SUBDIVISION_SLUGS)) {
        const subdivision = parseSubdivisionCode(code);
        if (subdivision)
            subdivisions.set(`${getSubdivisionCountry(subdivision)}/${slug}`, subdivision);
    }
    return {
        language,
        countrySlug: (country) => slugOf(tables.COUNTRY_SLUGS, country),
        subdivisionSlug: (subdivision) => slugOf(tables.SUBDIVISION_SLUGS, subdivision),
        countryFromSlug: (slug) => countries.get(slug),
        subdivisionFromSlug: (country, slug) => subdivisions.get(`${country}/${slug}`),
    };
}

const loadedSlugs = new Map<PlaceLanguage, Promise<PlaceSlugs>>();

/** Loads the language's slug tables once, on the server as in the browser. */
export function loadPlaceSlugs(language: string): Promise<PlaceSlugs> {
    const resolved = placeLanguage(language);
    let slugs = loadedSlugs.get(resolved);
    if (!slugs) {
        slugs = SLUG_LOADERS[resolved]().then((tables) => createPlaceSlugs(resolved, tables));
        // A failed chunk load is not remembered, so the next navigation can try again.
        slugs.catch(() => loadedSlugs.delete(resolved));
        loadedSlugs.set(resolved, slugs);
    }
    return slugs;
}

/**
 * ISO 3166-2 names in the language, which `Intl` does not provide: CLDR's, else English, else the
 * official local name, so every code is named.
 */
export async function loadSubdivisionNames(language: string): Promise<Table> {
    return (await SUBDIVISION_NAME_LOADERS[placeLanguage(language)]()).default;
}

/** Official local ISO 3166-2 names of the release (`Bayern`), which region search also matches. */
export async function loadLocalSubdivisionNames(): Promise<Table> {
    return (await import("@/data/internal/geography/reference/subdivisionNames.local.gen.ts"))
        .default;
}

/**
 * The subdivision each nested ISO 3166-2 subdivision lies in (`FR-75C` → `FR-IDF`), from the
 * release's own hierarchy; a top-level subdivision has no entry.
 */
export async function loadSubdivisionParents(): Promise<
    Readonly<Partial<Record<SubdivisionCode, SubdivisionCode>>>
> {
    return (await import("@/data/internal/geography/reference/subdivisionParents.gen.ts"))
        .default as Readonly<Partial<Record<SubdivisionCode, SubdivisionCode>>>;
}

/**
 * Generated CLDR country names of the language (`DE` → `Deutschland`), keyed by alpha-2 code.
 * Unlike `formatCountryName`, which reads the runtime's `Intl` data, they do not change with the
 * server's or browser's ICU version, so names that also make URLs render alike everywhere.
 */
export async function loadCountryNames(language: string): Promise<Table> {
    return (await COUNTRY_NAME_LOADERS[placeLanguage(language)]()).default;
}

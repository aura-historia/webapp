import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

type SubdivisionNames = Readonly<Record<string, string>>;

const LOADERS: Readonly<Record<string, () => Promise<{ default: SubdivisionNames }>>> = {
    de: () => import("@/data/internal/geography/reference/subdivisionNames.de.gen.ts"),
    en: () => import("@/data/internal/geography/reference/subdivisionNames.en.gen.ts"),
    es: () => import("@/data/internal/geography/reference/subdivisionNames.es.gen.ts"),
    fr: () => import("@/data/internal/geography/reference/subdivisionNames.fr.gen.ts"),
    it: () => import("@/data/internal/geography/reference/subdivisionNames.it.gen.ts"),
};

const FALLBACK_LANGUAGE = "en";

function namesLanguage(language: string): string {
    const base = language.split("-")[0];
    return base in LOADERS ? base : FALLBACK_LANGUAGE;
}

async function loadSubdivisionNames(language: string): Promise<SubdivisionNames> {
    return (await LOADERS[language]()).default;
}

async function loadLocalSubdivisionNames(): Promise<SubdivisionNames> {
    return (await import("@/data/internal/geography/reference/subdivisionNames.local.gen.ts"))
        .default;
}

const FOREVER = { staleTime: Number.POSITIVE_INFINITY, gcTime: Number.POSITIVE_INFINITY };

/**
 * ISO 3166-2 region names in the page language, which `Intl` does not provide. Names come from
 * CLDR; a code it does not name in that language falls back to English, then to the official
 * local name. Until they have loaded, `formatSubdivisionName` returns the code. Pass
 * `enabled: false` while no region is shown, so the names are not downloaded for nothing.
 *
 * `withLocalNames` also loads the official local names (`Bayern`, `Île-de-France`) as
 * `localNames`, so region search finds a place by its local name in every language.
 */
export function useSubdivisionNames(enabled = true, { withLocalNames = false } = {}) {
    const { i18n } = useTranslation();
    const language = namesLanguage(i18n.language);
    const query = useQuery({
        queryKey: ["subdivisionNames", language],
        queryFn: () => loadSubdivisionNames(language),
        enabled,
        ...FOREVER,
    });
    const localQuery = useQuery({
        queryKey: ["subdivisionNames", "local"],
        queryFn: loadLocalSubdivisionNames,
        enabled: enabled && withLocalNames,
        ...FOREVER,
    });
    const names = query.data;
    return {
        names,
        localNames: withLocalNames ? localQuery.data : undefined,
        formatSubdivisionName: (code: string): string => names?.[code] ?? code,
    };
}

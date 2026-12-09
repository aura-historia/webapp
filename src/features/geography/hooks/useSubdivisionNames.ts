import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
    loadLocalSubdivisionNames,
    loadSubdivisionNames,
    placeLanguage,
} from "@/data/internal/geography/PlaceReference.ts";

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
    const language = placeLanguage(i18n.language);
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

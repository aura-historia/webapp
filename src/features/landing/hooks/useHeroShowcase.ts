import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { parseLanguage } from "@/data/internal/common/Language.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { getHeroShowcase } from "@/features/landing/server/heroShowcase.ts";

/** Matches the edge copy's lifetime: within a visit the wall answers the same way. */
const HERO_SHOWCASE_STALE_TIME = 60 * 60 * 1000;

/**
 * The listings for the hero's example queries, fetched through the Worker after mount (the
 * landing page is prerendered, and this sample of the index changes hourly). Anonymous and the
 * same for every visitor of a language and currency.
 */
export function useHeroShowcase(queries: readonly string[], enabled: boolean) {
    const { i18n } = useTranslation();
    const { preferences } = useUserPreferences();
    const language = parseLanguage(i18n.language);
    const currency = preferences.currency;

    return useQuery({
        queryKey: ["heroShowcase", language, currency, ...queries],
        queryFn: () => getHeroShowcase({ data: { language, currency, queries: [...queries] } }),
        enabled: enabled && queries.length > 0,
        staleTime: HERO_SHOWCASE_STALE_TIME,
        retry: 1,
    });
}

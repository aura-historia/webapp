import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { parseLanguage } from "@/data/internal/common/Language.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { getHeroShowcase } from "@/features/landing/server/heroShowcase.ts";

/**
 * The listings for the hero's example queries, fetched through the Worker after mount (the
 * landing page is prerendered, and this sample of the index changes hourly). Anonymous and the
 * same for every visitor of a language and currency. Fetched once per visit: a wall that is
 * playing never changes its objects underneath the visitor, and a currency change keeps the
 * current wall until the new prices arrive.
 */
export function useHeroShowcase(enabled: boolean) {
    const { i18n } = useTranslation();
    const { preferences } = useUserPreferences();
    const language = parseLanguage(i18n.language);
    const currency = preferences.currency;

    return useQuery({
        queryKey: ["heroShowcase", language, currency],
        queryFn: () => getHeroShowcase({ data: { language, currency } }),
        enabled,
        staleTime: Number.POSITIVE_INFINITY,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        placeholderData: keepPreviousData,
        retry: 1,
    });
}

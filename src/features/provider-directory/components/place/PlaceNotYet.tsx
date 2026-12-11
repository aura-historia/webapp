import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useDealerSuggestionHref } from "@/features/provider-directory/components/MissingDealerSection.tsx";
import { formatNumber } from "@/lib/utils.ts";

/**
 * A place without monitored dealers (Redesign, "Provider directory · States" 04): it says so,
 * offers "Suggest a dealer" with the place in the subject, "Apply as a partner" and the way back
 * to the countries Aura Historia covers. Every country and region has a page, so a shared link
 * never breaks; the route keeps such a page out of search results.
 */
export function PlaceNotYet({
    place,
    locative,
    coveredCountries,
}: {
    /** The place in context ("Bavaria, Germany"), for the suggestion's subject. */
    readonly place: string;
    /** The place after its preposition ("in Bavaria"). */
    readonly locative: string;
    /** Countries with dealers; undefined while the snapshot is not known. */
    readonly coveredCountries: number | undefined;
}) {
    const { t, i18n } = useTranslation();
    const suggestHref = useDealerSuggestionHref(place);
    return (
        <section
            aria-labelledby="provider-place-empty"
            className="my-9 flex flex-col items-start gap-3 rounded-panel bg-surface-raised px-5 py-7 shadow-ring sm:my-12 sm:p-8"
        >
            <h2
                id="provider-place-empty"
                className="font-serif text-title-md font-normal [&_em]:italic"
            >
                <Trans
                    i18nKey="providerDirectory.place.empty.title"
                    values={{ place: locative }}
                    components={HEADLINE_COMPONENTS}
                />
            </h2>
            <p className="max-w-[620px] text-body text-ink-secondary">
                {t("providerDirectory.place.empty.text", { place: locative })}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
                <Button asChild variant="primary" size="lg">
                    <a href={suggestHref}>{t("providerDirectory.page.missing.suggest")}</a>
                </Button>
                <Button asChild variant="secondary" size="lg">
                    <Link to="/$lng/partner-program/apply" from="/$lng" params={true}>
                        {t("providerDirectory.page.missing.apply")}
                    </Link>
                </Button>
                <Button asChild variant="link" size="lg">
                    <Link
                        to="/$lng/providers"
                        from="/$lng"
                        params={true}
                        activeOptions={{ exact: true }}
                    >
                        {coveredCountries
                            ? t("providerDirectory.place.empty.countries", {
                                  count: coveredCountries,
                                  value: formatNumber(coveredCountries, i18n.language),
                              })
                            : t("providerDirectory.place.empty.countriesFallback")}
                    </Link>
                </Button>
            </div>
        </section>
    );
}

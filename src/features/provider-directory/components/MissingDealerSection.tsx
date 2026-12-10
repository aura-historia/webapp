import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { suggestionMailto } from "@/features/provider-directory/lib/dealerSuggestion.ts";
import { CONTACT_EMAIL } from "@/lib/contact.ts";

/** The `mailto:` of "Suggest a dealer": the subject names `place` when there is one. */
export function useDealerSuggestionHref(place?: string): string {
    const { t } = useTranslation();
    return suggestionMailto(
        place
            ? t("providerDirectory.coverageMap.panel.suggestSubject.DEALER", { country: place })
            : t("providerDirectory.page.suggestion.subject"),
        t("providerDirectory.page.suggestion.body", { name: "", country: place ?? "" }),
    );
}

/**
 * "Is a dealer missing?" (Redesign, "Provider directory · Coverage map & directory", state 05):
 * "Suggest a dealer" opens an e-mail to the contact address with a prefilled subject and text, and
 * the address is also written out for readers without a mail app. On a place page the heading
 * names the place ("Is a dealer in Bavaria missing?") and the subject and text name it in context
 * ("Dealer suggestion: Bavaria, Germany"). A form replaces the e-mail later
 * (aura-historia/backend#3290).
 */
export function MissingDealerSection({
    place,
    locative,
}: {
    /** The place in context ("Bavaria, Germany"), for the suggestion's subject. */
    readonly place?: string;
    /** The place after its preposition ("in Bavaria"), for the heading. */
    readonly locative?: string;
}) {
    const { t } = useTranslation();
    const href = useDealerSuggestionHref(place);
    return (
        <section
            id="suggest"
            aria-labelledby="provider-directory-missing"
            className="grid grid-cols-1 items-center gap-x-12 gap-y-3 rounded-card bg-surface-raised px-5 py-6 shadow-ring sm:gap-y-6 sm:p-[clamp(32px,4vw,48px)] lg:grid-cols-2"
        >
            <div className="flex flex-col gap-3">
                <h2
                    id="provider-directory-missing"
                    className="font-serif text-title-md font-normal sm:text-title-lg [&_em]:italic"
                >
                    {locative ? (
                        <Trans
                            i18nKey="providerDirectory.place.missing.title"
                            values={{ place: locative }}
                            components={HEADLINE_COMPONENTS}
                        />
                    ) : (
                        <Trans
                            i18nKey="providerDirectory.page.missing.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    )}
                </h2>
                <p className="max-w-[560px] text-body-sm text-ink-secondary sm:text-body">
                    {t("providerDirectory.page.missing.text")}
                </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
                <Button asChild variant="primary" size="lg">
                    <a href={href}>{t("providerDirectory.page.missing.suggest")}</a>
                </Button>
                <Button asChild variant="secondary" size="lg">
                    <Link to="/$lng/partner-program/apply" from="/$lng" params={true}>
                        {t("providerDirectory.page.missing.apply")}
                    </Link>
                </Button>
                <p className="basis-full text-center text-meta text-ink-muted sm:text-right">
                    {t("providerDirectory.page.missing.writeTo", { email: CONTACT_EMAIL })}
                </p>
            </div>
        </section>
    );
}

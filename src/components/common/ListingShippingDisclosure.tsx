import { Trans, useTranslation } from "react-i18next";
import type { GeographyAttribution } from "@/data/internal/geography/GeographyAttribution.ts";
import type {
    PersonalizedShippingSummary,
    ShippingDisplayValuation,
} from "@/data/internal/shipping/ListingShipping.ts";
import { cn } from "@/lib/utils.ts";

type ListingWithAssessment = {
    readonly userState?: { readonly shipping?: PersonalizedShippingSummary } | null;
};

function utcDate(date: Date, language: string): string {
    return new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

/**
 * The small print a set of result cards owes for the viewer's delivery assessments (#1119): the
 * geography attribution that must accompany an assessment wherever it is shown, and, when a card's
 * price preview was converted, the currency and date of that conversion. Each distinct
 * attribution and valuation is named once for the whole set. Nothing renders without an
 * assessment that carries one, so signed-out and anonymous views stay unchanged.
 */
export function ListingShippingDisclosure({
    listings,
    className,
}: {
    readonly listings: readonly ListingWithAssessment[];
    readonly className?: string;
}) {
    const { t, i18n } = useTranslation();
    const attributions = new Map<string, GeographyAttribution>();
    const conversions = new Map<string, ShippingDisplayValuation>();
    for (const listing of listings) {
        const shipping = listing.userState?.shipping;
        if (!shipping) continue;
        if (shipping.attribution) attributions.set(shipping.attribution.url, shipping.attribution);
        if (shipping.display) {
            const key = `${shipping.display.currency}|${utcDate(shipping.display.capturedAt, "en")}`;
            conversions.set(key, shipping.display);
        }
    }
    if (attributions.size === 0 && conversions.size === 0) return null;

    return (
        <div
            data-testid="listing-shipping-disclosure"
            className={cn("flex flex-col gap-1 text-meta text-ink-muted", className)}
        >
            {[...conversions.entries()].map(([key, display]) => (
                <p key={key}>
                    {t("product.shipping.disclosure.converted", {
                        currency: display.currency,
                        date: utcDate(display.capturedAt, i18n.language),
                    })}
                </p>
            ))}
            {[...attributions.values()].map((attribution) => (
                <p key={attribution.url}>
                    <Trans
                        i18nKey="product.shipping.forYou.attribution"
                        values={{ provider: attribution.provider }}
                        components={{
                            providerLink: (
                                <a
                                    href={attribution.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline decoration-line-strong underline-offset-3 hover:text-brass-ink focus-ring"
                                >
                                    {attribution.provider}
                                </a>
                            ),
                        }}
                    />
                </p>
            ))}
        </div>
    );
}

import { useTranslation } from "react-i18next";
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
 * The small print a set of result cards owes for the viewer's delivery assessments (#1119): when a
 * card's price preview was converted, the currency and date of that conversion, each distinct
 * valuation named once for the whole set. Nothing renders without one, so signed-out and
 * anonymous views stay unchanged. The geodata attribution is not repeated here: the terms and
 * privacy policy link it (AWS Service Terms §82.10).
 */
export function ListingShippingDisclosure({
    listings,
    className,
}: {
    readonly listings: readonly ListingWithAssessment[];
    readonly className?: string;
}) {
    const { t, i18n } = useTranslation();
    const conversions = new Map<string, ShippingDisplayValuation>();
    for (const listing of listings) {
        const shipping = listing.userState?.shipping;
        if (!shipping) continue;
        if (shipping.display) {
            const key = `${shipping.display.currency}|${utcDate(shipping.display.capturedAt, "en")}`;
            conversions.set(key, shipping.display);
        }
    }
    if (conversions.size === 0) return null;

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
        </div>
    );
}

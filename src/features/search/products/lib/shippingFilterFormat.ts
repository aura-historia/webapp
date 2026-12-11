import type { TFunction } from "i18next";
import { formatPrice } from "@/data/internal/price/Price.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import { formatCountryName } from "@/features/geography/lib/formatGeography.ts";

/**
 * The delivery offer as a chip value: "France · standard · up to €40.00 per item, converted".
 * The maximum stays in its own currency with its minor units; it is never converted for display.
 */
export function describeShippingOffer(
    shipping: ShippingSearch,
    language: string,
    t: TFunction,
): string {
    const parts: string[] = [];
    if (shipping.country) parts.push(formatCountryName(shipping.country, language));
    if (shipping.service) parts.push(shipping.service);
    const maximum = shipping.maximumPerItem;
    if (maximum) {
        const amount = formatPrice(
            { amount: maximum.amount, currency: maximum.currency },
            language,
        );
        parts.push(
            t(
                shipping.interpretation === "WHOLE_COUNTRY_PER_ITEM_FX_V1"
                    ? "search.shipping.chip.maximumConverted"
                    : "search.shipping.chip.maximum",
                { amount },
            ),
        );
    }
    return parts.join(" · ");
}

/** The short summary beside the group title: "FR · ≤ €40 · PICK-UP". */
export function summarizeShippingFilter(
    shipping: ShippingSearch | undefined,
    language: string,
    t: TFunction,
): string | undefined {
    if (!shipping) return undefined;
    const parts: string[] = [];
    if (shipping.country) parts.push(shipping.country);
    if (shipping.service) parts.push(shipping.service);
    const maximum = shipping.maximumPerItem;
    if (maximum) {
        parts.push(
            `≤ ${formatPrice({ amount: maximum.amount, currency: maximum.currency }, language)}`,
        );
    }
    if (shipping.collectionOffered) parts.push(t("search.shipping.summaryPickup"));
    return parts.length ? parts.join(" · ") : undefined;
}

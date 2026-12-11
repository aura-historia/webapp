import { Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatPrice } from "@/data/internal/price/Price.ts";
import type { ShippingMatchValuation } from "@/data/internal/shipping/ShippingSearch.ts";

/**
 * How a match met a converted delivery maximum (board "Search filters · Delivery & pick-up —
 * match evidence"): the maximum and the capture time of the rates it was decided on, in UTC. It
 * is the immutable record of that decision, apart from the card's current price and delivery
 * line, and is never recalculated.
 */
export function ShippingMatchEvidence({
    valuation,
}: {
    readonly valuation: ShippingMatchValuation;
}) {
    const { t, i18n } = useTranslation();
    const amount = formatPrice(
        { amount: valuation.maximumPerItem.amount, currency: valuation.maximumPerItem.currency },
        i18n.language,
    );
    const capturedAt = `${new Intl.DateTimeFormat(i18n.language, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
    }).format(valuation.capturedAt)} UTC`;
    return (
        <p className="flex gap-2 border-t border-line-subtle py-2.5 text-meta text-ink-muted">
            <Truck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.8} />
            {t("searchFilter.shipping.matchEvidence", { amount, capturedAt })}
        </p>
    );
}

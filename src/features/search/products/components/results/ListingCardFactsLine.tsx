import { CircleHelp, House, type LucideIcon, MapPin, Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListingGeography } from "@/data/internal/geography/ListingGeography.ts";
import type {
    ListingShippingSummary,
    PersonalizedShippingSummary,
} from "@/data/internal/shipping/ListingShipping.ts";
import { formatEvidenceDistance } from "@/features/geography/lib/formatGeography.ts";
import { useShippingText } from "@/features/product/shipping/hooks/useShippingText.ts";
import {
    cardDeliveryFact,
    type DeliveryFactKind,
} from "@/features/product/shipping/lib/shippingFacts.ts";
import { cn } from "@/lib/utils.ts";

const DELIVERY_ICONS: Record<DeliveryFactKind, LucideIcon> = {
    delivery: Truck,
    collection: House,
    none: Truck,
    unclear: CircleHelp,
};

const ICON_CLASS = "size-3.5 shrink-0 text-ink-muted";

/**
 * One line under a result card's title (boards "Listing · Delivery line on result cards" and
 * "Search · Location in results"): in a distance search the distance to the provider leads, then
 * a hairline and the strongest known delivery fact. No place names: the chips say where the search
 * is centred. Each part shows only what the response returned; with neither there is no line. It
 * never claims where the object is or that it ships from there.
 */
export function ListingCardFactsLine({
    geography,
    distanceUnit,
    shipping,
    personalShipping,
}: {
    readonly geography?: ListingGeography;
    readonly distanceUnit?: "KILOMETERS" | "MILES";
    readonly shipping?: ListingShippingSummary;
    readonly personalShipping?: PersonalizedShippingSummary;
}) {
    const { t, i18n } = useTranslation();
    const text = useShippingText();

    const evidence =
        geography?.distanceKm !== undefined
            ? formatEvidenceDistance(
                  geography.distanceKm,
                  geography.position?.precision,
                  distanceUnit ?? "KILOMETERS",
                  i18n.language,
              )
            : undefined;
    const distance =
        evidence &&
        (evidence.approximate
            ? t("search.location.card.approximate", { distance: evidence.text })
            : evidence.text);
    const delivery = cardDeliveryFact(shipping, personalShipping, text);
    if (!distance && !delivery) return null;

    let deliveryText = delivery?.text;
    if (delivery?.price) {
        deliveryText = t("product.shipping.card.withPrice", {
            text: delivery.text,
            price: delivery.price,
        });
    }
    const label = [
        distance && t("search.location.card.distanceOnlyLabel", { distance }),
        deliveryText,
    ]
        .filter(Boolean)
        .join(". ");
    const DeliveryIcon = delivery ? DELIVERY_ICONS[delivery.kind] : undefined;

    return (
        <p
            data-testid="listing-card-facts"
            className={cn(
                "flex min-w-0 items-center gap-1.5 text-meta",
                delivery?.kind === "none" ? "text-ink-muted" : "text-ink-secondary",
            )}
        >
            <span className="sr-only">{label}</span>
            <span aria-hidden="true" title={label} className="flex min-w-0 items-center gap-1.5">
                {distance && (
                    <>
                        <MapPin className={ICON_CLASS} strokeWidth={1.8} />
                        <strong className="shrink-0 font-medium whitespace-nowrap text-ink tabular-nums">
                            {distance}
                        </strong>
                    </>
                )}
                {distance && delivery && <span className="mx-1 h-3 w-px shrink-0 bg-line-strong" />}
                {delivery && DeliveryIcon && (
                    <>
                        <DeliveryIcon className={ICON_CLASS} strokeWidth={1.7} />
                        <span className="truncate">
                            {delivery.text}
                            {delivery.price && (
                                <>
                                    <span className="text-ink-muted"> · </span>
                                    <strong className="font-medium text-ink tabular-nums">
                                        {delivery.price}
                                    </strong>
                                </>
                            )}
                        </span>
                    </>
                )}
            </span>
        </p>
    );
}

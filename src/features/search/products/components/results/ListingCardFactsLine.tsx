import { House, type LucideIcon, MapPin, Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListingGeography } from "@/data/internal/geography/ListingGeography.ts";
import type {
    ListingShippingSummary,
    PersonalizedShippingSummary,
} from "@/data/internal/shipping/ListingShipping.ts";
import { formatEvidenceDistance } from "@/features/geography/lib/formatGeography.ts";
import { useShippingText } from "@/hooks/common/useShippingText.ts";
import { cardDeliveryFact, type DeliveryFactKind } from "@/lib/shipping/shippingFacts.ts";
import { observeScrollFade } from "@/lib/ui/scrollFade.ts";
import { cn } from "@/lib/utils.ts";

const DELIVERY_ICONS: Record<DeliveryFactKind, LucideIcon> = {
    delivery: Truck,
    collection: House,
    none: Truck,
};

const ICON_CLASS = "size-3.5 shrink-0 text-ink-muted";

/**
 * The facts line beside a result card's price (boards "Search result card", "Listing ·
 * Delivery line on result cards" and "Search · Location in results"): in a distance search the
 * distance to the provider leads, then a hairline and the strongest known delivery fact, in short
 * wording beside its icon ("Delivery €129", "On request", "Pick-up only"). No place names: the chips say where the search
 * is centred. Each part shows only what the response returned, so a delivery the backend could not
 * decide is left out rather than called unclear (#1505); with neither there is no line. It
 * never claims where the object is or that it ships from there.
 */
export function ListingCardFactsLine({
    geography,
    distanceUnit,
    shipping,
    personalShipping,
    className,
}: {
    readonly geography?: ListingGeography;
    readonly distanceUnit?: "KILOMETERS" | "MILES";
    readonly shipping?: ListingShippingSummary;
    readonly personalShipping?: PersonalizedShippingSummary;
    readonly className?: string;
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
    // Rounded to the location's precision, without "about": the rounding says it already.
    const distance = evidence?.text;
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
                "flex min-w-0 items-center text-meta",
                delivery?.kind === "none" ? "text-ink-muted" : "text-ink-secondary",
                className,
            )}
        >
            {/* The card shows short wording and leans on its icons; screen readers get it in full. */}
            <span className="sr-only">{label}</span>
            {/* Fades out against the price when it overflows, instead of an ellipsis. */}
            <span
                ref={observeScrollFade}
                aria-hidden="true"
                title={label}
                className="flex min-w-0 scroll-fade-x items-center gap-1.5 overflow-hidden whitespace-nowrap [--fade-size:1.75rem]"
            >
                {distance && (
                    <>
                        <MapPin className={ICON_CLASS} strokeWidth={1.8} />
                        <span className="shrink-0 tabular-nums">{distance}</span>
                    </>
                )}
                {distance && delivery && <span className="h-3 w-px shrink-0 bg-line-strong" />}
                {delivery && DeliveryIcon && (
                    <>
                        <DeliveryIcon className={ICON_CLASS} strokeWidth={1.7} />
                        <span className="shrink-0">{delivery.short}</span>
                    </>
                )}
            </span>
        </p>
    );
}

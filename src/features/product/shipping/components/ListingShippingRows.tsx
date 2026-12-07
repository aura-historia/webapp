import { useTranslation } from "react-i18next";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import type {
    ListingShippingDetail,
    PersonalizedShippingDetail,
} from "@/data/internal/shipping/ListingShipping.ts";
import { useShippingText } from "@/hooks/common/useShippingText.ts";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import {
    collectionEligibility,
    eligibilityTone,
    isUndetermined,
    summaryCollectionText,
    summaryDeliveryRow,
} from "@/lib/shipping/shippingFacts.ts";
import { LISTING_SHIPPING_SECTION_ID } from "@/features/product/shipping/components/ListingShippingSection.tsx";
import { cn } from "@/lib/utils.ts";

const ROW_CLASS =
    "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5 border-b border-line-subtle py-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]";
const TERM_CLASS = cn(monoLabelVariants({ size: "label" }), "text-ink-muted");

/**
 * The Delivery and Collection rows under the listing price (board "Listing · Delivery &
 * collection — desktop"). They summarize the section below and link to it; a private assessment
 * shows only once the browser has it.
 */
export function ListingShippingRows({
    shipping,
    personal,
    viewer,
}: {
    readonly shipping?: ListingShippingDetail;
    readonly personal?: PersonalizedShippingDetail;
    readonly viewer: ShippingViewer;
}) {
    const { t } = useTranslation();
    const text = useShippingText();
    const checking = viewer === "checking" && !personal;
    const delivery = summaryDeliveryRow(shipping, personal, text);
    const collection = summaryCollectionText(
        shipping?.terms?.collection,
        collectionEligibility(shipping, personal),
        text,
        isUndetermined(personal?.collection),
    );

    return (
        <dl
            aria-label={t("product.shipping.summary.label")}
            className="flex flex-col border-t border-line-subtle"
        >
            <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{t("product.shipping.summary.delivery")}</dt>
                <dd
                    aria-busy={checking || undefined}
                    className="col-span-2 col-start-1 row-start-2 sm:col-span-1 flex min-w-0 items-baseline gap-2 text-body-sm sm:col-start-2 sm:row-start-1"
                >
                    {checking ? (
                        <>
                            <Skeleton className="h-3 w-44 max-w-full self-center" />
                            <span className="sr-only">{t("product.shipping.checking")}</span>
                        </>
                    ) : (
                        <>
                            <StatusDot
                                tone={eligibilityTone(delivery.eligibility)}
                                size="sm"
                                className="-translate-y-px"
                            />
                            <span className="min-w-0">
                                {delivery.text}
                                {delivery.price && (
                                    <>
                                        <span aria-hidden="true" className="text-ink-muted">
                                            {" · "}
                                        </span>
                                        <strong className="font-semibold tabular-nums">
                                            {delivery.price}
                                        </strong>
                                    </>
                                )}
                            </span>
                        </>
                    )}
                </dd>
                <a
                    href={`#${LISTING_SHIPPING_SECTION_ID}`}
                    className={cn(
                        "col-start-2 row-start-1 inline-flex min-h-6 items-center justify-self-end text-meta text-ink-secondary underline decoration-line-strong underline-offset-3 hover:text-brass-ink sm:col-start-3",
                        "focus-ring",
                    )}
                >
                    {t("product.shipping.summary.details")}
                </a>
            </div>
            <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{t("product.shipping.summary.collection")}</dt>
                <dd className="col-span-2 col-start-1 row-start-2 sm:col-span-1 text-body-sm sm:col-start-2 sm:row-start-1">
                    {collection}
                </dd>
            </div>
        </dl>
    );
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import type {
    ListingShippingDetail,
    PersonalizedShippingDetail,
} from "@/data/internal/shipping/ListingShipping.ts";
import { useShippingText } from "@/hooks/common/useShippingText.ts";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import {
    collectionEligibility,
    isUndetermined,
    summaryCollectionText,
    summaryDeliveryRow,
} from "@/lib/shipping/shippingFacts.ts";
import { ListingShippingDetailsDialog } from "@/features/product/shipping/components/ListingShippingDetailsDialog.tsx";
import { cn } from "@/lib/utils.ts";

/** One row of the ledger under the listing price; the Provider row above it uses it too. */
export const SUMMARY_ROW_CLASS =
    "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5 border-b border-line-subtle py-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]";
export const SUMMARY_TERM_CLASS = cn(monoLabelVariants({ size: "label" }), "text-ink-muted");
/** A row's value without an action: under its term on phones, beside it from `sm`. */
export const SUMMARY_VALUE_CLASS =
    "col-span-2 col-start-1 row-start-2 sm:col-span-1 text-body-sm sm:col-start-2 sm:row-start-1";

/**
 * The Delivery and Collection rows under the listing price (board "Listing · Delivery &
 * collection — desktop"). They summarize delivery and collection; "Details" opens the full
 * assessment and terms in a dialog. A private assessment shows only once the browser has it.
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
    const [detailsOpen, setDetailsOpen] = useState(false);
    const checking = viewer === "checking" && !personal;
    const delivery = summaryDeliveryRow(shipping, personal, text);
    const collection = summaryCollectionText(
        shipping?.terms?.collection,
        collectionEligibility(shipping, personal),
        text,
        isUndetermined(personal?.collection),
    );

    return (
        <>
            <dl
                aria-label={t("product.shipping.summary.label")}
                className="flex flex-col border-t border-line-subtle"
            >
                <div className={SUMMARY_ROW_CLASS}>
                    <dt className={SUMMARY_TERM_CLASS}>{t("product.shipping.summary.delivery")}</dt>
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
                            <span className="min-w-0">
                                {delivery.text}
                                {delivery.price && (
                                    <>
                                        {/* Spaces stay outside the hidden dot so the parts are read apart. */}{" "}
                                        <span aria-hidden="true" className="text-ink-muted">
                                            ·
                                        </span>
                                        <span className="sr-only">,</span>{" "}
                                        <strong className="font-semibold tabular-nums">
                                            {delivery.price}
                                        </strong>
                                    </>
                                )}
                            </span>
                        )}
                    </dd>
                    <dd className="col-start-2 row-start-1 justify-self-end sm:col-start-3">
                        <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={() => setDetailsOpen(true)}
                            className={cn(
                                // A 44px target on touch screens without moving the row's text.
                                "inline-flex min-h-6 cursor-pointer items-center text-meta text-ink-secondary underline decoration-line-strong underline-offset-3 hover:text-brass-ink pointer-coarse:-my-2.5 pointer-coarse:min-h-11",
                                "focus-ring",
                            )}
                        >
                            {t("product.shipping.summary.details")}
                        </button>
                    </dd>
                </div>
                <div className={SUMMARY_ROW_CLASS}>
                    <dt className={SUMMARY_TERM_CLASS}>
                        {t("product.shipping.summary.collection")}
                    </dt>
                    <dd className={SUMMARY_VALUE_CLASS}>{collection}</dd>
                </div>
            </dl>
            <ListingShippingDetailsDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                shipping={shipping}
                personal={personal}
                viewer={viewer}
            />
        </>
    );
}

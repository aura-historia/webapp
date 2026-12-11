import { ListingShippingDisclosure } from "@/components/common/ListingShippingDisclosure.tsx";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import { SearchResultCard } from "@/features/search/products/components/results/SearchResultCard.tsx";
import { SearchResultCardSkeleton } from "@/features/search/products/components/results/SearchResultPlaceholders.tsx";
import {
    type PreviewGeography,
    SearchFilterPreviewError,
    useSearchFilterPreviewProducts,
} from "@/features/saved-searches/api/useSearchFilterPreviewProducts.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import { cn } from "@/lib/utils.ts";

type Props = {
    readonly search: SearchFilterArguments;
    /**
     * The geography the preview sends: the save's, `waiting` while its starting point cannot be
     * used, `unsupported` for a kept predicate the app cannot send.
     */
    readonly preview?: PreviewGeography | "waiting" | "unsupported";
    /**
     * The delivery predicate the preview sends; `unsupported` for a kept predicate the app cannot
     * send, which holds the preview back.
     */
    readonly shipping?: ShippingSearch | "unsupported";
    /** Shown instead of the generic empty note when nothing matches. */
    readonly emptyNote?: ReactNode;
};

const PREVIEW_GRID_CLASS = "grid grid-cols-2 gap-x-3 result-card-gap-5 sm:gap-x-4";
const PREVIEW_NOTE_CLASS =
    "rounded-panel bg-surface px-5 py-6 text-body-sm text-ink-secondary shadow-ring";

/**
 * Up to four listings a search filter matches now (the wizard's confirm step and the first search
 * filter step of registration). Saving never waits for it: errors only explain themselves.
 */
export function SearchFilterPreviewResults({
    search,
    preview: previewGeography,
    shipping,
    emptyNote,
}: Props) {
    const { t } = useTranslation();
    const shippingBlocked = shipping === "unsupported";
    const previewBlocked =
        previewGeography === "waiting" || previewGeography === "unsupported" || shippingBlocked;
    const shippingPredicate = typeof shipping === "object" ? shipping : undefined;
    const preview = useSearchFilterPreviewProducts(
        search,
        !previewBlocked,
        typeof previewGeography === "object" ? previewGeography : undefined,
        shippingPredicate,
    );

    let blockedKey = "searchFilter.location.previewUnsupported";
    if (previewGeography === "waiting") blockedKey = "searchFilter.location.previewWaiting";
    else if (shippingBlocked) blockedKey = "searchFilter.shipping.previewUnsupported";

    let content: ReactNode;
    if (previewBlocked) {
        content = <p className={PREVIEW_NOTE_CLASS}>{t(blockedKey)}</p>;
    } else if (preview.isPending) {
        content = (
            <output className={PREVIEW_GRID_CLASS} aria-busy="true">
                <SearchResultCardSkeleton />
                <SearchResultCardSkeleton />
            </output>
        );
    } else if (preview.error) {
        // Saving must never be blocked by a failed preview: a transient classifier outage gets
        // its own reassuring copy, a restricted field reuses the same message the save request
        // would show, and anything else falls back to the generic preview error.
        let message = t("searchFilters.preview.error");
        if (preview.error instanceof SearchFilterPreviewError) {
            message =
                preview.error.code === "SEARCH_FILTER_TEMPORARILY_UNAVAILABLE"
                    ? t("searchFilters.preview.unavailable")
                    : preview.error.message;
        }
        content = <output className={cn(PREVIEW_NOTE_CLASS, "block")}>{message}</output>;
    } else if (preview.data?.items.length) {
        content = (
            <>
                <div className={PREVIEW_GRID_CLASS} data-result-card-grid>
                    {preview.data.items.map((product) => (
                        <SearchResultCard key={product.productListingId} product={product} />
                    ))}
                </div>
                <ListingShippingDisclosure listings={preview.data.items} />
            </>
        );
    } else {
        content = emptyNote ?? (
            <p className={PREVIEW_NOTE_CLASS}>{t("searchFilters.preview.empty")}</p>
        );
    }
    const showMoreMayMatchHint =
        !previewBlocked &&
        !preview.isPending &&
        !preview.error &&
        !!preview.data?.candidateLimitReached &&
        preview.data.items.length < 4;

    return (
        <>
            {content}
            {shippingPredicate && !previewBlocked && (
                <p className="text-meta text-ink-muted">{t("searchFilter.shipping.previewNote")}</p>
            )}
            {showMoreMayMatchHint && (
                <p className="text-meta text-ink-muted">
                    {t("searchFilters.preview.moreMayMatch")}
                </p>
            )}
        </>
    );
}

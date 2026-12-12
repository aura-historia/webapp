import { Link } from "@tanstack/react-router";
import { Bookmark, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { parseLanguage } from "@/data/internal/common/Language.ts";
import type { ProductListingDetail } from "@/data/internal/product/ProductListingDetail.ts";
import { ListingStatusPill } from "@/features/product/detail/components/ListingStatusPill.tsx";
import { ListingTranslationNote } from "@/features/product/detail/components/ListingTranslationNote.tsx";
import { translationNoteKind } from "@/features/product/detail/lib/translationNote.ts";
import { ProductImageGallery } from "@/features/product/detail/components/ProductImageGallery.tsx";
import { ProductSharer } from "@/features/product/detail/components/ProductSharer.tsx";
import { ProductTitle } from "@/features/product/detail/components/ProductTitle.tsx";
import {
    ProviderLink,
    usePriceDisplay,
    useWatchToggle,
} from "@/features/product/detail/components/ProductListingActions.tsx";
import { NonPartnerNotice } from "@/features/provider-status/components/NonPartnerNotice.tsx";
import { PartnerBadge } from "@/features/provider-status/components/PartnerBadge.tsx";
import { ContentNoticeReportLink } from "@/features/content-notice/components/ContentNoticeReportLink.tsx";
import { contentNoticeSearchForListing } from "@/features/content-notice/lib/contentNoticeSearch.ts";
import { useWatchlistNotificationMutation } from "@/features/watchlist/api/useWatchlistNotificationMutation.ts";
import { ListingShippingRows } from "@/features/product/shipping/components/ListingShippingRows.tsx";
import { ListingProviderLocationRow } from "@/features/product/detail/components/ListingProviderLocationRow.tsx";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import { cn } from "@/lib/utils.ts";
import { ToggleBellIcon } from "@/components/common/ToggleBellIcon.tsx";

const PILL_BUTTON_CLASS = cn(
    "inline-flex h-13 w-full items-center justify-center gap-2.5 rounded-pill text-button",
    "focus-ring",
);
const MONO_LABEL_CLASS = "font-mono text-label text-ink-muted uppercase";

export function ProductInfo({
    product,
    loadedAt,
    shippingViewer = "checking",
}: {
    readonly product: ProductListingDetail;
    /** When the page's data was loaded (route loader), to tell how old the listing is. */
    readonly loadedAt?: number;
    /** Whose delivery assessment the page can show; see `useShippingViewer`. */
    readonly shippingViewer?: ShippingViewer;
}) {
    const { t, i18n } = useTranslation();
    const translationNote = translationNoteKind(product, parseLanguage(i18n.language), loadedAt);
    const noticeSearch = product.productListingTitleSlugId
        ? contentNoticeSearchForListing(product.productListingTitleSlugId)
        : {};
    const {
        watching,
        notifications,
        label: watchLabel,
        toggle: toggleWatch,
    } = useWatchToggle(product);
    const notificationMutation = useWatchlistNotificationMutation(product.productListingId);
    const price = usePriceDisplay(product);
    const isWithdrawn = product.lifecycle === "WITHDRAWN";
    const searchFilter = product.userState?.searchFilter;
    const matchedFilterId = searchFilter?.matched ? searchFilter.userSearchFilterId : undefined;
    const title = product.title ?? t("product.untitled");
    const showSensitiveContent =
        product.userState?.contentVisibility?.showUnassessedOrSensitiveContent ?? false;

    return (
        <section className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
            <ProductImageGallery
                images={product.images}
                productId={product.productListingId}
                title={title}
                showSensitiveContent={showSensitiveContent}
            />

            <div className="flex min-w-0 flex-col gap-7">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                        <ListingStatusPill
                            availability={product.availability}
                            lifecycle={product.lifecycle}
                        />
                        {product.auction?.name?.text && (
                            <span className="font-mono text-legend text-ink-muted uppercase">
                                {product.auction.name.text}
                            </span>
                        )}
                        {product.lot?.lotNumber && (
                            <span className="font-mono text-legend text-ink uppercase">
                                {t("product.auction.lotNumber", {
                                    lotNumber: product.lot.lotNumber,
                                })}
                            </span>
                        )}
                    </div>
                    <div className="flex shrink-0 gap-1 max-sm:gap-2">
                        {watching && (
                            <button
                                type="button"
                                aria-pressed={notifications}
                                aria-label={t("product.watchlistNotifications")}
                                disabled={notificationMutation.isPending}
                                onClick={() => notificationMutation.mutate(!notifications)}
                                className={cn(
                                    "inline-flex size-11 cursor-pointer items-center justify-center rounded-pill transition-colors duration-200 ease-out motion-reduce:transition-none",
                                    notifications
                                        ? "bg-oxblood text-on-oxblood"
                                        : "text-ink hover:bg-surface-sunken max-sm:shadow-[inset_0_0_0_1px_var(--color-line-strong)]",
                                    "focus-ring",
                                )}
                            >
                                <ToggleBellIcon
                                    key={product.productListingId}
                                    on={notifications}
                                    className="size-[18px]"
                                    strokeWidth={1.7}
                                />
                            </button>
                        )}
                        <ProductSharer title={title} className="max-sm:hidden" />
                        <ProductSharer title={title} variant="outline" className="sm:hidden" />
                    </div>
                </div>

                <div className="flex flex-col gap-3.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <Link
                            to="/$lng/providers/$shopSlugId"
                            params={(current) => ({
                                ...current,
                                shopSlugId: product.source.slugId,
                            })}
                            from="/$lng"
                            className={cn(
                                "inline-flex min-h-6 font-mono text-kicker text-ink-muted uppercase hover:text-brass-ink",
                                "focus-ring",
                            )}
                        >
                            {product.source.name}
                        </Link>
                        {product.source.partner && <PartnerBadge size="md" />}
                    </div>
                    <ProductTitle
                        title={title}
                        lang={product.title ? product.titleLanguage : undefined}
                    />
                    {translationNote && product.title && product.titleLanguage && (
                        <ListingTranslationNote
                            kind={translationNote}
                            titleLanguage={product.titleLanguage}
                        />
                    )}
                </div>

                {!product.source.partner && (
                    <NonPartnerNotice
                        scope="listing"
                        providerName={product.source.name}
                        sourceUrl={product.url}
                        noticeSearch={noticeSearch}
                        translated={product.translated}
                    />
                )}

                {matchedFilterId && (
                    <Link
                        to="/$lng/me/search-filter/$filterId"
                        params={(current) => ({ ...current, filterId: matchedFilterId })}
                        from="/$lng"
                        className={cn(
                            "group flex items-center gap-3 rounded-lg bg-surface-sunken px-3.5 py-3 text-body-sm text-ink-secondary",
                            "focus-ring",
                        )}
                    >
                        <span
                            aria-hidden="true"
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-pill bg-oxblood text-on-oxblood"
                        >
                            <Bookmark className="size-3.5 fill-current" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 flex-1">
                            {t("product.searchFilter.matchedBy")}:{" "}
                            <strong className="font-semibold text-ink underline decoration-line-strong underline-offset-3 group-hover:text-brass-ink">
                                {searchFilter?.userSearchFilterName}
                            </strong>
                        </span>
                        <ChevronRight
                            aria-hidden="true"
                            className="size-4 shrink-0 text-ink-muted"
                            strokeWidth={1.8}
                        />
                    </Link>
                )}

                <div className="flex flex-col gap-5 border-t border-line pt-6">
                    <div className="flex flex-col gap-2">
                        {price.primaryIsEstimate && (
                            <span className={MONO_LABEL_CLASS}>{t("product.estimate.label")}</span>
                        )}
                        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5">
                            <span
                                data-testid="product-price"
                                className={cn(
                                    "font-serif leading-none font-normal tracking-[-0.02em]",
                                    price.unknown ? "text-ink-muted" : "text-ink",
                                    price.unknown || price.primary.length > 14
                                        ? "text-title-md"
                                        : "text-title-lg",
                                )}
                            >
                                {price.primary}
                            </span>
                            {product.priceValuation === "SALE_OBSERVATION" && (
                                <span className="rounded-sm bg-surface-sunken px-2 py-1 font-mono text-legend text-ink-secondary uppercase">
                                    {t("product.saleObservationPrice")}
                                </span>
                            )}
                        </div>
                    </div>
                    {price.estimate && (
                        <div className="flex items-baseline justify-between gap-3 border-y border-line-subtle py-3">
                            <span className={MONO_LABEL_CLASS}>{t("product.estimate.label")}</span>
                            <span className="font-serif text-object-title text-ink">
                                {price.estimate}
                            </span>
                        </div>
                    )}
                    {/* The Provider row joins the delivery rows below it; empty, it takes no gap. */}
                    <div className="flex flex-col empty:hidden">
                        <ListingProviderLocationRow
                            geography={product.geography}
                            last={isWithdrawn}
                        />
                        {!isWithdrawn && (
                            <ListingShippingRows
                                shipping={product.shipping}
                                personal={
                                    shippingViewer === "assessed"
                                        ? product.userState?.shipping
                                        : undefined
                                }
                                viewer={shippingViewer}
                            />
                        )}
                    </div>
                    <div className="flex flex-col gap-2.5">
                        <ProviderLink
                            product={product}
                            className={cn(PILL_BUTTON_CLASS, "bg-ink text-surface")}
                        />
                        <button
                            type="button"
                            aria-pressed={watching}
                            onClick={toggleWatch}
                            className={cn(
                                PILL_BUTTON_CLASS,
                                "cursor-pointer text-ink",
                                watching
                                    ? "bg-surface-sunken"
                                    : "shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-surface-sunken",
                            )}
                        >
                            <Bookmark
                                aria-hidden="true"
                                strokeWidth={1.8}
                                className={cn("size-4", watching && "fill-current")}
                            />
                            {watchLabel}
                        </button>
                    </div>
                    {product.productListingTitleSlugId && (
                        <ContentNoticeReportLink
                            kind="listing"
                            search={noticeSearch}
                            className="-mt-2 self-center"
                        />
                    )}
                    {isWithdrawn && (
                        <p className="text-meta text-ink-muted">{t("product.withdrawnHint")}</p>
                    )}
                </div>
            </div>
        </section>
    );
}

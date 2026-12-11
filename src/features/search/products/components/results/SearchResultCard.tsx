import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Bookmark } from "lucide-react";
import { memo, useCallback, useId } from "react";
import { useTranslation } from "react-i18next";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import type { ListingAvailability } from "@/data/internal/product/ProductListingDomain.ts";
import type { ProductListing } from "@/data/internal/product/ProductListing.ts";
import { useMarkNotificationsSeen } from "@/features/notification-center/api/useMarkNotificationsSeen.ts";
import { getListingStatusLabelKey } from "@/features/product/catalog/components/badges/ListingStatusBadge.tsx";
import { ProductListingLink } from "@/features/product/catalog/components/ProductListingLink.tsx";
import { SearchResultMedia } from "@/features/search/products/components/results/SearchResultMedia.tsx";
import { useListingWatchlistState } from "@/features/watchlist/api/watchlistMutationState.ts";
import { PartnerBadge } from "@/features/provider-status/components/PartnerBadge.tsx";
import { useWatchlistMutation } from "@/features/watchlist/api/useWatchlistMutation.ts";
import { useWatchlistNotificationMutation } from "@/features/watchlist/api/useWatchlistNotificationMutation.ts";
import { outboundLinkRel } from "@/lib/ui/outboundLinkRel.ts";
import { cn } from "@/lib/utils.ts";
import { ToggleBellIcon } from "@/components/common/ToggleBellIcon.tsx";
import { ListingCardFactsLine } from "@/features/search/products/components/results/ListingCardFactsLine.tsx";
import { StatusDot, type StatusTone } from "@/components/ui/status-mark.tsx";

const IMAGE_BUTTON_CLASS = cn(
    "inline-flex size-9 cursor-pointer items-center justify-center rounded-pill disabled:cursor-default",
    "focus-ring",
);
const BADGE_CLASS =
    "absolute top-2.5 left-2.5 z-10 rounded-sm bg-oxblood px-[7px] py-1 font-mono text-tag text-on-oxblood uppercase";

/** Reserved listings get a brass dot; listings that cannot be bought get a hollow one. */
const RESERVED: readonly (ListingAvailability | null)[] = ["RESERVED"];
const GONE: readonly (ListingAvailability | null)[] = [
    "UNAVAILABLE",
    "OUT_OF_STOCK",
    "SOLD_OUT",
    "UNKNOWN",
    null,
];

type ResultStatusTone = "available" | "reserved" | "gone";

const STATUS_DOT: Record<ResultStatusTone, StatusTone> = {
    available: "ink",
    reserved: "brassFill",
    gone: "hollow",
};

function statusTone(product: ProductListing): ResultStatusTone {
    if (product.lifecycle === "WITHDRAWN" || GONE.includes(product.availability)) return "gone";
    if (RESERVED.includes(product.availability)) return "reserved";
    return "available";
}

function SearchResultCardComponent({
    product,
    distanceUnit,
}: {
    readonly product: ProductListing;
    /** The unit of the distance search the card is shown in. */
    readonly distanceUnit?: "KILOMETERS" | "MILES";
}) {
    const { t } = useTranslation();
    const titleId = useId();
    const unseenNotificationIds = product.userState?.notification?.unseenNotificationIds ?? [];
    const hasUnseenNotification = unseenNotificationIds.length > 0;
    const markSeen = useMarkNotificationsSeen();
    const searchFilterData = product.userState?.searchFilter;
    const matchedFilterId = searchFilterData?.matched
        ? searchFilterData.userSearchFilterId
        : undefined;
    const isWithdrawn = product.lifecycle === "WITHDRAWN";
    const merchantUrl = product.viewLink?.url.href ?? product.url?.href;
    const showSensitiveContent =
        product.userState?.contentVisibility?.showUnassessedOrSensitiveContent ?? false;
    const { watching, notifications } = useListingWatchlistState(
        product.productListingId,
        product.userState?.watchlist,
    );
    const watchlistMutation = useWatchlistMutation(product.productListingId);
    const notificationMutation = useWatchlistNotificationMutation(product.productListingId);
    const tone = statusTone(product);
    const title = product.title ?? t("product.untitled");
    const provider = product.source.name;
    const price =
        product.formattedPrice ??
        (product.price?.type === "ON_REQUEST"
            ? t("product.history.values.onRequest")
            : t("product.unknownPrice"));

    const handleProductClick = useCallback(() => {
        if (unseenNotificationIds.length > 0) markSeen.mutate(unseenNotificationIds);
    }, [unseenNotificationIds, markSeen.mutate]);

    return (
        <article className="@container flex h-full min-w-0 flex-col gap-3 text-ink">
            <div
                className={cn(
                    "relative aspect-square overflow-hidden rounded-md bg-image-ground",
                    (hasUnseenNotification || matchedFilterId) && "shadow-selected",
                )}
            >
                <SearchResultMedia
                    image={product.image}
                    productListingTitleSlugId={product.productListingTitleSlugId}
                    showSensitiveContent={showSensitiveContent}
                    onProductClick={handleProductClick}
                />

                {hasUnseenNotification && (
                    <span data-testid="unseen-notification-badge" className={BADGE_CLASS}>
                        {t("product.unseenNotification")}
                    </span>
                )}
                {!hasUnseenNotification && matchedFilterId && (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Link
                                to="/$lng/me/search-filter/$filterId"
                                params={(current) => ({ ...current, filterId: matchedFilterId })}
                                from="/$lng"
                                className={cn(BADGE_CLASS, "focus-ring")}
                            >
                                {t("product.searchFilter.matchedBadge")}
                            </Link>
                        </TooltipTrigger>
                        {searchFilterData?.userSearchFilterName && (
                            <TooltipContent className="max-w-64">
                                {searchFilterData.userSearchFilterName}
                            </TooltipContent>
                        )}
                    </Tooltip>
                )}

                <div className="absolute top-1.5 right-1.5 z-10 flex gap-1">
                    {watching && (
                        <button
                            type="button"
                            aria-pressed={notifications}
                            aria-label={t("product.watchlistNotifications")}
                            aria-describedby={titleId}
                            disabled={notificationMutation.isPending}
                            onClick={() => notificationMutation.mutate(!notifications)}
                            className={cn(IMAGE_BUTTON_CLASS, "bg-chip-on-image text-ink")}
                        >
                            <ToggleBellIcon on={notifications} className="size-4" />
                        </button>
                    )}
                    <button
                        type="button"
                        aria-pressed={watching}
                        aria-label={t("product.watchlistToggle")}
                        aria-describedby={titleId}
                        onClick={() => {
                            if (watchlistMutation.isPending) return;
                            watchlistMutation.mutate(
                                watching ? "deleteFromWatchlist" : "addToWatchlist",
                            );
                        }}
                        className={cn(
                            IMAGE_BUTTON_CLASS,
                            watching ? "bg-oxblood text-on-oxblood" : "bg-chip-on-image text-ink",
                        )}
                    >
                        <Bookmark
                            aria-hidden="true"
                            strokeWidth={1.8}
                            className={cn("size-4", watching && "fill-current")}
                        />
                    </button>
                </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex min-w-0 items-center gap-2">
                    <Link
                        to="/$lng/shops/$shopSlugId"
                        params={(current) => ({ ...current, shopSlugId: product.source.slugId })}
                        from="/$lng"
                        title={provider}
                        className={cn(
                            "inline-flex min-h-5 min-w-0 max-w-full font-mono text-legend text-ink-muted uppercase hover:text-brass-ink",
                            "focus-ring",
                        )}
                    >
                        <span className="truncate">{provider}</span>
                    </Link>
                    {product.source.partner && <PartnerBadge size="sm" />}
                </div>
                <ProductListingLink
                    productListingTitleSlugId={product.productListingTitleSlugId}
                    onClick={handleProductClick}
                    className={cn("group rounded-xs", "focus-ring")}
                >
                    <h3
                        id={titleId}
                        className="line-clamp-2 font-serif text-object-title-sm font-normal group-hover:underline group-hover:underline-offset-3"
                    >
                        {title}
                    </h3>
                </ProductListingLink>
                <div className="mt-0.5 flex flex-col-reverse items-start gap-1 @min-[13rem]:flex-row @min-[13rem]:flex-wrap @min-[13rem]:items-baseline @min-[13rem]:justify-between @min-[13rem]:gap-2.5">
                    <span
                        className={cn(
                            "inline-flex items-center gap-1.5 text-meta",
                            tone === "gone" ? "text-ink-muted" : "text-ink-secondary",
                        )}
                    >
                        <StatusDot tone={STATUS_DOT[tone]} size="sm" />
                        {t(getListingStatusLabelKey(product.availability, product.lifecycle))}
                    </span>
                    <span className="flex flex-col items-start @min-[13rem]:items-end">
                        {/* A range may wrap after its dash rather than overflow a narrow card. */}
                        <strong
                            className={cn(
                                "text-body-sm font-semibold @min-[13rem]:text-price",
                                product.price?.type === "RANGE"
                                    ? "text-balance @min-[13rem]:text-right"
                                    : "whitespace-nowrap",
                            )}
                        >
                            {price}
                        </strong>
                        {product.priceValuation === "SALE_OBSERVATION" && (
                            <span className="font-mono text-tag text-ink-muted uppercase">
                                {t("product.saleObservationPrice")}
                            </span>
                        )}
                    </span>
                </div>
                {/* After availability and price, so those stay level across cards with and without it. */}
                {!isWithdrawn && (
                    <ListingCardFactsLine
                        geography={product.geography}
                        distanceUnit={distanceUnit}
                        shipping={product.shipping}
                        personalShipping={product.userState?.shipping}
                    />
                )}
            </div>

            <div className="mt-auto flex border-t border-line-subtle">
                <ProductListingLink
                    productListingTitleSlugId={product.productListingTitleSlugId}
                    onClick={handleProductClick}
                    className={cn(
                        "hidden min-h-11 flex-1 items-center text-meta font-medium hover:text-brass-ink @min-[13rem]:inline-flex",
                        "focus-ring",
                    )}
                >
                    {t("product.details")}
                </ProductListingLink>
                {!isWithdrawn && merchantUrl ? (
                    <a
                        href={merchantUrl}
                        target="_blank"
                        rel={outboundLinkRel(product.viewLink?.affiliate ?? false)}
                        className={cn(
                            "inline-flex min-h-11 flex-1 items-center gap-1.5 text-meta font-medium hover:text-brass-ink @min-[13rem]:flex-none @min-[13rem]:justify-end",
                            "focus-ring",
                        )}
                    >
                        {t("product.toMerchant")}
                        <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                    </a>
                ) : (
                    <span
                        aria-disabled="true"
                        className="inline-flex min-h-11 flex-1 items-center gap-1.5 text-meta font-medium text-ink-muted opacity-35 @min-[13rem]:flex-none @min-[13rem]:justify-end"
                    >
                        {t("product.toMerchant")}
                        <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                    </span>
                )}
            </div>
        </article>
    );
}

export const SearchResultCard = memo(SearchResultCardComponent);

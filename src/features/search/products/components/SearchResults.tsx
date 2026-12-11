import { ListingShippingDisclosure } from "@/components/common/ListingShippingDisclosure.tsx";
import { SearchX, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ListLoaderRow } from "@/components/common/ListLoaderRow.tsx";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import type { SearchResultData } from "@/data/internal/search/SearchResultData.ts";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { SaveSearchButton } from "@/features/saved-searches/components/SaveSearchButton.tsx";
import { SearchResultCard } from "@/features/search/products/components/results/SearchResultCard.tsx";
import { SearchResultCardSkeleton } from "@/features/search/products/components/results/SearchResultPlaceholders.tsx";
import { useSearch } from "@/features/search/products/hooks/useSearch.ts";
import {
    GeographySearchError,
    ShippingSearchError,
} from "@/features/search/products/lib/searchErrors.ts";
import type { SearchOrigin } from "@/features/search/products/hooks/useSearchOrigin.ts";
import { formatGeographicDistance } from "@/features/geography/lib/formatGeography.ts";
import { parseSearchDistance, type SearchLocation } from "@/data/internal/search/SearchLocation.ts";
import { Button } from "@/components/ui/button.tsx";
import { useInfiniteScroll } from "@/hooks/common/useInfiniteScroll.ts";
import { ErrorState, StatePanel } from "@/components/common/StatePanel.tsx";

type SearchResultsProps = {
    readonly searchFilters: SearchFilterArguments;
    /** The resolved starting point of a distance search. */
    readonly origin?: SearchOrigin;
    readonly onTotalChange?: (total?: number) => void;
    readonly onResetFilters: () => void;
    /** Applies a changed search, for the distance search's empty-state actions. */
    readonly onChangeFilters?: (next: SearchFilterArguments) => void;
};

const NO_ORIGIN: SearchOrigin = { status: "none" };
const SKELETON_IDS = ["s1", "s2", "s3", "s4", "s5", "s6"] as const;

/** Two columns on phones and tablets, three once the results column is wide enough. */
export const RESULT_GRID_CLASS =
    "grid grid-cols-2 gap-x-3 sm:gap-x-6 result-card-gap-7 sm:result-card-gap-10 min-[1180px]:grid-cols-3";

export function SearchResults({
    searchFilters,
    origin = NO_ORIGIN,
    onTotalChange,
    onResetFilters,
    onChangeFilters,
}: SearchResultsProps) {
    const { t, i18n } = useTranslation();
    const {
        data,
        isPending,
        error,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        refetch,
    } = useSearch(searchFilters, origin);
    const sentinelRef = useInfiniteScroll({
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        fetchNextPage,
    });
    const distanceLocation =
        searchFilters.location?.kind === "DISTANCE" && origin.status === "ready"
            ? searchFilters.location
            : undefined;
    const changeLocation = (location: SearchLocation | undefined) =>
        onChangeFilters?.({ ...searchFilters, location });
    const removeShipping = () => onChangeFilters?.({ ...searchFilters, shipping: undefined });

    const allProducts = data?.pages.flatMap((page: SearchResultData) => page.products) ?? [];
    const totalProducts = data?.pages[0]?.total;
    const allLoaded = allProducts.length > 0 && !hasNextPage;

    useEffect(() => {
        onTotalChange?.(totalProducts);
    }, [totalProducts, onTotalChange]);

    if (isPending) {
        return (
            <div className={RESULT_GRID_CLASS} aria-busy="true">
                <span className="sr-only">{t("search.messages.loading")}</span>
                {SKELETON_IDS.map((id) => (
                    <SearchResultCardSkeleton key={id} />
                ))}
            </div>
        );
    }

    if (error instanceof GeographySearchError) {
        return (
            <StatePanel
                icon={TriangleAlert}
                alert
                title={
                    <Trans
                        i18nKey="search.location.rejected.headline"
                        components={HEADLINE_COMPONENTS}
                    />
                }
                description={t("search.location.rejected.description")}
            >
                <Button variant="secondary" onClick={() => changeLocation(undefined)}>
                    {t("search.location.reset")}
                </Button>
            </StatePanel>
        );
    }

    if (error instanceof ShippingSearchError) {
        return (
            <StatePanel
                icon={TriangleAlert}
                alert
                title={
                    <Trans
                        i18nKey="search.shipping.rejected.headline"
                        components={HEADLINE_COMPONENTS}
                    />
                }
                description={t("search.shipping.rejected.description")}
            >
                <Button variant="secondary" onClick={removeShipping}>
                    {t("search.shipping.reset")}
                </Button>
            </StatePanel>
        );
    }

    if (error) {
        console.error(error);
        return (
            <ErrorState
                title={
                    <Trans
                        i18nKey="search.messages.error.headline"
                        components={HEADLINE_COMPONENTS}
                    />
                }
                description={t("search.messages.error.description")}
                onRetry={() => refetch()}
            />
        );
    }

    if (allProducts.length === 0 && hasNextPage) {
        return <div ref={sentinelRef} aria-hidden className="h-px w-full" />;
    }

    if (allProducts.length === 0 && distanceLocation && origin.status === "ready") {
        const distance = formatGeographicDistance(distanceLocation.radius, i18n.language, t);
        const wider = parseSearchDistance(
            distanceLocation.radius.amount * 2,
            distanceLocation.radius.unit,
        );
        return (
            <StatePanel
                icon={SearchX}
                title={
                    <Trans
                        i18nKey="search.location.noResults.headline"
                        values={{ distance }}
                        components={HEADLINE_COMPONENTS}
                    />
                }
                description={t("search.location.noResults.description", {
                    distance,
                    origin: origin.label,
                })}
            >
                {wider && (
                    <Button
                        onClick={() => changeLocation({ ...distanceLocation, radius: wider })}
                        variant="secondary"
                    >
                        {t("search.location.noResults.widen", {
                            distance: formatGeographicDistance(wider, i18n.language, t),
                        })}
                    </Button>
                )}
                <Button onClick={() => changeLocation(undefined)} variant="secondary">
                    {t("search.location.noResults.removeDistance")}
                </Button>
            </StatePanel>
        );
    }

    if (allProducts.length === 0) {
        return (
            <EmptyResults
                searchFilters={searchFilters}
                onResetFilters={onResetFilters}
                onRemoveShipping={removeShipping}
            />
        );
    }

    return (
        <div>
            <div className={RESULT_GRID_CLASS} data-result-card-grid>
                {allProducts.map((product) => (
                    <SearchResultCard
                        key={product.productListingId}
                        product={product}
                        distanceUnit={distanceLocation?.radius.unit}
                    />
                ))}
            </div>
            <ListingShippingDisclosure listings={allProducts} className="mt-6" />

            {(isFetchingNextPage || allLoaded) && (
                <ListLoaderRow
                    isFetchingNextPage={isFetchingNextPage}
                    totalCount={totalProducts}
                    progress={
                        totalProducts == null
                            ? undefined
                            : t("search.messages.loadedOf", {
                                  loaded: allProducts.length.toLocaleString(i18n.language),
                                  total: totalProducts.toLocaleString(i18n.language),
                              })
                    }
                />
            )}

            {hasNextPage && <div ref={sentinelRef} aria-hidden className="h-px w-full" />}
        </div>
    );
}

/**
 * No results. With a delivery filter it says that missing listings do not prove a provider does
 * not deliver (many publish no terms) and offers to remove that filter.
 */
function EmptyResults({
    searchFilters,
    onResetFilters,
    onRemoveShipping,
}: {
    readonly searchFilters: SearchFilterArguments;
    readonly onResetFilters: () => void;
    readonly onRemoveShipping: () => void;
}) {
    const { t } = useTranslation();
    const shipping = searchFilters.shipping !== undefined;
    return (
        <StatePanel
            icon={SearchX}
            title={
                <Trans
                    i18nKey={
                        shipping
                            ? "search.shipping.noResults.headline"
                            : "search.messages.noResults.headline"
                    }
                    components={HEADLINE_COMPONENTS}
                />
            }
            description={
                shipping
                    ? t("search.shipping.noResults.description")
                    : `${t("search.messages.noResults.description")} ${t("search.messages.noResults.saveHint")}`
            }
        >
            <Button onClick={shipping ? onRemoveShipping : onResetFilters} variant="secondary">
                {shipping ? t("search.shipping.noResults.remove") : t("search.resetAllFilters")}
            </Button>
            <SaveSearchButton searchArgs={searchFilters} size="md" />
        </StatePanel>
    );
}

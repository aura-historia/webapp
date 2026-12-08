import { Link } from "@tanstack/react-router";
import { SearchX } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { ListLoaderRow } from "@/components/common/ListLoaderRow.tsx";
import type { ShopSearchFilterArguments } from "@/data/internal/search/ShopSearchFilterArguments.ts";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { RESULT_GRID_CLASS } from "@/features/search/products/components/SearchResults.tsx";
import { useShopSearch } from "@/features/search/shops/api/useShopSearch.ts";
import {
    ShopResultCard,
    ShopResultCardSkeleton,
} from "@/features/search/shops/components/ShopResultCard.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { useInfiniteScroll } from "@/hooks/common/useInfiniteScroll.ts";
import { ErrorState, StatePanel } from "@/components/common/StatePanel.tsx";

const SKELETON_IDS = ["s1", "s2", "s3", "s4", "s5", "s6"] as const;

const TEXT_BUTTON_CLASS =
    "inline-flex min-h-11 cursor-pointer items-center text-body-sm font-medium text-ink underline decoration-line-strong underline-offset-3 hover:text-brass-ink focus-ring";

type ShopSearchResultsProps = {
    readonly searchFilters: ShopSearchFilterArguments;
};

/**
 * The Providers tab results: the same grid, states and list foot as the object results. The
 * provider search API returns no total, so the foot never shows a count.
 */
export function ShopSearchResults({ searchFilters }: ShopSearchResultsProps) {
    const { t } = useTranslation();
    const query = searchFilters.q.trim();
    const {
        data,
        isPending,
        error,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        refetch,
    } = useShopSearch(searchFilters);
    const sentinelRef = useInfiniteScroll({
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        fetchNextPage,
    });

    const allSources = data?.pages.flatMap((page) => page.sources) ?? [];
    const allLoaded = allSources.length > 0 && !hasNextPage;

    if (isPending) {
        return (
            <output className={RESULT_GRID_CLASS} aria-busy="true">
                <span className="sr-only">{t("search.providers.loading")}</span>
                {SKELETON_IDS.map((id) => (
                    <ShopResultCardSkeleton key={id} />
                ))}
            </output>
        );
    }

    if (error && allSources.length === 0) {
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

    if (allSources.length === 0 && hasNextPage) {
        return <div ref={sentinelRef} aria-hidden className="h-px w-full" />;
    }

    if (allSources.length === 0) {
        return (
            <StatePanel
                icon={SearchX}
                title={
                    <Trans
                        i18nKey="search.providers.noResults.headline"
                        components={HEADLINE_COMPONENTS}
                    />
                }
                description={
                    query
                        ? t("search.providers.noResults.description", { query })
                        : t("search.providers.noResults.descriptionAll")
                }
            >
                {query && (
                    <>
                        <Link
                            to="/$lng/search"
                            params={true}
                            from="/$lng"
                            search={{ q: query }}
                            className={buttonVariants({ variant: "primary" })}
                        >
                            {t("search.providers.searchObjectsFor", { query })}
                        </Link>
                        <Link
                            to="/$lng/search/shops"
                            params={true}
                            from="/$lng"
                            search={{ q: "" }}
                            className={buttonVariants({ variant: "secondary" })}
                        >
                            {t("search.providers.showAll")}
                        </Link>
                    </>
                )}
            </StatePanel>
        );
    }

    return (
        <div>
            <div className={RESULT_GRID_CLASS}>
                {allSources.map((source) => (
                    <ShopResultCard key={source.listingSourceId} shop={source} />
                ))}
            </div>

            {error ? (
                <div
                    role="alert"
                    className="mt-14 flex flex-wrap items-center justify-center gap-x-3 border-t border-line-subtle py-6 text-center text-body-sm text-ink-secondary"
                >
                    {t("search.providers.loadMoreError")}
                    <button
                        type="button"
                        onClick={() => fetchNextPage()}
                        className={TEXT_BUTTON_CLASS}
                    >
                        {t("search.messages.error.retry")}
                    </button>
                </div>
            ) : (
                (isFetchingNextPage || allLoaded) && (
                    <ListLoaderRow
                        isFetchingNextPage={isFetchingNextPage}
                        loadingMoreKey="search.providers.loadingMore"
                        allLoadedFallbackKey={
                            query
                                ? "search.providers.allLoadedForQuery"
                                : "search.providers.allLoaded"
                        }
                        allLoadedValues={query ? { query } : undefined}
                    />
                )
            )}

            {hasNextPage && !error && <div ref={sentinelRef} aria-hidden className="h-px w-full" />}
        </div>
    );
}

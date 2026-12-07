import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { ProductListingDetail } from "@/data/internal/product/ProductListingDetail.ts";
import type { ProductListingHistoryEntry } from "@/data/internal/product/ProductListingHistory.ts";
import { useOptionalProductListingHistory } from "@/features/product/detail/api/productListingHistoryQuery.ts";
import { ProductPriceChart } from "@/features/product/detail/components/ProductPriceChart.tsx";
import { ProductHistory } from "@/features/product/detail/components/ProductHistory.tsx";
import { ProductInfo } from "@/features/product/detail/components/ProductInfo.tsx";
import { ProductActionBar } from "@/features/product/detail/components/ProductListingActions.tsx";
import { ProductSimilar } from "@/features/product/detail/components/similar/ProductSimilar.tsx";
import { ProductDealerItems } from "@/features/product/detail/components/dealer/ProductDealerItems.tsx";
import { ListingShippingSection } from "@/features/product/shipping/components/ListingShippingSection.tsx";
import { useShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn } from "@/lib/utils.ts";

export function ProductDetailPage({
    product,
    productListingId,
    history,
    loadedAt,
}: {
    readonly product: ProductListingDetail;
    readonly productListingId?: string;
    readonly history?: readonly ProductListingHistoryEntry[];
    /** When the route loader loaded the listing; see {@link ProductInfo}. */
    readonly loadedAt?: number;
}) {
    const { preferences } = useUserPreferences();
    const historyQuery = useOptionalProductListingHistory(productListingId, preferences.currency);
    const listingHistory = history ?? historyQuery.data;
    const withdrawn = product.lifecycle === "WITHDRAWN";
    const shippingViewer = useShippingViewer({
        hasAssessment: product.userState?.shipping !== undefined,
        hasPublicShipping: product.shipping !== undefined,
        enabled: !withdrawn,
    });
    useSignedInDetailRefetch(product.userState !== undefined);

    return (
        <div className="text-ink">
            <div className={cn(PAGE_COLUMN_CLASS, "pt-0 pb-16 sm:pt-10 sm:pb-28")}>
                <ProductInfo
                    product={product}
                    loadedAt={loadedAt}
                    shippingViewer={shippingViewer}
                />

                {!withdrawn && (
                    <div className="mt-14 sm:mt-24">
                        <ListingShippingSection
                            shipping={product.shipping}
                            personal={
                                shippingViewer === "assessed"
                                    ? product.userState?.shipping
                                    : undefined
                            }
                            viewer={shippingViewer}
                        />
                    </div>
                )}

                <div className="mt-14 sm:mt-24">
                    <ProductPriceChart
                        key={productListingId ?? product.productListingId}
                        history={listingHistory}
                        displayCurrency={preferences.currency}
                    />
                </div>

                <div className="mt-14 grid grid-cols-1 items-start gap-14 sm:mt-24 lg:gap-16 xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
                    <ProductHistory
                        history={listingHistory}
                        displayCurrency={preferences.currency}
                    />
                    <ProductSimilar
                        productListingId={product.productListingId}
                        created={product.created}
                        loadedAt={loadedAt}
                    />
                </div>
            </div>

            <ProductDealerItems
                source={product.source}
                excludeProductListingId={product.productListingId}
            />

            <ProductActionBar product={product} />
        </div>
    );
}

/**
 * A server render that could not identify the viewer returns the listing without `userState`, and
 * the hydrated copy would count as fresh for minutes. Once the browser knows the viewer is signed
 * in, it reads the listing again for them, so their watchlist state and delivery assessment show.
 */
function useSignedInDetailRefetch(hasUserState: boolean) {
    const queryClient = useQueryClient();
    const userId = useResolvedAuth().user?.userId;
    useEffect(() => {
        if (!userId || hasUserState) return;
        void queryClient.invalidateQueries({
            queryKey: [...productListingQueryKeys.all, "detail"],
        });
    }, [userId, hasUserState, queryClient]);
}

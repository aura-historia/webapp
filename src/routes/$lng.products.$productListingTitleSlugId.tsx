import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { productListingDetailQueryOptions } from "@/features/product/detail/api/productListingDetailQuery.ts";
import { mapToProductListingDetail } from "@/data/internal/product/ProductListingDetail.ts";
import { ProductDetailPage } from "@/features/product/detail/pages/ProductDetailPage.tsx";
import { ProductDetailPageSkeleton } from "@/features/product/detail/components/ProductDetailPageSkeleton.tsx";
import { parseLanguage } from "@/data/internal/common/Language.ts";
import { useTranslation } from "react-i18next";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { generateProductHeadMeta } from "@/features/product/detail/lib/seo/productHeadMeta.ts";
import { isApiNotFoundError } from "@/lib/api/apiError.ts";
import {
    listingGeographyPlace,
    mapToListingGeography,
} from "@/data/internal/geography/ListingGeography.ts";
import { prefetchLocationPlaces } from "@/features/geography/api/locationPlaceQueries.ts";

export const Route = createFileRoute("/$lng/products/$productListingTitleSlugId")({
    loader: async ({
        context: { queryClient, initialPreferences },
        params: { lng, productListingTitleSlugId },
    }) => {
        const productData = await queryClient
            .ensureQueryData(
                productListingDetailQueryOptions(productListingTitleSlugId, {
                    language: parseLanguage(lng),
                    currency: initialPreferences.currency,
                }),
            )
            .catch((error) => {
                if (isApiNotFoundError(error)) throw notFound();
                throw error;
            });
        // The place names of the provider's location line, so the server renders it.
        await prefetchLocationPlaces(
            queryClient,
            lng,
            listingGeographyPlace(mapToListingGeography(productData.item.geography)),
        );

        // The load time travels with the loader data, so server and client judge the listing's
        // age (for the translation note) from the same clock reading.
        return { productData, loadedAt: Date.now() };
    },
    head: ({ loaderData, params }) =>
        generateProductHeadMeta(
            loaderData ? mapToProductListingDetail(loaderData.productData, params.lng) : undefined,
            params,
        ),
    pendingComponent: ProductDetailPageSkeleton,
    component: ProductDetailComponent,
});

function ProductDetailComponent() {
    const { productListingTitleSlugId } = Route.useParams();
    const { loadedAt } = Route.useLoaderData();
    const { i18n } = useTranslation();
    const { preferences } = useUserPreferences();

    const language = parseLanguage(i18n.language);
    const { data: apiData } = useSuspenseQuery(
        productListingDetailQueryOptions(productListingTitleSlugId, {
            language,
            currency: preferences.currency,
        }),
    );

    const product = mapToProductListingDetail(apiData, i18n.language);

    return (
        <ProductDetailPage
            product={product}
            productListingId={product.productListingId}
            loadedAt={loadedAt}
        />
    );
}

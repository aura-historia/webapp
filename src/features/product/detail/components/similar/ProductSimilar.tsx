import { ListingShippingDisclosure } from "@/components/common/ListingShippingDisclosure.tsx";
import { AlertTriangle, RefreshCw, SearchX } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { isListingEnrichmentPending } from "@/data/internal/product/ListingEnrichment.ts";
import { Carousel, CarouselContent, CarouselItem } from "@/components/ui/carousel.tsx";
import { useSimilarProducts } from "@/features/product/detail/api/useSimilarProducts.ts";
import { ProductCarouselNavButtons } from "@/features/product/detail/components/ProductCarouselNavButtons.tsx";
import { ProductRailState } from "@/features/product/detail/components/ProductRailState.tsx";
import { ProductSectionHeading } from "@/components/common/ProductSectionHeading.tsx";
import { SearchResultCard } from "@/features/search/products/components/results/SearchResultCard.tsx";
import { SearchResultCardSkeleton } from "@/features/search/products/components/results/SearchResultPlaceholders.tsx";

const HEADING_ID = "product-similar-title";
const ITEM_CLASS = "basis-[72%] pl-3 sm:basis-1/2 sm:pl-6 lg:basis-1/3";

interface ProductSimilarProps {
    readonly productListingId: string;
    /** When the listing was created, to tell whether its embedding may still be on its way. */
    readonly created?: Date;
    /** When the route loader loaded the listing; see `ProductInfo`. */
    readonly loadedAt?: number;
}

function SimilarSection({ children }: { readonly children: ReactNode }) {
    return (
        <section aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col">
            {children}
        </section>
    );
}

/** The rail's error, pending, unavailable or empty state, or none when there are items to show. */
function similarRailState(
    t: TFunction,
    {
        error,
        isEmbeddingsPending,
        embeddingsMayArrive,
        isEmpty,
    }: {
        readonly error?: string;
        readonly isEmbeddingsPending: boolean;
        readonly embeddingsMayArrive: boolean;
        readonly isEmpty: boolean;
    },
): ComponentProps<typeof ProductRailState> | undefined {
    if (error !== undefined) {
        return {
            icon: AlertTriangle,
            tone: "error",
            title: t("product.similar.error.title"),
            description: error,
        };
    }
    if (isEmbeddingsPending && embeddingsMayArrive) {
        return {
            icon: RefreshCw,
            tone: "neutral",
            spinning: true,
            title: t("product.similar.embeddingsPending.title"),
            description: t("product.similar.embeddingsPending.description"),
        };
    }
    if (isEmbeddingsPending) {
        return {
            icon: SearchX,
            tone: "muted",
            title: t("product.similar.embeddingsUnavailable.title"),
            description: t("product.similar.embeddingsUnavailable.description"),
        };
    }
    if (isEmpty) {
        return {
            icon: SearchX,
            tone: "muted",
            title: t("product.similar.noData.title"),
            description: t("product.similar.noData.description"),
        };
    }
    return undefined;
}

export function ProductSimilar({ productListingId, created, loadedAt }: ProductSimilarProps) {
    const { t } = useTranslation();
    const { data, isLoading, isError, error } = useSimilarProducts(productListingId);
    // Like the title's translation note (#1387): only claim similar items are being prepared while
    // batch embedding may still be running; after that, say they cannot be shown (#1386).
    const embeddingsMayArrive =
        created !== undefined &&
        loadedAt !== undefined &&
        isListingEnrichmentPending(created, loadedAt);
    const heading = <ProductSectionHeading id={HEADING_ID} title={t("product.similar.title")} />;

    if (isLoading) {
        return (
            <SimilarSection>
                <div className="mb-5 sm:mb-6">{heading}</div>
                <div
                    aria-busy="true"
                    className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
                >
                    {["skeleton-1", "skeleton-2", "skeleton-3"].map((skeletonId, index) => (
                        <div key={skeletonId} className={index > 0 ? "max-sm:hidden" : undefined}>
                            <SearchResultCardSkeleton />
                        </div>
                    ))}
                </div>
            </SimilarSection>
        );
    }

    const state = similarRailState(t, {
        error: isError ? (error?.message ?? t("product.similar.error.description")) : undefined,
        isEmbeddingsPending: data?.isEmbeddingsPending ?? false,
        embeddingsMayArrive,
        isEmpty: !data?.products || data.products.length === 0,
    });

    if (state || !data?.products) {
        return (
            <SimilarSection>
                <div className="mb-5 sm:mb-6">{heading}</div>
                {state && <ProductRailState {...state} />}
            </SimilarSection>
        );
    }

    return (
        <SimilarSection>
            <Carousel
                opts={{ align: "start" }}
                aria-labelledby={HEADING_ID}
                className="w-full min-w-0"
            >
                <div className="mb-5 flex items-center justify-between gap-4 sm:mb-6">
                    {heading}
                    <div className="max-sm:hidden">
                        <ProductCarouselNavButtons
                            previousLabel={t("product.similar.previous")}
                            nextLabel={t("product.similar.next")}
                        />
                    </div>
                </div>
                <CarouselContent className="-ml-3 sm:-ml-6">
                    {data.products.map((product) => (
                        <CarouselItem key={product.productListingId} className={ITEM_CLASS}>
                            <SearchResultCard product={product} />
                        </CarouselItem>
                    ))}
                </CarouselContent>
            </Carousel>
            <ListingShippingDisclosure listings={data.products} className="mt-5" />
        </SimilarSection>
    );
}

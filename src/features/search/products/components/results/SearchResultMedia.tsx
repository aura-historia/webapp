import { ImageIcon, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ProductImage } from "@/data/internal/product/ProductImageData.ts";
import { HATCHED_PLACEHOLDER_CLASS } from "@/lib/ui/layoutClasses.ts";
import { ProductListingLink } from "@/features/product/catalog/components/ProductListingLink.tsx";
import { cn } from "@/lib/utils.ts";
import { ListingImage } from "@/features/product/catalog/components/ListingImage.tsx";

function MediaPlaceholder({ restricted }: { readonly restricted?: boolean }) {
    const { t } = useTranslation();
    const Icon = restricted ? ShieldAlert : ImageIcon;
    return (
        <div
            className={cn(
                "flex size-full flex-col items-center justify-center gap-2.5 px-4 text-center",
                HATCHED_PLACEHOLDER_CLASS,
            )}
        >
            <Icon aria-hidden="true" className="size-7" strokeWidth={1.4} />
            <span className="font-mono text-legend uppercase">
                [{restricted ? t("product.prohibitedImage") : t("product.noImage")}]
            </span>
        </div>
    );
}

type SearchResultMediaProps = {
    /** Collection reads return a listing's first image only; the detail page shows the gallery. */
    readonly image?: ProductImage;
    readonly productListingTitleSlugId?: string;
    readonly showSensitiveContent: boolean;
    readonly onProductClick?: () => void;
};

/**
 * The square photo of a result: its first image, or a placeholder when it has none. It links to the
 * listing for pointer users only; the title link is the card's one keyboard and screen-reader target.
 */
export function SearchResultMedia({
    image,
    productListingTitleSlugId,
    showSensitiveContent,
    onProductClick,
}: SearchResultMediaProps) {
    return (
        <div aria-hidden="true" data-slot="result-media" className="size-full">
            <ProductListingLink
                productListingTitleSlugId={productListingTitleSlugId}
                onClick={onProductClick}
                tabIndex={-1}
                className="block size-full"
            >
                <ListingImage
                    image={image}
                    showSensitiveContent={showSensitiveContent}
                    alt=""
                    loading="eager"
                    renderFallback={(reason) => (
                        <MediaPlaceholder restricted={reason === "restricted"} />
                    )}
                />
            </ProductListingLink>
        </div>
    );
}

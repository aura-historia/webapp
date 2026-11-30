import { ImageIcon, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ProductListing } from "@/data/internal/product/ProductListing.ts";
import { ProductListingLink } from "@/features/product/catalog/components/ProductListingLink.tsx";
import { PartnerBadge } from "@/features/provider-status/components/PartnerBadge.tsx";
import { cn } from "@/lib/utils.ts";
import { HATCHED_PLACEHOLDER_CLASS } from "@/lib/ui/layoutClasses.ts";
import { ListingImage } from "@/features/product/catalog/components/ListingImage.tsx";

function ImagePlaceholder({
    label,
    restricted,
}: {
    readonly label: string;
    readonly restricted?: boolean;
}) {
    const Icon = restricted ? ShieldAlert : ImageIcon;
    return (
        <div
            className={cn(
                "flex size-full flex-col items-center justify-center gap-2.5 px-4 text-center",
                HATCHED_PLACEHOLDER_CLASS,
            )}
        >
            <Icon aria-hidden="true" className="size-7" strokeWidth={1.4} />
            <span className="font-mono text-legend uppercase">[{label}]</span>
        </div>
    );
}

interface ObjectCardProps {
    readonly product: ProductListing;
    readonly className?: string;
}

/**
 * One object as it appears in the index, in the `rail` layout: 4:5 photo with an auction
 * badge for auction lots, serif title, source · country (with the partner badge for partners) and
 * price.
 */
export function ObjectCard({ product, className }: ObjectCardProps) {
    const { t } = useTranslation();
    const showSensitiveContent =
        product.userState?.contentVisibility?.showUnassessedOrSensitiveContent ?? false;
    const title = product.title ?? t("product.untitled");
    const price =
        product.formattedPrice ??
        (product.price?.type === "ON_REQUEST"
            ? t("product.history.values.onRequest")
            : t("product.unknownPrice"));
    const seller = [product.source.name, product.geography?.country].filter(Boolean).join(" · ");

    const media = (
        <ListingImage
            image={product.image}
            showSensitiveContent={showSensitiveContent}
            alt={title}
            renderFallback={(reason) =>
                reason === "restricted" ? (
                    <ImagePlaceholder label={t("product.prohibitedImage")} restricted />
                ) : (
                    <ImagePlaceholder label={t("product.noImage")} />
                )
            }
        />
    );

    return (
        <article className={cn("min-w-0", className)}>
            <ProductListingLink
                productListingTitleSlugId={product.productListingTitleSlugId}
                className="group flex flex-col gap-3 rounded-field text-ink focus-ring sm:gap-3.5"
            >
                <div className="relative aspect-4/5 overflow-hidden rounded-field bg-image-ground">
                    {media}
                    {product.auctionId && (
                        <span className="absolute top-2.5 left-2.5 rounded-sm bg-chip-on-image px-[7px] py-[3px] font-mono text-tag text-ink uppercase">
                            {t("landingPage.latest.auctionBadge")}
                        </span>
                    )}
                </div>
                <div className="flex flex-col gap-1.5">
                    <span className="line-clamp-2 font-serif text-[17px] leading-[1.25] group-hover:underline group-hover:underline-offset-3 sm:text-object-title">
                        {title}
                    </span>
                    <div className="flex items-baseline justify-between gap-3 text-xs text-ink-muted sm:text-meta">
                        <span className="flex min-w-0 items-center gap-2">
                            <span className="min-w-0 truncate">{seller}</span>
                            {product.source.partner && <PartnerBadge size="sm" />}
                        </span>
                        {/* A range may wrap after its dash rather than push into the next card. */}
                        <strong
                            className={cn(
                                "text-sm font-semibold text-ink sm:text-price",
                                product.price?.type === "RANGE"
                                    ? "min-w-0 text-right text-balance"
                                    : "shrink-0 whitespace-nowrap",
                            )}
                        >
                            {price}
                        </strong>
                    </div>
                </div>
            </ProductListingLink>
        </article>
    );
}

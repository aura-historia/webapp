import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { PublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import { PartnerBadge } from "@/features/provider-status/components/PartnerBadge.tsx";
import { outboundLinkRel } from "@/lib/ui/outboundLinkRel.ts";
import { cn } from "@/lib/utils.ts";

const ACTION_CLASS = cn(
    "inline-flex min-h-11 items-center gap-1.5 text-meta font-medium hover:text-brass-ink",
    "focus-ring",
);

type ProviderCardProps = {
    readonly shop: PublicListingSource;
    /**
     * Where the provider is located, already in the page language ("Bavaria, Germany"); the
     * provider directory shows it under the operator with a pin. Omitted, the line is left out.
     */
    readonly location?: string;
};

/**
 * A provider in a grid of providers (Redesign, "Provider card"): a square image tile (the serif
 * initial when the source has no image), the name, the operator, the optional location line, and
 * links to the provider page and, when the source has a website, its referral-tagged `viewLink`.
 * Phones show the website link as an icon.
 */
function ProviderCardComponent({ shop, location }: ProviderCardProps) {
    const { t } = useTranslation();
    const linkProps = {
        to: "/$lng/providers/$shopSlugId",
        from: "/$lng",
        params: (current: Record<string, string>) => ({ ...current, shopSlugId: shop.slugId }),
    } as const;
    const operator = t("shop.header.operator", { operator: shop.operatorName });

    return (
        <article
            data-testid="provider-card"
            className="flex h-full min-w-0 flex-col gap-3 text-ink"
        >
            <Link
                {...linkProps}
                tabIndex={-1}
                aria-hidden="true"
                className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-image-ground shadow-ring"
            >
                {shop.image ? (
                    <img
                        src={shop.image}
                        alt=""
                        loading="lazy"
                        className="size-full object-contain"
                    />
                ) : (
                    <span className="font-serif text-display-rail text-ink-muted sm:text-display-section">
                        {shop.name.charAt(0)}
                    </span>
                )}
            </Link>

            <div className="flex min-w-0 flex-col gap-1.5">
                <Link {...linkProps} className={cn("group", "focus-ring")}>
                    <h3 className="line-clamp-2 font-serif text-object-title-sm font-normal wrap-anywhere group-hover:underline group-hover:underline-offset-3 sm:text-object-title">
                        {shop.name}
                    </h3>
                </Link>
                <p title={operator} className="truncate text-meta text-ink-secondary">
                    {operator}
                </p>
                {location && (
                    <p
                        title={location}
                        className="flex min-w-0 items-center gap-1 text-meta text-ink-muted"
                    >
                        <MapPin
                            aria-hidden="true"
                            className="size-3.25 flex-none"
                            strokeWidth={1.8}
                        />
                        <span className="truncate">{location}</span>
                    </p>
                )}
                {shop.partner && <PartnerBadge size="sm" className="self-start" />}
            </div>

            <div className="mt-auto flex items-center border-t border-line-subtle">
                <Link {...linkProps} className={cn(ACTION_CLASS, "flex-1 text-ink")}>
                    {t("search.providers.viewProvider")}
                    <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                </Link>
                {shop.viewLink && (
                    <>
                        <a
                            href={shop.viewLink.url}
                            target="_blank"
                            rel={outboundLinkRel(shop.viewLink.affiliate)}
                            className={cn(ACTION_CLASS, "hidden text-ink-secondary sm:inline-flex")}
                        >
                            {t("search.providers.website")}
                            <span className="sr-only">{t("shop.header.newTab")}</span>
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-3.5"
                                strokeWidth={1.8}
                            />
                        </a>
                        <a
                            href={shop.viewLink.url}
                            target="_blank"
                            rel={outboundLinkRel(shop.viewLink.affiliate)}
                            aria-label={t("search.providers.websiteOf", { shop: shop.name })}
                            className={cn(
                                "-mr-3 inline-flex size-11 items-center justify-center text-ink-secondary hover:text-brass-ink sm:hidden",
                                "focus-ring",
                            )}
                        >
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-[15px]"
                                strokeWidth={1.8}
                            />
                        </a>
                    </>
                )}
            </div>
        </article>
    );
}

export const ProviderCard = memo(ProviderCardComponent);

/** Loading stand-in shaped like a provider card. */
export function ProviderCardSkeleton() {
    return (
        <div
            aria-hidden="true"
            data-testid="provider-card-skeleton"
            className="flex animate-pulse flex-col gap-3"
        >
            <div className="aspect-square rounded-md bg-image-ground" />
            <div className="h-4 w-[78%] rounded-xs bg-surface-sunken" />
            <div className="h-3 w-[55%] rounded-xs bg-surface-sunken" />
            <div className="flex h-11 items-center border-t border-line-subtle">
                <div className="h-3 w-[38%] rounded-xs bg-surface-sunken" />
            </div>
        </div>
    );
}

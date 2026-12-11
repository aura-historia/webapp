import { MapPin } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { PlaceLink } from "@/components/common/PlaceLink.tsx";
import type { PartyLocationRole } from "@/data/internal/geography/PartyLocation.ts";
import type { ShopPlaces } from "@/features/shop/profile/lib/shopLocation.ts";
import { cn } from "@/lib/utils.ts";

/** The header's underlined ink links ("Apply as a partner"), oxblood on hover. */
const PLACE_LINK_CLASS = cn(
    "text-ink underline decoration-line-strong underline-offset-3 transition-colors hover:text-oxblood hover:decoration-oxblood",
    "focus-ring",
);

type ShopLocationLineProps = {
    readonly places: ShopPlaces;
    /** The site's public roles, already in display order. */
    readonly roles: readonly PartyLocationRole[];
    readonly className?: string;
};

/**
 * "Bavaria, Germany · Business premises" (Redesign, "Provider · Header with location line"): the
 * place of the one site the provider's location default selects, each name a link to its page in
 * the provider directory, then the site's roles, muted. Screen readers hear "Location: …" first.
 */
export function ShopLocationLine({ places, roles, className }: ShopLocationLineProps) {
    const { t } = useTranslation();
    const country = (
        <PlaceLink segments={places.country.segments} className={PLACE_LINK_CLASS}>
            {places.country.name}
        </PlaceLink>
    );

    return (
        <p
            data-testid="shop-location"
            className={cn("text-meta text-ink-secondary md:text-body-sm", className)}
        >
            <MapPin
                aria-hidden="true"
                className="mr-1.5 inline size-3.5 align-[-2px] text-ink-muted md:size-[15px]"
                strokeWidth={1.8}
            />
            <span className="sr-only">{t("shop.location.label")} </span>
            {places.region ? (
                <Trans
                    i18nKey="shop.location.place"
                    values={{ region: places.region.name, country: places.country.name }}
                    components={{
                        region: (
                            <PlaceLink
                                segments={places.region.segments}
                                className={PLACE_LINK_CLASS}
                            />
                        ),
                        country: (
                            <PlaceLink
                                segments={places.country.segments}
                                className={PLACE_LINK_CLASS}
                            />
                        ),
                    }}
                />
            ) : (
                country
            )}
            {roles.length > 0 && (
                <span className="text-ink-muted">
                    {" · "}
                    {roles.map((role) => t(`partyLocations.roles.${role}`)).join(", ")}
                </span>
            )}
        </p>
    );
}

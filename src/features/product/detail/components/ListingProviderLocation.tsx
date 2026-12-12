import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PlaceLink } from "@/components/common/PlaceLink.tsx";
import {
    type ListingGeography,
    listingGeographyPlace,
} from "@/data/internal/geography/ListingGeography.ts";
import { useLocationPlaces } from "@/features/geography/api/locationPlaceQueries.ts";
import { cn } from "@/lib/utils.ts";

/**
 * "• ⌖ Bavaria, Germany" inline after the provider name, in its mono kicker type (Redesign,
 * "Listing · Provider name with location"): where the provider advertises the listing's
 * inventory, never the object's position or a collection site. The place is one link of its own,
 * separate from the name's, to its most specific provider-directory page: the region, else the
 * country. Screen readers hear "Location: …". Nothing renders without a location, or while its
 * place names are unknown.
 */
export function ListingProviderLocation({ geography }: { readonly geography?: ListingGeography }) {
    const { t } = useTranslation();
    const places = useLocationPlaces(listingGeographyPlace(geography));
    if (!places) return null;

    const target = places.region ?? places.country;
    const name = places.region
        ? t("product.providerLocation.place", {
              region: places.region.name,
              country: places.country.name,
          })
        : places.country.name;

    // The same box as the name's link (text at the top of a 24px target), so both share a line.
    return (
        <span
            data-testid="listing-provider-location"
            className="inline-flex min-h-6 gap-1.5 font-mono text-kicker text-ink-muted uppercase"
        >
            {/* The round dot of the provider-status bullets, centred on the kicker's line. */}
            <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-pill bg-ink-muted" />
            <MapPin aria-hidden="true" className="mt-0.5 size-3 shrink-0" strokeWidth={2} />
            <span className="sr-only">{t("product.providerLocation.label")} </span>
            <PlaceLink
                segments={target.segments}
                className={cn(
                    "underline decoration-line-strong underline-offset-3 transition-colors hover:text-brass-ink hover:decoration-brass-ink",
                    "focus-ring",
                )}
            >
                {name}
            </PlaceLink>
        </span>
    );
}

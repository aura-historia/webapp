import { MapPin } from "lucide-react";
import { Trans } from "react-i18next";
import { PLACE_TEXT_LINK_CLASS, PlaceLink } from "@/components/common/PlaceLink.tsx";
import {
    type ListingGeography,
    listingGeographyPlace,
} from "@/data/internal/geography/ListingGeography.ts";
import { useLocationPlaces } from "@/features/geography/api/locationPlaceQueries.ts";

/**
 * "Based in Bavaria, Germany" under the provider name (Redesign, "Listing · Provider line with
 * location"): where the provider advertises the listing's inventory, never the object's position
 * or a collection site. Each place links to its provider-directory page, as on the provider page.
 * Nothing renders without a location, or while its place names are unknown.
 */
export function ListingProviderLocation({ geography }: { readonly geography?: ListingGeography }) {
    const places = useLocationPlaces(listingGeographyPlace(geography));
    if (!places) return null;

    const country = (
        <PlaceLink segments={places.country.segments} className={PLACE_TEXT_LINK_CLASS} />
    );

    return (
        <p data-testid="listing-provider-location" className="text-meta text-ink-secondary">
            <MapPin
                aria-hidden="true"
                className="mr-1.5 inline size-3.5 align-[-2px] text-ink-muted"
                strokeWidth={1.8}
            />
            {places.region ? (
                <Trans
                    i18nKey="product.providerLocation.place"
                    values={{ region: places.region.name, country: places.country.name }}
                    components={{
                        region: (
                            <PlaceLink
                                segments={places.region.segments}
                                className={PLACE_TEXT_LINK_CLASS}
                            />
                        ),
                        country,
                    }}
                />
            ) : (
                <Trans
                    i18nKey="product.providerLocation.countryOnly"
                    values={{ country: places.country.name }}
                    components={{ country }}
                />
            )}
        </p>
    );
}

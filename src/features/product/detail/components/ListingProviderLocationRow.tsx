import { Trans, useTranslation } from "react-i18next";
import { PLACE_TEXT_LINK_CLASS, PlaceLink } from "@/components/common/PlaceLink.tsx";
import {
    type ListingGeography,
    listingGeographyPlace,
} from "@/data/internal/geography/ListingGeography.ts";
import { useLocationPlaces } from "@/features/geography/api/locationPlaceQueries.ts";
import {
    SUMMARY_ROW_CLASS,
    SUMMARY_TERM_CLASS,
    SUMMARY_VALUE_CLASS,
} from "@/features/product/shipping/components/ListingShippingRows.tsx";
import { cn } from "@/lib/utils.ts";

/**
 * "Provider · Based in Bavaria, Germany" (Redesign, "Listing · Provider location row"): the first
 * row of the ledger under the listing price. It is its own one-row list, so "Delivery and pick-up"
 * keeps its label, and it stays when the delivery rows are hidden (withdrawn listings) or still
 * loading. It names where the provider advertises the listing's inventory, never the object's
 * position or a collection site, and each place links to its provider-directory page. Nothing
 * renders without a location, or while its place names are unknown.
 */
export function ListingProviderLocationRow({
    geography,
    last = false,
}: {
    readonly geography?: ListingGeography;
    /**
     * No rows follow (withdrawn listings): the row draws its own bottom rule. Otherwise the
     * delivery list's top rule closes it.
     */
    readonly last?: boolean;
}) {
    const { t } = useTranslation();
    const places = useLocationPlaces(listingGeographyPlace(geography));
    if (!places) return null;

    const country = (
        <PlaceLink segments={places.country.segments} className={PLACE_TEXT_LINK_CLASS} />
    );

    return (
        <dl className="flex flex-col border-t border-line-subtle">
            <div className={cn(SUMMARY_ROW_CLASS, !last && "border-b-0")}>
                <dt className={SUMMARY_TERM_CLASS}>{t("product.providerLocation.term")}</dt>
                <dd className={SUMMARY_VALUE_CLASS} data-testid="listing-provider-location">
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
                </dd>
            </div>
        </dl>
    );
}

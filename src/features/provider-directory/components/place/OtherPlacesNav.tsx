import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "@/components/ui/button.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { PlaceLink } from "@/features/provider-directory/components/place/PlaceLink.tsx";
import type { PlaceLink as PlaceLinkData } from "@/features/provider-directory/lib/placeDirectory.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

const CHIP_CLASS = cn(buttonVariants({ variant: "secondary", size: "md" }), "px-4 text-meta");

/**
 * The chips to sibling places at the foot of a place page (Redesign, "Provider directory · Country
 * page"): on a country page the other countries with the most dealers and "All countries", on a
 * region page the other places at its level, each with its count of dealers.
 */
export function OtherPlacesNav({
    places,
    isCountry,
}: {
    readonly places: readonly PlaceLinkData[];
    readonly isCountry: boolean;
}) {
    const { t, i18n } = useTranslation();
    if (places.length === 0 && !isCountry) return null;
    return (
        <nav aria-labelledby="provider-place-others" className="mt-9 flex flex-col gap-4 sm:mt-12">
            <MonoLabel as="h2" id="provider-place-others" size="label" className="text-ink-muted">
                {isCountry
                    ? t("providerDirectory.place.others.countries")
                    : t("providerDirectory.place.others.regions")}
            </MonoLabel>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {places.map((place) => (
                    <li key={place.code}>
                        <PlaceLink
                            segments={place.segments}
                            aria-label={t("providerDirectory.place.subPlaces.rowLabel", {
                                place: place.name,
                                dealers: t("providerDirectory.coverageMap.counts.DEALER", {
                                    count: place.dealers,
                                    value: formatNumber(place.dealers, i18n.language),
                                }),
                            })}
                            className={CHIP_CLASS}
                        >
                            {place.name}
                            <span className="text-ink-muted tabular-nums">
                                {formatNumber(place.dealers, i18n.language)}
                            </span>
                        </PlaceLink>
                    </li>
                ))}
                {isCountry && (
                    <li>
                        <Link
                            to="/$lng/providers"
                            from="/$lng"
                            params={true}
                            activeOptions={{ exact: true }}
                            className={CHIP_CLASS}
                        >
                            {t("providerDirectory.place.others.allCountries")}
                        </Link>
                    </li>
                )}
            </ul>
        </nav>
    );
}

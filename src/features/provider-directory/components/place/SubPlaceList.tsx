import { ChevronRight } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { PlaceLink } from "@/features/provider-directory/components/place/PlaceLink.tsx";
import type { PlaceLink as PlaceLinkData } from "@/features/provider-directory/lib/placeDirectory.ts";
import { formatNumber } from "@/lib/utils.ts";

const ROW_CLASS = "min-h-12 flex items-center gap-2.5 text-body-sm";

/**
 * "Dealers by *region.*" (Redesign, "Provider directory · Country page"): the places one level
 * down with dealers, most first, each a link to its page with its count, in four columns on wide
 * screens. A country page ends the list with "Region not known yet", not a link, for its dealers
 * whose region is not known. No map: only countries are coloured, on the directory's front page.
 */
export function SubPlaceList({
    places,
    withoutRegion,
}: {
    readonly places: readonly PlaceLinkData[];
    /** Dealers whose region is not known, shown last; 0 leaves the row out. */
    readonly withoutRegion: number;
}) {
    const { t, i18n } = useTranslation();
    const format = (value: number) => formatNumber(value, i18n.language);
    const dealers = (count: number) =>
        t("providerDirectory.coverageMap.counts.DEALER", { count, value: format(count) });

    return (
        <section
            aria-labelledby="provider-place-regions"
            className="flex flex-col gap-4 pt-9 pb-10 sm:gap-6 sm:pt-12 sm:pb-14"
        >
            <h2
                id="provider-place-regions"
                className="font-serif text-title-md font-normal sm:text-title-lg [&_em]:italic"
            >
                <Trans
                    i18nKey="providerDirectory.place.subPlaces.title"
                    components={HEADLINE_COMPONENTS}
                />
            </h2>
            <ul
                aria-label={t("providerDirectory.place.subPlaces.listLabel")}
                className="m-0 grid list-none grid-cols-1 gap-x-8 border-t border-line p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            >
                {places.map((place) => (
                    <li key={place.code} className="border-b border-line-subtle">
                        <PlaceLink
                            segments={place.segments}
                            aria-label={t("providerDirectory.place.subPlaces.rowLabel", {
                                place: place.name,
                                dealers: dealers(place.dealers),
                            })}
                            className={`group focus-ring ${ROW_CLASS}`}
                        >
                            <span className="min-w-0 flex-1 group-hover:underline group-hover:underline-offset-3">
                                {place.name}
                            </span>
                            <span className="font-semibold tabular-nums">
                                {format(place.dealers)}
                            </span>
                            <ChevronRight
                                aria-hidden="true"
                                className="size-3.5 text-ink-muted sm:hidden"
                                strokeWidth={1.8}
                            />
                        </PlaceLink>
                    </li>
                ))}
                {withoutRegion > 0 && (
                    <li className={`border-b border-line-subtle text-ink-muted ${ROW_CLASS}`}>
                        <span className="min-w-0 flex-1">
                            {t("providerDirectory.place.subPlaces.unknown")}
                        </span>
                        <span className="font-semibold tabular-nums">{format(withoutRegion)}</span>
                        <span aria-hidden="true" className="w-3.5 sm:hidden" />
                    </li>
                )}
            </ul>
        </section>
    );
}

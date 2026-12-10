import { useMemo } from "react";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { ErrorState } from "@/components/common/StatePanel.tsx";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { PlaceLocative } from "@/data/internal/geography/PlaceLocative.ts";
import {
    type Place,
    type SubdivisionPlace,
    useCountryPlaces,
    useSubdivisionPlaces,
} from "@/features/geography/api/placeQueries.ts";
import { useProviderCoverage } from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import {
    type DealerListScope,
    FindDealerSection,
} from "@/features/provider-directory/components/FindDealerSection.tsx";
import { MissingDealerSection } from "@/features/provider-directory/components/MissingDealerSection.tsx";
import { OtherPlacesNav } from "@/features/provider-directory/components/place/OtherPlacesNav.tsx";
import {
    locativePhrase,
    PLACE_ESTIMATE_NOTE_ID,
    PlaceBreadcrumb,
    PlaceHeader,
    PlaceTitle,
} from "@/features/provider-directory/components/place/PlaceHeader.tsx";
import { PlaceNotYet } from "@/features/provider-directory/components/place/PlaceNotYet.tsx";
import { SubPlaceList } from "@/features/provider-directory/components/place/SubPlaceList.tsx";
import { countDealerCountries } from "@/features/provider-directory/components/ProviderDirectoryHeader.tsx";
import {
    buildPlaceDirectory,
    type PlaceTrail,
    placeLabel,
} from "@/features/provider-directory/lib/placeDirectory.ts";
import type {
    ProviderDirectorySearch,
    ProviderPlaceSearch,
} from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn, formatShortDate } from "@/lib/utils.ts";

const NO_SUBDIVISIONS: readonly SubdivisionPlace[] = [];
const NO_COUNTRIES: readonly Place<CountryCode>[] = [];

type ProviderPlacePageProps = {
    /** The route's language, from the URL. */
    readonly language: string;
    /** The page's place, resolved from the URL's slugs by the route loader. */
    readonly trail: PlaceTrail;
    /** The place after a preposition ("in Bavaria"), from the route loader. */
    readonly locative: PlaceLocative;
    readonly search: ProviderPlaceSearch;
    readonly onSearchChange: (change: Pick<ProviderDirectorySearch, "q">) => void;
};

/**
 * A place page of the provider directory, `/{lng}/providers/{country}/{region}/…` (Redesign,
 * "Provider directory · Country page" with "Provider directory · States" 04, 06 and 07). One
 * template for every level: the breadcrumb and header with the figures, "Dealers by *region.*",
 * the A–Z list of the place's dealers with a name search, "Is a dealer missing?" with the place in
 * the suggestion, and chips to the sibling places. A country without region data goes straight to
 * the dealers; a place without dealers shows "No dealers listed yet". The route loader fills the
 * cache, so the server renders every part.
 */
export function ProviderPlacePage({
    language,
    trail,
    locative,
    search,
    onSearchChange,
}: ProviderPlacePageProps) {
    const { t } = useTranslation();
    const coverageQuery = useProviderCoverage();
    const coverage = coverageQuery.data;
    const { data: countryList = NO_COUNTRIES } = useCountryPlaces(language);
    const { data: subdivisions = NO_SUBDIVISIONS } = useSubdivisionPlaces(
        language,
        trail.country.code,
    );
    const places = useMemo(
        () => new Map(countryList.map((place) => [place.code, place])),
        [countryList],
    );
    const directory = useMemo(
        () =>
            coverage ? buildPlaceDirectory(coverage, trail, subdivisions, countryList) : undefined,
        [coverage, trail, subdivisions, countryList],
    );
    const label = placeLabel(trail);
    const isCountry = trail.regions.length === 0;
    const region = trail.regions.at(-1);
    const hasSubPlaces = directory !== undefined && directory.subPlaces.length > 0;
    const scope: DealerListScope = {
        country: trail.country.code,
        ...(region && { subdivision: region.code }),
        label,
        locative: locativePhrase(locative),
        title: locative,
        // The country filter takes in every region; a region's filter only its own dealers.
        nested: hasSubPlaces && !isCountry,
    };
    // Known to have no dealers: the "not yet" state instead of figures, regions and list.
    const empty = directory !== undefined && directory.dealers === 0;

    if (empty) {
        return (
            <div className="bg-surface text-ink">
                <div className={cn(PAGE_COLUMN_CLASS, "pb-24 sm:pb-30")}>
                    <PlaceBreadcrumb trail={trail} />
                    <PlaceTitle locative={locative} className="pt-5 text-display-section sm:pt-7" />
                    <PlaceNotYet
                        place={label}
                        locative={locativePhrase(locative)}
                        coveredCountries={coverage ? countDealerCountries(coverage) : undefined}
                    />
                    <OtherPlacesNav places={directory.others} isCountry={isCountry} />
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface text-ink">
            <div className={cn(PAGE_COLUMN_CLASS, "pb-24 sm:pb-30")}>
                <PlaceHeader trail={trail} locative={locative} directory={directory} />

                {coverageQuery.isError && !coverage && (
                    <ErrorState
                        title={
                            <Trans
                                i18nKey="providerDirectory.page.countries.error.title"
                                components={HEADLINE_COMPONENTS}
                            />
                        }
                        description={t("providerDirectory.page.countries.error.text")}
                        onRetry={() => void coverageQuery.refetch()}
                        className="mt-9 rounded-panel shadow-ring sm:mt-12 sm:py-16"
                    />
                )}

                {hasSubPlaces && (
                    <SubPlaceList
                        places={directory.subPlaces}
                        withoutRegion={directory.withoutRegion}
                    />
                )}

                {/* The snapshot says whether there is a list: a region whose dealers all sit in its
                    nested places lists none of its own. Without a snapshot the list still shows:
                    the loader waits for it, so it is missing only when it failed (a failed query
                    reads as pending again after hydration, while it refetches). */}
                {directory?.listed !== 0 && (
                    <div className={cn(!hasSubPlaces && "pt-9 sm:pt-12")}>
                        <FindDealerSection
                            search={search}
                            scope={scope}
                            places={places}
                            onSearchChange={onSearchChange}
                        />
                    </div>
                )}

                <MissingDealerSection place={label} locative={locativePhrase(locative)} />

                {directory && <OtherPlacesNav places={directory.others} isCountry={isCountry} />}

                {coverage && (
                    <div
                        id={PLACE_ESTIMATE_NOTE_ID}
                        className="mt-9 flex max-w-[760px] scroll-mt-24 flex-col gap-2 text-meta text-ink-muted"
                    >
                        <p>
                            {t("providerDirectory.place.note", {
                                date: formatShortDate(coverage.asOf, language, "UTC"),
                            })}
                        </p>
                        {isCountry && <p>{t("providerDirectory.place.estimateNote")}</p>}
                    </div>
                )}
            </div>
        </div>
    );
}

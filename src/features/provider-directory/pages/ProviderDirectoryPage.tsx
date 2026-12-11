import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { ErrorState } from "@/components/common/StatePanel.tsx";
import { Button } from "@/components/ui/button.tsx";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { type Place, useCountryPlaces } from "@/features/geography/api/placeQueries.ts";
import { useProviderCoverage } from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import { CountryCoverageList } from "@/features/provider-directory/components/CountryCoverageList.tsx";
import { CoverageMap } from "@/features/provider-directory/components/coverage-map/CoverageMap.tsx";
import { CoverageEstimateInfo } from "@/features/provider-directory/components/CoverageEstimateInfo.tsx";
import { FindDealerSection } from "@/features/provider-directory/components/FindDealerSection.tsx";
import { MissingDealerSection } from "@/features/provider-directory/components/MissingDealerSection.tsx";
import { ProviderDirectoryHeader } from "@/features/provider-directory/components/ProviderDirectoryHeader.tsx";
import { ProviderTypeSwitch } from "@/features/provider-directory/components/ProviderTypeSwitch.tsx";
import { buildCountryDirectory } from "@/features/provider-directory/lib/countryDirectory.ts";
import {
    buildCoverageMapModel,
    type CoverageMapType,
} from "@/features/provider-directory/lib/coverageMapModel.ts";
import type { ProviderDirectorySearch } from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn, formatShortDate } from "@/lib/utils.ts";

const NO_PLACES: ReadonlyMap<CountryCode, Place<CountryCode>> = new Map();

type ProviderDirectoryPageProps = {
    /** The route's language, from the URL. */
    readonly language: string;
    readonly search: ProviderDirectorySearch;
    readonly onSearchChange: (change: Pick<ProviderDirectorySearch, "q" | "country">) => void;
};

/** Where a country leads: its page in the directory, `/{lng}/providers/in/{country slug}`. */
export function providerCountryHref(language: string, place: Place<CountryCode>): string {
    return `/${language}/providers/in/${place.slug}`;
}

/**
 * The provider directory, `/{lng}/providers` (Redesign, "Provider directory · Coverage map &
 * directory", desktop and mobile, with "Provider directory · States"): the header with the
 * monitored figures, the Dealers | Auction houses switch over the coverage map, dealers by
 * country, "Find a dealer" and "Is a dealer missing?". The route loader fills the cache, so the
 * server renders every part; only the switch and the map's panel react after hydration.
 */
export function ProviderDirectoryPage({
    language,
    search,
    onSearchChange,
}: ProviderDirectoryPageProps) {
    const { t } = useTranslation();
    const [type, setType] = useState<CoverageMapType>("DEALER");
    const typeSwitch = useRef<HTMLFieldSetElement>(null);
    // "Show dealers" disappears with the status line: focus moves to the pressed switch button.
    const showDealers = () => {
        flushSync(() => setType("DEALER"));
        typeSwitch.current?.querySelector<HTMLButtonElement>('[data-type="DEALER"]')?.focus();
    };
    const coverageQuery = useProviderCoverage();
    const coverage = coverageQuery.data;
    const { data: placeList } = useCountryPlaces(language);
    const places = useMemo(
        () => (placeList ? new Map(placeList.map((place) => [place.code, place])) : NO_PLACES),
        [placeList],
    );
    const model = useMemo(
        () => (coverage ? buildCoverageMapModel(coverage, type) : undefined),
        [coverage, type],
    );
    const rows = useMemo(
        () => (model ? buildCountryDirectory(model, places) : []),
        [model, places],
    );
    const countryHref = (place: Place<CountryCode>) => providerCountryHref(language, place);
    const typeNotCovered = model !== undefined && model.monitored === 0;

    return (
        <div className="bg-surface text-ink">
            <div className={cn(PAGE_COLUMN_CLASS, "pb-24 sm:pb-30")}>
                <ProviderDirectoryHeader coverage={coverage} />

                <section
                    aria-labelledby="provider-directory-map"
                    className="flex flex-col gap-4 pt-7 pb-9 sm:gap-6 sm:pt-12 sm:pb-14"
                >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="flex flex-col gap-2">
                            <h2
                                id="provider-directory-map"
                                className="font-serif text-title-md font-normal sm:text-title-lg [&_em]:italic"
                            >
                                <Trans
                                    i18nKey="providerDirectory.page.map.title"
                                    components={HEADLINE_COMPONENTS}
                                />
                            </h2>
                            <p className="max-w-[560px] text-body-sm text-ink-secondary max-sm:hidden">
                                {t("providerDirectory.page.map.intro")}
                            </p>
                        </div>
                        <ProviderTypeSwitch
                            ref={typeSwitch}
                            type={type}
                            coverage={coverage}
                            onChange={setType}
                        />
                    </div>

                    <CoverageMap
                        coverage={coverage}
                        type={type}
                        countryHref={countryHref}
                        // The explainer speaks of dealers; auction houses have no estimate yet.
                        estimateInfo={
                            type === "DEALER" ? <CoverageEstimateInfo layout="legend" /> : undefined
                        }
                    />

                    {/* Mounted before it has content, so the change of type is announced. */}
                    <output className="block">
                        {typeNotCovered && (
                            <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel bg-surface-sunken px-6 py-5">
                                <p className="max-w-[720px] text-body text-ink-secondary">
                                    <strong className="font-semibold text-ink">
                                        {t(
                                            `providerDirectory.page.map.typeNotCovered.${type}.title`,
                                        )}
                                    </strong>{" "}
                                    {t(`providerDirectory.page.map.typeNotCovered.${type}.text`)}
                                </p>
                                {type !== "DEALER" && (
                                    <Button variant="secondary" onClick={showDealers}>
                                        {t("providerDirectory.page.map.showDealers")}
                                    </Button>
                                )}
                            </div>
                        )}
                    </output>
                </section>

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
                        className="mb-9 rounded-panel shadow-ring sm:mb-16 sm:py-16"
                    />
                )}

                {rows.length > 0 && (
                    <CountryCoverageList rows={rows} type={type} countryHref={countryHref} />
                )}

                <FindDealerSection
                    search={search}
                    coverage={coverage}
                    places={places}
                    onSearchChange={onSearchChange}
                />

                <MissingDealerSection />

                {coverage && (
                    <p className="mt-6 max-w-[760px] text-meta text-ink-muted">
                        {t("providerDirectory.page.asOf", {
                            date: formatShortDate(coverage.asOf, language, "UTC"),
                        })}
                    </p>
                )}
            </div>
        </div>
    );
}

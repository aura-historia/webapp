import { useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { type ReactNode, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import {
    COUNTRY_SHAPE_FRAME,
    WORLD_COUNTRY_SHAPES,
} from "@/data/internal/geography/CountryShapes.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import { countryPlacesQueryOptions, type Place } from "@/features/geography/api/placeQueries.ts";
import { CoverageCountryLayer } from "@/features/provider-directory/components/coverage-map/CoverageCountryLayer.tsx";
import {
    CoverageHatchPattern,
    CoverageMapLegend,
} from "@/features/provider-directory/components/coverage-map/CoverageMapLegend.tsx";
import { CoverageMapPanel } from "@/features/provider-directory/components/coverage-map/CoverageMapPanel.tsx";
import {
    COVERAGE_MAP_AREAS,
    type CoverageMapArea,
} from "@/features/provider-directory/config/coverageMapAreas.ts";
import {
    buildCoverageMapModel,
    type CoverageMapModel,
    type CoverageMapType,
    getCoveragePanelState,
} from "@/features/provider-directory/lib/coverageMapModel.ts";
import { useCoverageMapSelection } from "@/features/provider-directory/hooks/useCoverageMapSelection.ts";
import { observeScrollFade } from "@/lib/ui/scrollFade.ts";
import { cn, formatNumber, formatShortDate } from "@/lib/utils.ts";

/**
 * - `interactive`: area tabs, countries with sources as links, the panel over the map's lower
 *   left once the map is 960px wide and under it when narrower (the provider directory).
 * - `compact`: the same, with the panel always under the map.
 * - `teaser`: the coloured map and legend only, hidden from assistive technology and without
 *   tab stops (the landing page, whose text says the same). It loads no place names.
 */
export type CoverageMapVariant = "interactive" | "compact" | "teaser";

type CommonProps = {
    /**
     * One coverage snapshot. Without it (loading or failed), the map draws plain outlines and
     * shows no panel; the page's country list carries the figures.
     */
    readonly coverage?: ListingSourceCoverage;
    /** The type the host's Dealers | Auction houses switch has chosen. */
    readonly type: CoverageMapType;
    readonly className?: string;
};

export type CoverageMapProps = CommonProps &
    (
        | { readonly variant: "teaser" }
        | {
              readonly variant?: "interactive" | "compact";
              /** The country page a covered country and the panel link to. */
              readonly countryHref: (country: Place<CountryCode>) => string;
              /** The panel's first country; by default the one with most sources of the type. */
              readonly initialCountry?: CountryCode;
              /** The legend's "How we estimate" control. */
              readonly estimateInfo?: ReactNode;
          }
    );

const ASPECT_RATIO = `${COUNTRY_SHAPE_FRAME.width} / ${COUNTRY_SHAPE_FRAME.height}`;

const NO_PLACES: ReadonlyMap<CountryCode, Place<CountryCode>> = new Map();

/** The map's views, as pressed pills in a row that scrolls sideways on phones. */
function CoverageAreaTabs({
    area,
    onChange,
}: {
    readonly area: CoverageMapArea;
    readonly onChange: (area: CoverageMapArea) => void;
}) {
    const { t } = useTranslation();
    return (
        <fieldset
            ref={observeScrollFade}
            className="scroll-fade-x m-0 flex max-w-full min-w-0 gap-1 overflow-x-auto overscroll-x-contain rounded-pill border-0 bg-surface-sunken p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            <legend className="sr-only">{t("providerDirectory.coverageMap.areaLabel")}</legend>
            {COVERAGE_MAP_AREAS.map(({ id }) => (
                <button
                    key={id}
                    type="button"
                    aria-pressed={id === area}
                    onClick={() => onChange(id)}
                    className="focus-ring h-9 flex-none cursor-pointer rounded-pill px-3.5 text-meta whitespace-nowrap text-ink-secondary transition-colors hover:text-ink aria-pressed:bg-surface-raised aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-ring"
                >
                    {t(`providerDirectory.coverageMap.areas.${id}`)}
                </button>
            ))}
        </fieldset>
    );
}

/**
 * The coverage map (Redesign, Providers page, "Coverage map"): every country coloured by the
 * share of its estimated eligible sources of `type` that Aura Historia monitors, hatched where
 * none are, with a panel for the country in focus. Outlines are generated at build time
 * (`WORLD_COUNTRY_SHAPES`), so the map needs no tiles, no map library and no consent, and the
 * server renders the same markup the browser hydrates: the first country and every figure come
 * from the snapshot, never from the browser.
 */
export function CoverageMap(props: CoverageMapProps) {
    const { coverage, type, className } = props;
    const teaser = props.variant === "teaser";
    const compact = props.variant === "compact";
    const countryHref = teaser ? undefined : props.countryHref;
    const { t, i18n } = useTranslation();
    const language = i18n.language;
    const { data: places } = useQuery({
        ...countryPlacesQueryOptions(language),
        enabled: !teaser,
    });
    const placeByCode = useMemo(
        () => (places ? new Map(places.map((place) => [place.code, place])) : NO_PLACES),
        [places],
    );
    const model = useMemo(
        () => (coverage ? buildCoverageMapModel(coverage, type) : undefined),
        [coverage, type],
    );
    const [area, setArea] = useState<CoverageMapArea>("world");
    const { selected, focusVisible, onAction, routerClick } = useCoverageMapSelection({
        enabled: !teaser,
        initialCountry: teaser ? undefined : props.initialCountry,
        defaultCountry: model?.defaultCountry,
    });
    const baseId = useId().replace(/[^\w-]/g, "");
    const mapHatchId = `coverage-hatch-${baseId}`;
    const legendHatchId = `coverage-legend-hatch-${baseId}`;

    const viewBox =
        COVERAGE_MAP_AREAS.find((candidate) => candidate.id === area)?.viewBox ??
        COVERAGE_MAP_AREAS[0].viewBox;
    const hatchScale = Number(viewBox.split(" ")[2]) / COUNTRY_SHAPE_FRAME.width;
    const format = (value: number) => formatNumber(value, language);
    const sourcesLabel = (count: number) =>
        t(`providerDirectory.coverageMap.counts.${type}`, { count, value: format(count) });

    const selectedShape = selected
        ? WORLD_COUNTRY_SHAPES.find((shape) => shape.country === selected)
        : undefined;
    const selectedPlace = selected ? placeByCode.get(selected) : undefined;
    const panelState = model && selected ? getCoveragePanelState(model, selected) : undefined;

    return (
        <figure
            aria-hidden={teaser || undefined}
            className={cn(
                "relative m-0 overflow-hidden rounded-figure bg-surface-raised text-ink shadow-ring",
                // Only this container lets the panel float; `compact` keeps it under the map.
                !compact && "@container/coverage",
                className,
            )}
        >
            {!teaser && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
                    <CoverageAreaTabs area={area} onChange={setArea} />
                    {coverage && (
                        <MonoLabel size="label" className="text-ink-muted">
                            {t("providerDirectory.coverageMap.asOf", {
                                date: formatShortDate(coverage.asOf, language, "UTC"),
                            })}
                        </MonoLabel>
                    )}
                </div>
            )}
            <div className="relative">
                <svg
                    viewBox={viewBox}
                    role={teaser ? undefined : "group"}
                    aria-label={teaser ? undefined : mapLabel(t, model, type, sourcesLabel, format)}
                    // The colours are the information: forced colours keep them.
                    className={cn(
                        "block h-auto w-full forced-color-adjust-none",
                        teaser && "pointer-events-none",
                    )}
                    style={{ aspectRatio: ASPECT_RATIO }}
                >
                    <defs>
                        <CoverageHatchPattern id={mapHatchId} scale={hatchScale} />
                    </defs>
                    <CoverageCountryLayer
                        model={model}
                        type={type}
                        places={placeByCode}
                        hatchId={mapHatchId}
                        countryHref={countryHref}
                        onAction={teaser ? undefined : onAction}
                    />
                    {selectedShape && focusVisible && (
                        // Keyboard focus: a light halo under an ink line, clear on every fill.
                        <path
                            d={selectedShape.d}
                            className="pointer-events-none fill-none stroke-surface-raised stroke-[5px]"
                            vectorEffect="non-scaling-stroke"
                            strokeLinejoin="round"
                        />
                    )}
                    {selectedShape && (
                        <path
                            d={selectedShape.d}
                            className={cn(
                                "pointer-events-none fill-none stroke-ink",
                                focusVisible ? "stroke-[2.6px]" : "stroke-[1.8px]",
                            )}
                            vectorEffect="non-scaling-stroke"
                            strokeLinejoin="round"
                        />
                    )}
                </svg>
                {!teaser && (
                    // Mounted before it has content, so the first country is announced too.
                    <aside
                        aria-live="polite"
                        aria-atomic="true"
                        hidden={!(panelState && selectedPlace)}
                        // Under the map: an inline row of the figure, behind a hairline. Floating
                        // over a map at least 960px wide: the raised card of the design.
                        className="flex flex-col gap-2 border-t border-line-subtle px-4 py-4 sm:px-6 @min-[60rem]/coverage:absolute @min-[60rem]/coverage:bottom-5 @min-[60rem]/coverage:left-5 @min-[60rem]/coverage:w-60 @min-[60rem]/coverage:gap-3 @min-[60rem]/coverage:rounded-panel @min-[60rem]/coverage:border-t-0 @min-[60rem]/coverage:bg-surface-raised @min-[60rem]/coverage:p-5 @min-[60rem]/coverage:shadow-menu"
                    >
                        {panelState && selectedPlace && (
                            <CoverageMapPanel
                                state={panelState}
                                type={type}
                                countryName={selectedPlace.name}
                                dealerCountries={model?.dealerCountries ?? 0}
                                countryHref={props.countryHref(selectedPlace)}
                                onCountryLinkClick={(event) =>
                                    routerClick(event, props.countryHref(selectedPlace))
                                }
                            />
                        )}
                    </aside>
                )}
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line-subtle px-4 pt-4 pb-5 sm:px-6">
                <CoverageMapLegend
                    type={type}
                    hatchId={legendHatchId}
                    estimateInfo={teaser ? undefined : props.estimateInfo}
                />
                <CoverageMapFootnote
                    model={model}
                    type={type}
                    holdLine={teaser}
                    emptyLabel={sourcesLabel(0)}
                />
            </figcaption>
        </figure>
    );
}

/**
 * What the map counts, or that the type has no sources yet. Without a snapshot there is nothing to
 * say; with `holdLine` (the teaser, whose host loads the snapshot after mount) the footnote is
 * rendered hidden, so the caption keeps its height when the colours arrive.
 */
function CoverageMapFootnote({
    model,
    type,
    holdLine,
    emptyLabel,
}: {
    readonly model: CoverageMapModel | undefined;
    readonly type: CoverageMapType;
    readonly holdLine: boolean;
    readonly emptyLabel: string;
}) {
    const { t } = useTranslation();
    if (!model && !holdLine) return null;
    return (
        <span className={cn("text-meta text-ink-muted", !model && "invisible")}>
            {model?.monitored === 0
                ? emptyLabel
                : t(`providerDirectory.coverageMap.footnote.${type}`)}
        </span>
    );
}

function mapLabel(
    t: TFunction,
    model: CoverageMapModel | undefined,
    type: CoverageMapType,
    sourcesLabel: (count: number) => string,
    format: (value: number) => string,
): string {
    if (!model) return t("providerDirectory.coverageMap.mapLabelEmpty");
    if (model.monitoredInCountries === 0) {
        return t(`providerDirectory.coverageMap.mapLabelNone.${type}`);
    }
    return t(`providerDirectory.coverageMap.mapLabel.${type}`, {
        sources: sourcesLabel(model.monitoredInCountries),
        countries: t("providerDirectory.coverageMap.counts.countries", {
            count: model.coveredCountries,
            value: format(model.coveredCountries),
        }),
    });
}

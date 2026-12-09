import { useNavigate } from "@tanstack/react-router";
import type { TFunction } from "i18next";
import { type MouseEvent, type ReactNode, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import {
    COUNTRY_SHAPE_FRAME,
    type CountryShape,
    WORLD_COUNTRY_SHAPES,
} from "@/data/internal/geography/CountryShapes.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import { type Place, useCountryPlaces } from "@/features/geography/api/placeQueries.ts";
import {
    CoverageMapLegend,
    CoverageHatchPattern,
} from "@/features/provider-directory/components/coverage-map/CoverageMapLegend.tsx";
import { CoverageMapPanel } from "@/features/provider-directory/components/coverage-map/CoverageMapPanel.tsx";
import {
    COVERAGE_MAP_AREAS,
    type CoverageMapArea,
} from "@/features/provider-directory/config/coverageMapAreas.ts";
import { coverageColor } from "@/features/provider-directory/lib/coverageColor.ts";
import {
    buildCoverageMapModel,
    type CountryOnMap,
    type CoverageMapModel,
    type CoverageMapType,
    getCountryOnMap,
    getCoveragePanelState,
} from "@/features/provider-directory/lib/coverageMapModel.ts";
import { observeScrollFade } from "@/lib/ui/scrollFade.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

/**
 * - `interactive`: area tabs, countries with sources as links, the panel beside the map from
 *   640px and under it on phones (the provider directory).
 * - `compact`: the same, with the panel always under the map (a phone layout in a wide frame).
 * - `teaser`: the coloured map and legend only, hidden from assistive technology and without
 *   tab stops (the landing page, whose text says the same).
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

/** Sends an unmodified primary click through the router; others keep the browser's behaviour. */
function useRouterClick() {
    const navigate = useNavigate();
    return (event: MouseEvent<Element>, href: string) => {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }
        event.preventDefault();
        void navigate({ href });
    };
}

function countryFill(entry: CountryOnMap | undefined, hatchFill: string) {
    if (!entry) return { className: "fill-surface-sunken" };
    switch (entry.status) {
        case "covered":
            return { style: { fill: coverageColor(entry.share ?? 0) } };
        case "noEstimate":
            return { className: "fill-surface-raised stroke-ink-muted" };
        case "notCovered":
            return { style: { fill: hatchFill } };
    }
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
    const { t, i18n } = useTranslation();
    const language = i18n.language;
    const { data: places } = useCountryPlaces(language);
    const placeByCode = useMemo(
        () => new Map((places ?? []).map((place) => [place.code, place])),
        [places],
    );
    const model = useMemo(
        () => (coverage ? buildCoverageMapModel(coverage, type) : undefined),
        [coverage, type],
    );
    const [area, setArea] = useState<CoverageMapArea>("world");
    const [picked, setPicked] = useState<CountryCode | undefined>(
        teaser ? undefined : props.initialCountry,
    );
    const selected = teaser ? undefined : (picked ?? model?.defaultCountry);
    const pointer = useRef<{ type: string; selected?: CountryCode }>({ type: "" });
    const routerClick = useRouterClick();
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

    const countryHref = (place: Place<CountryCode>) =>
        teaser ? undefined : props.countryHref(place);

    function countryLabel(name: string, entry: CountryOnMap): string {
        if (entry.status === "covered") {
            return t("providerDirectory.coverageMap.countryLabel.covered", {
                country: name,
                sources: sourcesLabel(entry.monitored),
                estimated: format(entry.estimated ?? 0),
            });
        }
        return entry.status === "noEstimate"
            ? t("providerDirectory.coverageMap.countryLabel.noEstimate", {
                  country: name,
                  sources: sourcesLabel(entry.monitored),
              })
            : t("providerDirectory.coverageMap.countryLabel.notCovered", { country: name });
    }

    function renderCountry(shape: CountryShape, index: number) {
        const code = shape.country;
        const entry = model && code ? getCountryOnMap(model, code) : undefined;
        const fill = countryFill(entry, `url(#${mapHatchId})`);
        const place = code ? placeByCode.get(code) : undefined;
        const key = code ?? `uncoded-${index}`;
        const pathClass = cn(
            "stroke-surface-raised stroke-[0.7px] transition-[stroke-width] motion-reduce:transition-none",
            fill.className,
        );
        const pathProps = {
            d: shape.d,
            style: fill.style,
            vectorEffect: "non-scaling-stroke",
            strokeLinejoin: "round",
        } as const;

        if (teaser || !model || !code || !place || !entry) {
            return <path key={key} className={pathClass} {...pathProps} />;
        }
        const select = () => setPicked(code);
        const onPointerEnter = (event: { pointerType: string }) => {
            if (event.pointerType === "mouse") select();
        };
        const href = entry.monitored > 0 ? countryHref(place) : undefined;
        if (!href) {
            return (
                // biome-ignore lint/a11y/noStaticElementInteractions: hover and tap only fill the panel; keyboard readers get every country from the page's country list.
                <path
                    key={key}
                    className={cn(
                        pathClass,
                        "cursor-pointer hover:stroke-ink hover:stroke-[1.8px]",
                    )}
                    onPointerEnter={onPointerEnter}
                    onClick={select}
                    {...pathProps}
                >
                    <title>{countryLabel(place.name, entry)}</title>
                </path>
            );
        }
        return (
            <a
                key={key}
                href={href}
                aria-label={countryLabel(place.name, entry)}
                className="group cursor-pointer outline-none"
                onPointerEnter={onPointerEnter}
                onPointerDown={(event) => {
                    pointer.current = { type: event.pointerType, selected };
                }}
                onFocus={select}
                onClick={(event) => {
                    const { type: pointerType, selected: before } = pointer.current;
                    pointer.current = { type: "" };
                    // A tap first shows the country in the panel; a second tap follows the link.
                    if (pointerType !== "" && pointerType !== "mouse" && before !== code) {
                        event.preventDefault();
                        select();
                        return;
                    }
                    routerClick(event, href);
                }}
            >
                <path
                    className={cn(
                        pathClass,
                        "group-hover:stroke-ink group-hover:stroke-[1.8px] group-focus-visible:stroke-ink group-focus-visible:stroke-[2.6px]",
                    )}
                    {...pathProps}
                />
            </a>
        );
    }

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
                className,
            )}
        >
            {!teaser && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
                    <div
                        role="group"
                        aria-label={t("providerDirectory.coverageMap.areaLabel")}
                        ref={observeScrollFade}
                        className="scroll-fade-x flex max-w-full gap-1 overflow-x-auto overscroll-x-contain rounded-pill bg-surface-sunken p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                        {COVERAGE_MAP_AREAS.map(({ id }) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={id === area}
                                onClick={() => setArea(id)}
                                className="focus-ring h-9 flex-none cursor-pointer rounded-pill px-3.5 text-meta whitespace-nowrap text-ink-secondary transition-colors hover:text-ink aria-pressed:bg-surface-raised aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-ring"
                            >
                                {t(`providerDirectory.coverageMap.areas.${id}`)}
                            </button>
                        ))}
                    </div>
                    {coverage && (
                        <MonoLabel size="label" className="text-ink-muted">
                            {t("providerDirectory.coverageMap.asOf", {
                                date: new Intl.DateTimeFormat(language, {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                    timeZone: "UTC",
                                }).format(coverage.asOf),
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
                    className={cn("block h-auto w-full", teaser && "pointer-events-none")}
                    style={{ aspectRatio: ASPECT_RATIO }}
                >
                    <defs>
                        <CoverageHatchPattern id={mapHatchId} scale={hatchScale} />
                    </defs>
                    {WORLD_COUNTRY_SHAPES.map(renderCountry)}
                    {selectedShape && (
                        <path
                            d={selectedShape.d}
                            className="pointer-events-none fill-none stroke-ink stroke-[1.8px]"
                            vectorEffect="non-scaling-stroke"
                            strokeLinejoin="round"
                        />
                    )}
                </svg>
                {!teaser && (
                    // Mounted before it has content, so the first country is announced too.
                    <aside
                        aria-live="polite"
                        hidden={!(panelState && selectedPlace)}
                        className={cn(
                            "mx-4 mb-4 flex flex-col gap-3 rounded-panel bg-surface-raised p-5 shadow-menu",
                            !compact && "sm:absolute sm:bottom-5 sm:left-5 sm:m-0 sm:w-60",
                        )}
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
                {model && (
                    <span className="text-meta text-ink-muted">
                        {model.monitored === 0
                            ? sourcesLabel(0)
                            : t(`providerDirectory.coverageMap.footnote.${type}`)}
                    </span>
                )}
            </figcaption>
        </figure>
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
    if (model.monitored === 0) return t(`providerDirectory.coverageMap.mapLabelNone.${type}`);
    return t(`providerDirectory.coverageMap.mapLabel.${type}`, {
        sources: sourcesLabel(model.monitored),
        countries: t("providerDirectory.coverageMap.counts.countries", {
            count: model.coveredCountries,
            value: format(model.coveredCountries),
        }),
    });
}

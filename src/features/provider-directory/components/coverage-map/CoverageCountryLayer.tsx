import type { MouseEvent } from "react";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
    type CountryShape,
    WORLD_COUNTRY_SHAPES,
} from "@/data/internal/geography/CountryShapes.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { Place } from "@/features/geography/api/placeQueries.ts";
import { coverageColor } from "@/features/provider-directory/lib/coverageColor.ts";
import {
    type CountryOnMap,
    type CoverageMapModel,
    type CoverageMapType,
    getCountryOnMap,
} from "@/features/provider-directory/lib/coverageMapModel.ts";
import { cn } from "@/lib/utils.ts";

/** What the reader does to a country; the map decides what it means for the panel. */
export type CountryAction =
    | { readonly kind: "hoverStart"; readonly country: CountryCode }
    | { readonly kind: "hoverEnd" }
    | { readonly kind: "select"; readonly country: CountryCode }
    | { readonly kind: "pointerDown"; readonly country: CountryCode; readonly pointerType: string }
    | { readonly kind: "focus"; readonly country: CountryCode; readonly focusVisible: boolean }
    | { readonly kind: "blur" }
    | {
          readonly kind: "linkClick";
          readonly country: CountryCode;
          readonly href: string;
          readonly event: MouseEvent<Element>;
      };

const STROKE = {
    vectorEffect: "non-scaling-stroke",
    strokeLinejoin: "round",
} as const;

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

function isFocusVisible(element: Element): boolean {
    try {
        return element.matches(":focus-visible");
    } catch {
        return true;
    }
}

/**
 * Every country of the coverage map. Memoised apart from the selection, so hovering or focusing
 * a country re-renders only the outline drawn over it and the panel, not 175 paths.
 *
 * Countries with sources become links (when `countryHref` is given and the names have loaded),
 * named with their figures; countries without are plain paths whose hover or tap fills the panel.
 */
export const CoverageCountryLayer = memo(function CoverageCountryLayer({
    model,
    type,
    places,
    hatchId,
    countryHref,
    onAction,
}: {
    /** Without a snapshot every country is a plain outline. */
    readonly model?: CoverageMapModel;
    readonly type: CoverageMapType;
    readonly places: ReadonlyMap<CountryCode, Place<CountryCode>>;
    readonly hatchId: string;
    /** Absent in the teaser: nothing is interactive. */
    readonly countryHref?: (country: Place<CountryCode>) => string;
    readonly onAction?: (action: CountryAction) => void;
}) {
    const { t, i18n } = useTranslation();
    const number = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
    const sourcesLabel = (count: number) =>
        t(`providerDirectory.coverageMap.counts.${type}`, {
            count,
            value: number.format(count),
        });

    function countryLabel(name: string, entry: CountryOnMap): string {
        switch (entry.status) {
            case "covered":
                return t(`providerDirectory.coverageMap.countryLabel.covered.${type}`, {
                    country: name,
                    sources: sourcesLabel(entry.monitored),
                    estimated: number.format(entry.estimated ?? 0),
                });
            case "noEstimate":
                return t("providerDirectory.coverageMap.countryLabel.noEstimate", {
                    country: name,
                    sources: sourcesLabel(entry.monitored),
                });
            case "notCovered":
                return t("providerDirectory.coverageMap.countryLabel.notCovered", {
                    country: name,
                });
        }
    }

    function renderCountry(shape: CountryShape, index: number) {
        const code = shape.country;
        const entry = model && code ? getCountryOnMap(model, code) : undefined;
        const fill = countryFill(entry, `url(#${hatchId})`);
        const place = code ? places.get(code) : undefined;
        const key = code ?? `uncoded-${index}`;
        const pathClass = cn(
            "stroke-surface-raised stroke-[0.7px] transition-[stroke-width] motion-reduce:transition-none",
            fill.className,
        );

        if (!countryHref || !onAction || !code || !place || !entry) {
            return (
                <path key={key} d={shape.d} className={pathClass} style={fill.style} {...STROKE} />
            );
        }
        const onPointerEnter = (event: { pointerType: string }) => {
            if (event.pointerType === "mouse") onAction({ kind: "hoverStart", country: code });
        };
        const onPointerLeave = () => onAction({ kind: "hoverEnd" });
        const href = entry.monitored > 0 ? countryHref(place) : undefined;
        if (!href) {
            return (
                // biome-ignore lint/a11y/noStaticElementInteractions: hover and tap only fill the panel; keyboard readers get every country from the page's country list.
                <path
                    key={key}
                    d={shape.d}
                    className={cn(
                        pathClass,
                        "cursor-pointer hover:stroke-ink hover:stroke-[1.8px]",
                    )}
                    style={fill.style}
                    onPointerEnter={onPointerEnter}
                    onPointerLeave={onPointerLeave}
                    onClick={() => onAction({ kind: "select", country: code })}
                    {...STROKE}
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
                // The map draws the focus itself, over every neighbour (see `CoverageMap`).
                className="group cursor-pointer outline-none"
                onPointerEnter={onPointerEnter}
                onPointerLeave={onPointerLeave}
                onPointerDown={(event) =>
                    onAction({ kind: "pointerDown", country: code, pointerType: event.pointerType })
                }
                onFocus={(event) =>
                    onAction({
                        kind: "focus",
                        country: code,
                        focusVisible: isFocusVisible(event.currentTarget),
                    })
                }
                onBlur={() => onAction({ kind: "blur" })}
                onClick={(event) => onAction({ kind: "linkClick", country: code, href, event })}
            >
                <path
                    d={shape.d}
                    className={cn(pathClass, "group-hover:stroke-ink group-hover:stroke-[1.8px]")}
                    style={fill.style}
                    {...STROKE}
                />
            </a>
        );
    }

    return <>{WORLD_COUNTRY_SHAPES.map((shape, index) => renderCountry(shape, index))}</>;
});

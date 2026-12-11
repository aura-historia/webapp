import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import {
    BreadcrumbItem,
    Breadcrumbs,
    breadcrumbLinkClass,
} from "@/components/common/Breadcrumbs.tsx";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import type { PlaceLocative } from "@/data/internal/geography/PlaceLocative.ts";
import {
    type CoverageEstimateDate,
    CoverageEstimateInfo,
} from "@/features/provider-directory/components/CoverageEstimateInfo.tsx";
import { PlaceLink } from "@/features/provider-directory/components/place/PlaceLink.tsx";
import { Figure } from "@/features/provider-directory/components/ProviderDirectoryHeader.tsx";
import { coverageColor } from "@/features/provider-directory/lib/coverageColor.ts";
import {
    type PlaceDirectory,
    type PlaceTrail,
    placeAncestors,
    placeOf,
    placeSegments,
} from "@/features/provider-directory/lib/placeDirectory.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

/** Ancestors are not the current page: only an exact match marks a link active. */
const EXACT = { exact: true } as const;

/** The share bar's least width, so a small share stays visible, as on the map's panel. */
const MIN_BAR_PERCENT = 2;

/** Columns of the figures row by the number of figures (Tailwind needs whole class names). */
const FIGURE_COLUMNS: Readonly<Record<number, string>> = {
    1: "grid-cols-1",
    2: "grid-cols-2",
    3: "grid-cols-3",
};

/**
 * The breadcrumb from the directory to the page's place; the place itself is the current page.
 * The route's breadcrumb structured data lists the same items.
 */
export function PlaceBreadcrumb({ trail }: { readonly trail: PlaceTrail }) {
    const { t } = useTranslation();
    return (
        <Breadcrumbs className="pt-6 sm:pt-7">
            <BreadcrumbItem>
                <Link
                    to="/$lng/providers"
                    from="/$lng"
                    params={true}
                    activeOptions={EXACT}
                    className={breadcrumbLinkClass()}
                >
                    {t("providerDirectory.page.eyebrow")}
                </Link>
            </BreadcrumbItem>
            {placeAncestors(trail).map((ancestor) => (
                <BreadcrumbItem key={ancestor.code}>
                    <PlaceLink segments={ancestor.segments} className={breadcrumbLinkClass()}>
                        {ancestor.name}
                    </PlaceLink>
                </BreadcrumbItem>
            ))}
            <BreadcrumbItem>
                <PlaceLink
                    segments={placeSegments(trail)}
                    aria-current="page"
                    className={breadcrumbLinkClass(true)}
                >
                    {placeOf(trail).name}
                </PlaceLink>
            </BreadcrumbItem>
        </Breadcrumbs>
    );
}

/** "Dealers in *Bavaria.*", "Händler in der *Schweiz.*": the page's headline. */
export function PlaceTitle({
    locative,
    className,
}: {
    readonly locative: PlaceLocative;
    readonly className?: string;
}) {
    return (
        <h1 className={cn("font-serif font-normal text-balance [&_em]:italic", className)}>
            <Trans
                i18nKey="providerDirectory.place.title"
                values={{ prefix: locative.prefix, name: locative.name }}
                components={HEADLINE_COMPONENTS}
            />
        </h1>
    );
}

/** "in Bavaria", "aux Pays-Bas": the locative as one phrase, for sentences. */
export function locativePhrase(locative: PlaceLocative): string {
    return `${locative.prefix}${locative.name}`;
}

/**
 * A place page's opener (Redesign, "Provider directory · Country page" and "States" 06–07): the
 * breadcrumb, eyebrow, "Dealers in *Bavaria.*", the lead and the figures labelled "monitored". A
 * country page adds its estimate of eligible dealers and the share bar, coloured like the map;
 * a region page has no map and no estimate. The place follows its preposition as each language
 * has it ("in der Schweiz", "aux Pays-Bas"; `loadPlaceLocative`). Without a snapshot the lead names
 * no number and the figures are left out.
 */
export function PlaceHeader({
    trail,
    locative,
    directory,
}: {
    readonly trail: PlaceTrail;
    readonly locative: PlaceLocative;
    readonly directory: PlaceDirectory | undefined;
}) {
    const { t, i18n } = useTranslation();
    const format = (value: number) => formatNumber(value, i18n.language);
    const place = placeOf(trail).name;
    const isCountry = trail.regions.length === 0;
    const regions = directory?.subPlaces.length ?? 0;
    const dealers = t("providerDirectory.page.dealersCount", {
        count: directory?.dealers ?? 0,
        value: format(directory?.dealers ?? 0),
    });
    const inPlace = locativePhrase(locative);
    let lead = t("providerDirectory.place.lead.fallback", { place: inPlace });
    if (directory && regions > 0) {
        lead = t("providerDirectory.place.lead.withRegions", {
            place: inPlace,
            dealers,
            regions: t("providerDirectory.place.regionsCount", {
                count: regions,
                value: format(regions),
            }),
        });
    } else if (directory) {
        lead = t("providerDirectory.place.lead.dealers", { place: inPlace, dealers });
    }

    return (
        <>
            <PlaceBreadcrumb trail={trail} />
            <header className="grid grid-cols-1 items-end gap-x-[clamp(40px,6vw,96px)] gap-y-7 border-b border-line pt-5 pb-7 sm:gap-y-9 sm:pt-7 sm:pb-9 lg:grid-cols-2">
                <div className="flex flex-col gap-4 sm:gap-5">
                    <MonoLabel as="p" size="eyebrow" className="text-brass-ink">
                        {t("providerDirectory.place.eyebrow", { place })}
                    </MonoLabel>
                    <PlaceTitle locative={locative} className="text-display-section" />
                    <p className="max-w-[600px] text-body text-pretty text-ink-secondary sm:text-body-lg">
                        {lead}
                    </p>
                </div>
                {directory && (
                    <div className="flex flex-col gap-3 border-t border-line pt-4 sm:gap-5 sm:pt-5">
                        <dl
                            className={cn(
                                "m-0 grid gap-3 sm:gap-6",
                                FIGURE_COLUMNS[(isCountry ? 2 : 1) + (regions > 0 ? 1 : 0)],
                            )}
                        >
                            <Figure
                                label={t("providerDirectory.page.figures.dealers")}
                                shortLabel={t("providerDirectory.page.figures.dealersShort")}
                                value={format(directory.dealers)}
                            />
                            {isCountry && (
                                <Figure
                                    label={t(
                                        "providerDirectory.coverageMap.panel.estimated.DEALER",
                                    )}
                                    value={
                                        directory.estimated === undefined
                                            ? t("providerDirectory.coverageMap.panel.noEstimate")
                                            : t(
                                                  "providerDirectory.coverageMap.panel.estimateValue",
                                                  {
                                                      value: format(directory.estimated),
                                                  },
                                              )
                                    }
                                    muted={directory.estimated === undefined}
                                />
                            )}
                            {regions > 0 && (
                                <Figure
                                    label={t("providerDirectory.place.figures.regions")}
                                    value={format(regions)}
                                />
                            )}
                        </dl>
                        {directory.share !== undefined && (
                            <ShareBar
                                share={directory.share}
                                place={inPlace}
                                estimate={
                                    directory.estimatedAt && {
                                        country: place,
                                        estimatedAt: directory.estimatedAt,
                                    }
                                }
                            />
                        )}
                    </div>
                )}
            </header>
        </>
    );
}

/**
 * The country's share of its estimated eligible dealers, in the map's colour, with its sentence
 * and "How we estimate", whose panel gives the estimate's date.
 */
function ShareBar({
    share,
    place,
    estimate,
}: {
    readonly share: number;
    readonly place: string;
    readonly estimate?: CoverageEstimateDate;
}) {
    const { t, i18n } = useTranslation();
    const percent = Math.round(share * 100);
    return (
        <div className="flex flex-col gap-1.5">
            <div
                aria-hidden="true"
                className="h-1.5 overflow-hidden rounded-pill bg-surface-sunken"
            >
                <div
                    data-share-bar=""
                    className="h-full rounded-pill forced-color-adjust-none"
                    style={{
                        width: `${Math.max(MIN_BAR_PERCENT, percent)}%`,
                        background: coverageColor(share),
                    }}
                />
            </div>
            <p className="text-meta text-ink-secondary">
                {share >= 1
                    ? t("providerDirectory.place.shareFull", { place })
                    : t("providerDirectory.place.share", {
                          place,
                          value: formatNumber(percent, i18n.language),
                      })}{" "}
                <CoverageEstimateInfo layout="inline" estimate={estimate} />
            </p>
        </div>
    );
}

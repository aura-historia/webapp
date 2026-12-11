import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { LandingSection } from "@/components/common/LandingSection.tsx";
import { HEADLINE_COMPONENTS, SectionHeading } from "@/components/common/SectionHeading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
    countDealerCountries,
    type ListingSourceCoverage,
} from "@/data/internal/shop/ListingSourceCoverage.ts";
import { LANDING_PAGE_FRAGMENTS } from "@/features/landing/config/landingPageFragments.ts";
import { providerCoverageQueryOptions } from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import { CoverageMap } from "@/features/provider-directory/components/coverage-map/CoverageMap.tsx";
import { CoverageEstimateInfo } from "@/features/provider-directory/components/CoverageEstimateInfo.tsx";
import { cn, formatNumber } from "@/lib/utils.ts";

// The figures and their skeleton share one ruled row whose height holds a figure and two label
// lines, so nothing below moves when the figures arrive:
//   phones:  1px rule + 16px + 37.4px figure + 2px gap + 30.8px (2 × 11px × 1.4) = 87.2px
//   ≥ 640px: 1px rule + 20px + 58.24px figure + 6px gap + 30.8px = 116.04px
const FIGURES_CLASS =
    "m-0 grid min-h-[87.2px] grid-cols-3 gap-3 border-t border-line pt-4 sm:min-h-[116.04px] sm:gap-6 sm:pt-5";
const FIGURE_CLASS = "flex flex-col-reverse justify-end gap-0.5 sm:gap-1.5";
const FIGURE_VALUE_CLASS = "m-0 font-serif text-stat sm:text-display-rail";

const SKELETON_FIGURES = [
    { key: "dealers", value: "w-[70%]", label: "w-[80%]" },
    { key: "countries", value: "w-[40%]", label: "w-[60%]" },
    { key: "auctionHouses", value: "w-[30%]", label: "w-[90%]" },
] as const;

const INLINE_LINK_CLASS =
    "focus-ring rounded-xs underline decoration-line-strong underline-offset-3 transition-colors hover:text-brass-ink hover:decoration-current";

function Figure({
    label,
    shortLabel,
    value,
    muted = false,
}: {
    readonly label: string;
    /** The label on phones, where three labels share one row. */
    readonly shortLabel?: string;
    readonly value: string;
    readonly muted?: boolean;
}) {
    // A long word ("Comerciantes") breaks rather than overrun its column on the narrowest phones.
    return (
        <div className={FIGURE_CLASS}>
            <MonoLabel as="dt" size="label" className="wrap-break-word text-ink-muted">
                {shortLabel ? (
                    <>
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="max-sm:hidden">{label}</span>
                    </>
                ) : (
                    label
                )}
            </MonoLabel>
            <dd className={cn(FIGURE_VALUE_CLASS, muted && "text-ink-muted")}>{value}</dd>
        </div>
    );
}

/** Monitored dealers, the countries they are in, and auction houses (muted while there are none). */
function CoverageFigures({ coverage }: { readonly coverage: ListingSourceCoverage }) {
    const { t, i18n } = useTranslation();
    const format = (value: number) => formatNumber(value, i18n.language);
    const auctionHouses = coverage.total.byType.AUCTION_HOUSE;

    return (
        <dl className={FIGURES_CLASS}>
            <Figure
                label={t("landingPage.coverage.figures.dealers")}
                value={format(coverage.total.byType.DEALER)}
            />
            <Figure
                label={t("landingPage.coverage.figures.countries")}
                value={format(countDealerCountries(coverage))}
            />
            <Figure
                label={
                    auctionHouses === 0
                        ? t("landingPage.coverage.figures.auctionHousesNone")
                        : t("landingPage.coverage.figures.auctionHouses")
                }
                shortLabel={t("landingPage.coverage.figures.auctionHousesShort")}
                value={format(auctionHouses)}
                muted={auctionHouses === 0}
            />
        </dl>
    );
}

/** Holds the figures' row while the snapshot loads after mount. */
export function CoverageFiguresSkeleton() {
    return (
        <div aria-hidden="true" className={FIGURES_CLASS}>
            {SKELETON_FIGURES.map((figure) => (
                <div key={figure.key} className="flex flex-col gap-2.5">
                    <Skeleton className={cn("h-[37px] sm:h-10", figure.value)} />
                    <Skeleton className={cn("h-3", figure.label)} />
                </div>
            ))}
        </div>
    );
}

/**
 * IV — Coverage (Redesign, Landing Page, "Landing · IV Coverage"): where Aura Historia searches
 * today, with the monitored figures and the coverage map's teaser. The page is prerendered, so the
 * server renders the text, the figures' skeleton and the map's plain outlines; the coverage
 * snapshot loads after hydration and brings the figures and the colours. The lead names no
 * figure for that reason. The snapshot shares its cache entry with the provider directory.
 */
export function CoverageSection() {
    const { t } = useTranslation();
    const hydrated = useHydrated();
    const { data, isPending } = useQuery({ ...providerCoverageQueryOptions(), enabled: hydrated });
    // Never a snapshot before hydration, so the browser's first render matches the prerendered
    // HTML even when the cache already holds one.
    const coverage = hydrated ? data : undefined;

    let figures = null;
    if (coverage) figures = <CoverageFigures coverage={coverage} />;
    // No confirmed figures after a failed read: never placeholders or zeros.
    else if (!hydrated || isPending) figures = <CoverageFiguresSkeleton />;

    return (
        <LandingSection
            ground="surface"
            id={LANDING_PAGE_FRAGMENTS.coverage}
            labelledBy="coverage-heading"
            className="border-b border-line-subtle"
            containerClassName="flex flex-col gap-9 sm:gap-[clamp(36px,4vw,56px)]"
        >
            <div className="grid grid-cols-1 items-end gap-x-[clamp(48px,6vw,96px)] gap-y-9 lg:grid-cols-2">
                <div className="flex flex-col gap-6">
                    <SectionHeading
                        id="coverage-heading"
                        eyebrow={t("landingPage.coverage.eyebrow")}
                        title={
                            <Trans
                                i18nKey="landingPage.coverage.title"
                                components={HEADLINE_COMPONENTS}
                            />
                        }
                        intro={t("landingPage.coverage.lead")}
                    />
                    <Button asChild size="lg" className="sm:self-start">
                        <Link to="/$lng/providers" from="/$lng" params={true}>
                            {t("landingPage.coverage.cta")}
                            <ArrowRight aria-hidden="true" strokeWidth={1.8} />
                        </Link>
                    </Button>
                </div>
                {figures}
            </div>

            <CoverageMap variant="teaser" type="DEALER" coverage={coverage} />

            <p className="text-meta text-pretty text-ink-muted">
                {t("landingPage.coverage.caption")} <CoverageEstimateInfo layout="inline" />
                {" · "}
                <Link to="/$lng/providers" from="/$lng" params={true} className={INLINE_LINK_CLASS}>
                    {t("landingPage.coverage.captionLink")}
                </Link>
            </p>
        </LandingSection>
    );
}

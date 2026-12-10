import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

/** Countries with at least one monitored dealer. */
export function countDealerCountries(coverage: ListingSourceCoverage): number {
    return coverage.byCountry.filter(({ sources }) => sources.byType.DEALER > 0).length;
}

/**
 * A figure of a directory header: the serif value over its mono label. Values line up at the top
 * even when a label wraps to two lines.
 */
export function Figure({
    label,
    shortLabel = label,
    value,
    muted = false,
}: {
    readonly label: string;
    /** The label on phones, where the figures share one row; the full label by default. */
    readonly shortLabel?: string;
    readonly value: string;
    readonly muted?: boolean;
}) {
    return (
        <div className="flex flex-col-reverse justify-end gap-0.5 sm:gap-1">
            <MonoLabel as="dt" size="label" className="text-ink-muted">
                <span className="sm:hidden">{shortLabel}</span>
                <span className="max-sm:hidden">{label}</span>
            </MonoLabel>
            <dd
                className={cn(
                    "m-0 font-serif text-stat sm:text-display-rail",
                    muted && "text-ink-muted",
                )}
            >
                {value}
            </dd>
        </div>
    );
}

/**
 * The directory's opener (Redesign, "Provider directory · Coverage map & directory"): eyebrow,
 * headline, lead and the figures labelled "monitored", all from the coverage snapshot. They count
 * what Aura Historia monitors, so they can be higher than the home page's indexed figures. Without
 * a snapshot the lead names no number and the figures are left out.
 */
export function ProviderDirectoryHeader({
    coverage,
}: {
    readonly coverage: ListingSourceCoverage | undefined;
}) {
    const { t, i18n } = useTranslation();
    const format = (value: number) => formatNumber(value, i18n.language);
    const dealers = coverage?.total.byType.DEALER ?? 0;
    const countries = coverage ? countDealerCountries(coverage) : 0;
    const auctionHouses = coverage?.total.byType.AUCTION_HOUSE ?? 0;

    return (
        <header className="grid grid-cols-1 items-end gap-x-[clamp(40px,6vw,96px)] gap-y-7 border-b border-line pt-9 pb-7 sm:gap-y-9 sm:pt-[clamp(48px,6vw,80px)] sm:pb-9 lg:grid-cols-2">
            <div className="flex flex-col gap-4 sm:gap-5">
                <MonoLabel as="p" size="eyebrow" className="text-brass-ink">
                    {t("providerDirectory.page.eyebrow")}
                </MonoLabel>
                <h1 className="font-serif text-display-section font-normal text-balance [&_em]:italic">
                    <Trans
                        i18nKey="providerDirectory.page.title"
                        components={HEADLINE_COMPONENTS}
                    />
                </h1>
                <p className="max-w-[600px] text-body text-pretty text-ink-secondary sm:text-body-lg">
                    {coverage
                        ? t("providerDirectory.page.lead", {
                              dealers: t("providerDirectory.page.dealersCount", {
                                  count: dealers,
                                  value: format(dealers),
                              }),
                              countries: t("providerDirectory.coverageMap.counts.countries", {
                                  count: countries,
                                  value: format(countries),
                              }),
                          })
                        : t("providerDirectory.page.leadFallback")}
                </p>
            </div>
            {coverage && (
                <dl className="m-0 grid grid-cols-3 gap-3 border-t border-line pt-4 sm:gap-6 sm:pt-5">
                    <Figure
                        label={t("providerDirectory.page.figures.dealers")}
                        shortLabel={t("providerDirectory.page.figures.dealersShort")}
                        value={format(dealers)}
                    />
                    <Figure
                        label={t("providerDirectory.page.figures.countries")}
                        shortLabel={t("providerDirectory.page.figures.countries")}
                        value={format(countries)}
                    />
                    <Figure
                        label={
                            auctionHouses === 0
                                ? t("providerDirectory.page.figures.auctionHousesNone")
                                : t("providerDirectory.page.figures.auctionHouses")
                        }
                        shortLabel={t("providerDirectory.page.figures.auctionHousesShort")}
                        value={format(auctionHouses)}
                        muted={auctionHouses === 0}
                    />
                </dl>
            )}
        </header>
    );
}

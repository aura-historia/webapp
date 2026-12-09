import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import {
    COVERAGE_MAP_TYPES,
    type CoverageMapType,
} from "@/features/provider-directory/lib/coverageMapModel.ts";
import { formatNumber } from "@/lib/utils.ts";

/**
 * The Dealers | Auction houses switch above the coverage map: pressed pill buttons on a sunken
 * track, each with its monitored count, two halves across a phone. A switch rather than a path,
 * since only dealers are indexed so far; auction houses stay visible as "not covered yet".
 */
export function ProviderTypeSwitch({
    type,
    coverage,
    onChange,
    ref,
}: {
    readonly type: CoverageMapType;
    readonly coverage: ListingSourceCoverage | undefined;
    readonly onChange: (type: CoverageMapType) => void;
    /** The group, whose buttons carry `data-type`, so a host can move focus to one. */
    readonly ref?: Ref<HTMLFieldSetElement>;
}) {
    const { t, i18n } = useTranslation();
    return (
        <fieldset
            ref={ref}
            className="m-0 grid w-full min-w-0 grid-cols-2 gap-1 rounded-pill border-0 bg-surface-sunken p-1 sm:inline-flex sm:w-auto"
        >
            <legend className="sr-only">{t("providerDirectory.page.map.typeLabel")}</legend>
            {COVERAGE_MAP_TYPES.map((option) => (
                <button
                    key={option}
                    type="button"
                    data-type={option}
                    aria-pressed={option === type}
                    onClick={() => onChange(option)}
                    className="group focus-ring inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-pill px-3 text-body-sm font-medium whitespace-nowrap text-ink-secondary transition-colors hover:text-ink aria-pressed:bg-surface-raised aria-pressed:text-ink aria-pressed:shadow-ring sm:px-5"
                >
                    {t(`providerDirectory.page.map.types.${option}`)}
                    {coverage && (
                        <span className="font-mono text-label group-aria-pressed:text-oxblood">
                            {formatNumber(coverage.total.byType[option], i18n.language)}
                        </span>
                    )}
                </button>
            ))}
        </fieldset>
    );
}

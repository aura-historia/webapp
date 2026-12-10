import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { COVERAGE_LEGEND_GRADIENT } from "@/features/provider-directory/lib/coverageColor.ts";
import type { CoverageMapType } from "@/features/provider-directory/lib/coverageMapModel.ts";

/** The hatching of countries not covered yet; `scale` keeps its pitch when the map zooms in. */
export function CoverageHatchPattern({
    id,
    scale = 1,
}: {
    readonly id: string;
    readonly scale?: number;
}) {
    return (
        <pattern
            id={id}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform={`rotate(45) scale(${scale})`}
        >
            <rect className="fill-surface-sunken" width="6" height="6" />
            <line className="stroke-line-strong" x1="0" y1="0" x2="0" y2="6" strokeWidth="1" />
        </pattern>
    );
}

const legendItemClass = "inline-flex items-center gap-2 text-meta text-ink-secondary";

/**
 * The map's legend: hatched for not covered yet, the share scale, the light outlined fill for
 * no estimate yet, and the host's "How we estimate" link (`estimateInfo`).
 */
export function CoverageMapLegend({
    type,
    hatchId,
    estimateInfo,
}: {
    readonly type: CoverageMapType;
    readonly hatchId: string;
    readonly estimateInfo?: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <ul
            aria-label={t("providerDirectory.coverageMap.legend.label")}
            className="m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-2 p-0"
        >
            <li className={legendItemClass}>
                <svg
                    aria-hidden="true"
                    width="18"
                    height="12"
                    className="shrink-0 rounded-xs forced-color-adjust-none"
                >
                    <defs>
                        <CoverageHatchPattern id={hatchId} />
                    </defs>
                    <rect width="18" height="12" fill={`url(#${hatchId})`} />
                </svg>
                {t("providerDirectory.coverageMap.legend.notCovered")}
            </li>
            <li className={legendItemClass}>
                <span>{t(`providerDirectory.coverageMap.legend.share.${type}`)}</span>
                <MonoLabel size="label" aria-hidden="true" className="text-ink-muted">
                    {t("providerDirectory.coverageMap.legend.low")}
                </MonoLabel>
                <span
                    aria-hidden="true"
                    className="h-3 w-30 shrink-0 rounded-xs forced-color-adjust-none"
                    style={{ background: COVERAGE_LEGEND_GRADIENT }}
                />
                <MonoLabel size="label" aria-hidden="true" className="text-ink-muted">
                    {t("providerDirectory.coverageMap.legend.full")}
                </MonoLabel>
            </li>
            <li className={legendItemClass}>
                <span
                    aria-hidden="true"
                    className="h-3 w-4.5 shrink-0 rounded-xs border border-ink-muted bg-surface-raised"
                />
                {t("providerDirectory.coverageMap.legend.noEstimate")}
            </li>
            {estimateInfo && <li className="inline-flex items-center">{estimateInfo}</li>}
        </ul>
    );
}

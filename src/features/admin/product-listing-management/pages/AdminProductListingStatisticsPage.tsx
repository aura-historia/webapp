import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ADMIN_LISTING_AVAILABILITY_KEYS,
    ADMIN_LISTING_LIFECYCLE_KEYS,
} from "@/data/internal/admin/AdminOverview.ts";
import {
    ADMIN_LISTING_CONTENT_DISTRIBUTION_KEYS,
    ADMIN_LISTING_COVERAGE_KEYS,
    ADMIN_LISTING_PRICE_KIND_KEYS,
    type AdminListingContentStatistics,
    type AdminListingPriceKindKey,
    type AdminProductListingCounts,
    type AdminProductListingOverview,
} from "@/data/internal/admin/AdminProductListingOverview.ts";
import type { AdminStatisticsScope } from "@/data/internal/admin/AdminStatistics.ts";
import { AdminHistoryBlock } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import { useProductListingHistoryFigures } from "@/features/admin/common/components/AdminHistoryFigures.tsx";
import {
    type AdminHistoryPageProps,
    adminHistoryControls,
    useAdminHistoryView,
} from "@/features/admin/common/lib/useAdminHistoryView.ts";
import { AdminPageHeader } from "@/features/admin/common/components/AdminPageHeader.tsx";
import { AdminSectionViews } from "@/features/admin/common/components/AdminSectionViews.tsx";
import {
    AdminDistributionLegend,
    AdminDistributionTable,
    AdminLiveTag,
    AdminScopeSwitch,
    AdminShareRowContent,
    AdminSplitBar,
    AdminStatisticsBlock,
    AdminStatisticsError,
    AdminStatisticsNotice,
    AdminStatisticsOutOfDate,
    AdminStatisticsTag,
    AdminStatPanel,
    type SplitSegment,
    type StatisticsFormat,
    shareOf,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import { ADMIN_PANEL_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";
import {
    AdminShareList,
    AdminStatTiles,
} from "@/features/admin/common/components/AdminStatisticsFigures.tsx";
import { useAdminProductListingOverview } from "../api/useAdminProductListingOverview.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";

const PRICE_TONES: Record<AdminListingPriceKindKey, SplitSegment["tone"]> = {
    monetary: "ink",
    range: "brassFill",
    onRequest: "muted",
    none: "line",
};

function GroupContent({
    group,
    format,
}: {
    readonly group: AdminListingContentStatistics;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const columns = (["mean", "p10", "median", "p90"] as const).map((key) =>
        t(`adminStatistics.columns.${key}`),
    );
    return (
        <>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="coverage"
                    title={t("adminStatistics.productListings.coverage")}
                    meta={t("adminStatistics.productListings.coverageMeta")}
                    note={t("adminStatistics.productListings.embeddingNote")}
                >
                    <ul className="border-t border-line">
                        {ADMIN_LISTING_COVERAGE_KEYS.map((key) => (
                            <li
                                key={key}
                                className="flex flex-col gap-1.5 border-b border-line-subtle pt-2.5 pb-[9px]"
                            >
                                <AdminShareRowContent
                                    label={t(`adminStatistics.productListings.coverageKeys.${key}`)}
                                    value={format.percent(group.coverage[key])}
                                    share={group.coverage[key]}
                                />
                            </li>
                        ))}
                    </ul>
                </AdminStatPanel>
                <AdminStatPanel
                    id="price"
                    title={t("adminStatistics.productListings.price")}
                    meta={t("adminStatistics.productListings.priceMeta")}
                >
                    <AdminSplitBar
                        segments={ADMIN_LISTING_PRICE_KIND_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminStatistics.productListings.priceKinds.${key}`),
                            value: format.percent(group.priceKinds[key]),
                            share: group.priceKinds[key],
                            tone: PRICE_TONES[key],
                        }))}
                    />
                </AdminStatPanel>
            </div>
            <AdminStatPanel
                id="availability"
                title={t("adminStatistics.productListings.byAvailability")}
                meta={t("adminStatistics.productListings.coverageMeta")}
                note={t("adminStatistics.productListings.byAvailabilityNote")}
            >
                <AdminShareList
                    label={t("adminStatistics.productListings.byAvailability")}
                    columns={2}
                    rows={ADMIN_LISTING_AVAILABILITY_KEYS.map((key) => ({
                        id: key,
                        label: t(`adminOverview.productListings.availability.${key}`),
                        value: format.percent(group.availability[key]),
                        share: group.availability[key],
                    }))}
                />
            </AdminStatPanel>
            <AdminStatPanel
                id="lengths"
                title={t("adminStatistics.productListings.lengths")}
                note={t("adminStatistics.productListings.lengthsNote")}
            >
                <AdminDistributionLegend />
                <AdminDistributionTable
                    label={t("adminStatistics.productListings.lengths")}
                    firstColumn={t("adminStatistics.columns.perListing")}
                    columns={columns}
                    rows={ADMIN_LISTING_CONTENT_DISTRIBUTION_KEYS.map((key) => {
                        const value = group.distributions[key];
                        return {
                            id: key,
                            label: t(`adminStatistics.productListings.distributionRows.${key}`),
                            unit: t(`adminStatistics.productListings.distributionUnits.${key}`),
                            cells: [value.mean, value.p10, value.median, value.p90].map(
                                format.decimal,
                            ),
                            glyph: value,
                        };
                    })}
                />
            </AdminStatPanel>
        </>
    );
}

function CatalogueBlock({
    counts,
    estimated,
    format,
}: {
    readonly counts: AdminProductListingCounts;
    /**
     * The counts turn into estimates at the same size (about 100,000 listings) at which the
     * content statistics switch to a sample, so the measurement tells which they are.
     */
    readonly estimated: boolean;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const active = counts.byLifecycle.active;
    const availabilityRow = (id: string, label: string, value: number, remainder = false) => ({
        id,
        label,
        value: format.count(value),
        percent: format.percent(shareOf(value, active)),
        share: shareOf(value, active),
        remainder,
    });
    return (
        <AdminStatisticsBlock
            id="catalogue"
            title={t("adminStatistics.productListings.catalogue")}
            tags={
                <>
                    <AdminLiveTag />
                    {estimated ? (
                        <AdminStatisticsTag
                            tone="sample"
                            title={t("adminStatistics.productListings.estimatedHint")}
                        >
                            {t("adminStatistics.productListings.estimated")}
                        </AdminStatisticsTag>
                    ) : (
                        <AdminStatisticsTag
                            tone="exact"
                            title={t("adminStatistics.productListings.exactCountsHint")}
                        >
                            {t("adminStatistics.productListings.exactCounts")}
                        </AdminStatisticsTag>
                    )}
                </>
            }
        >
            {estimated && (
                <p className="-mt-1 text-meta leading-normal text-ink-secondary">
                    {t("adminStatistics.productListings.estimatedNote")}
                </p>
            )}
            <AdminStatTiles
                label={t("adminStatistics.productListings.catalogue")}
                desktopColumns={3}
                leadSpans
                tiles={[
                    {
                        id: "total",
                        label: t("adminStatistics.productListings.tiles.total"),
                        value: format.count(counts.total),
                        detail: t("adminStatistics.productListings.tiles.totalDetail"),
                    },
                    ...ADMIN_LISTING_LIFECYCLE_KEYS.map((key) => ({
                        id: key,
                        label: t(`adminOverview.productListings.lifecycle.${key}`),
                        value: format.count(counts.byLifecycle[key]),
                        detail: format.percent(shareOf(counts.byLifecycle[key], counts.total)),
                    })),
                ]}
            />
            <AdminStatPanel
                id="active-availability"
                title={t("adminStatistics.productListings.activeAvailability")}
                meta={t("adminStatistics.productListings.activeCount", {
                    count: active,
                    value: format.count(active),
                })}
            >
                <AdminShareList
                    label={t("adminStatistics.productListings.activeAvailability")}
                    columns={2}
                    rows={ADMIN_LISTING_AVAILABILITY_KEYS.map((key) =>
                        availabilityRow(
                            key,
                            t(`adminOverview.productListings.availability.${key}`),
                            counts.activeAvailability[key],
                        ),
                    )}
                    remainders={[
                        availabilityRow(
                            "activeWithoutAvailability",
                            t("adminOverview.productListings.activeWithoutAvailability"),
                            counts.activeWithoutAvailability,
                            true,
                        ),
                    ]}
                />
            </AdminStatPanel>
        </AdminStatisticsBlock>
    );
}

function ContentBlock({
    overview,
    format,
}: {
    readonly overview: AdminProductListingOverview;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const [scope, setScope] = useState<AdminStatisticsScope>("all");
    const group = overview.groups[scope];
    const sampled = overview.measurement === "SAMPLE";
    const listings = { count: group.listings, value: format.count(group.listings) };
    return (
        <AdminStatisticsBlock
            id="content"
            title={t("adminStatistics.productListings.content")}
            tags={
                <>
                    <AdminLiveTag />
                    <AdminStatisticsTag tone={sampled ? "sample" : "exact"}>
                        {sampled
                            ? t("adminStatistics.productListings.sample", listings)
                            : t("adminStatistics.productListings.exact", listings)}
                    </AdminStatisticsTag>
                </>
            }
        >
            {sampled && (
                <p className="-mt-1 text-meta leading-normal text-ink-secondary">
                    {t("adminStatistics.productListings.sampleNote")}
                </p>
            )}
            <AdminScopeSwitch value={scope} onChange={setScope} format={format} />
            {group.listings === 0 ? (
                <AdminStatisticsNotice
                    tone="hollow"
                    title={t(`adminStatistics.productListings.empty.${scope}`)}
                >
                    {t("adminStatistics.productListings.emptyNote")}
                </AdminStatisticsNotice>
            ) : (
                <GroupContent group={group} format={format} />
            )}
        </AdminStatisticsBlock>
    );
}

function StatisticsSkeleton() {
    const { t } = useTranslation();
    const bar = (className: string) => <Skeleton className={className} />;
    return (
        <div aria-busy="true" className="flex flex-col gap-5">
            <output className="sr-only">{t("adminStatistics.productListings.loading")}</output>
            {bar("h-8 w-36")}
            <div className="hidden gap-1.5 md:flex">
                {Array.from({ length: 5 }, (_, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a fixed run of identical placeholders
                    <span key={index}>{bar("h-9 w-28 rounded-pill")}</span>
                ))}
            </div>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-56 rounded-sm")}</span>
                <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-56 rounded-sm")}</span>
            </div>
            {bar("h-48 rounded-panel")}
        </div>
    );
}

/** Product listings · Statistics (board "Admin · Product listings — statistics"). */
export function AdminProductListingStatisticsPage({
    language,
    historySearch,
    onHistorySearchChange,
}: AdminHistoryPageProps) {
    const { t } = useTranslation();
    const controls = adminHistoryControls(historySearch, onHistorySearchChange);
    const query = useAdminProductListingOverview(controls.range);
    const format = useStatisticsFormat(language);
    const historyFigures = useProductListingHistoryFigures();

    let content: ReactNode;
    const state = useAdminHistoryView(query, controls.range);
    if (state.data) {
        content = (
            <div className="flex flex-col gap-14 md:gap-[72px]">
                <CatalogueBlock
                    counts={state.data.counts}
                    estimated={state.data.measurement === "SAMPLE"}
                    format={format}
                />
                <ContentBlock overview={state.data} format={format} />
                <AdminHistoryBlock
                    history={state.data.history}
                    figures={historyFigures}
                    range={state.historyRange}
                    group={controls.group}
                    onRangeChange={controls.onRangeChange}
                    onGroupChange={controls.onGroupChange}
                    state={state.historyState}
                    language={language}
                    format={format}
                />
            </div>
        );
    } else if (state.error) {
        content = <AdminStatisticsError error={state.error} onRetry={() => void query.refetch()} />;
    } else {
        content = <StatisticsSkeleton />;
    }

    return (
        <>
            <AdminPageHeader
                title={t("adminNavigation.items.productListings")}
                views={
                    <AdminSectionViews
                        section="product-listings"
                        current="statistics"
                        language={language}
                    />
                }
            />
            {state.outOfDate && <AdminStatisticsOutOfDate />}
            {content}
        </>
    );
}

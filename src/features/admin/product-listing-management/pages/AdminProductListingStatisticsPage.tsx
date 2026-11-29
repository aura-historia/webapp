import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ADMIN_LISTING_CONTENT_DISTRIBUTION_KEYS,
    ADMIN_LISTING_COVERAGE_KEYS,
    ADMIN_LISTING_PRICE_KIND_KEYS,
    type AdminListingContentStatistics,
    type AdminListingPriceKindKey,
    type AdminProductListingOverview,
} from "@/data/internal/admin/AdminProductListingOverview.ts";
import type { AdminStatisticsScope } from "@/data/internal/admin/AdminStatistics.ts";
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
    statisticsQueryState,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import {
    ADMIN_PANEL_CLASS,
    ADMIN_SKELETON_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";
import { useAdminProductListingOverview } from "../api/useAdminProductListingOverview.ts";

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
    const bar = (className: string) => (
        <span aria-hidden="true" className={cn(ADMIN_SKELETON_CLASS, "block", className)} />
    );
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
export function AdminProductListingStatisticsPage({ language }: { readonly language: string }) {
    const { t } = useTranslation();
    const query = useAdminProductListingOverview();
    const format = useStatisticsFormat(language);

    let content: ReactNode;
    const state = statisticsQueryState(query);
    if (state.data) {
        content = <ContentBlock overview={state.data} format={format} />;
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

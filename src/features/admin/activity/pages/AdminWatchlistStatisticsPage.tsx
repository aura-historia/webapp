import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ADMIN_LISTING_LIFECYCLE_KEYS } from "@/data/internal/admin/AdminOverview.ts";
import { ADMIN_SOURCE_TYPE_KEYS } from "@/data/internal/admin/AdminStatistics.ts";
import type { AdminWatchlistOverview } from "@/data/internal/admin/AdminWatchlistOverview.ts";
import { AdminHistoryBlock } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import { useWatchlistHistoryFigures } from "@/features/admin/common/components/AdminHistoryFigures.tsx";
import {
    type AdminHistoryPageProps,
    adminHistoryControls,
    useAdminHistoryView,
} from "@/features/admin/common/lib/useAdminHistoryView.ts";
import { AdminPageHeader } from "@/features/admin/common/components/AdminPageHeader.tsx";
import {
    AdminDistributionLegend,
    AdminDistributionTable,
    AdminLiveTag,
    AdminSplitBar,
    AdminStatisticsBlock,
    AdminStatisticsError,
    AdminStatisticsOutOfDate,
    AdminStatPanel,
    type StatisticsFormat,
    shareOf,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import {
    AdminCalculatedBlock,
    AdminFigureGrid,
    AdminShareList,
    AdminStatCallout,
    AdminStatTiles,
    AdminWindowTable,
    hourWindowColumns,
    distributionColumns,
    distributionRow,
    STRONG_FIGURE,
    windowFigures,
} from "@/features/admin/common/components/AdminStatisticsFigures.tsx";
import { useAdminWatchlistOverview } from "../api/useAdminActivityOverviews.ts";
import {
    ActivationStateSplit,
    ActivityStatisticsSkeleton,
    QuotaFigures,
} from "../components/AdminActivityStatistics.tsx";

function EntriesBlock({
    entries,
    format,
}: {
    readonly entries: AdminWatchlistOverview["entries"];
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const active = entries.byState.active;
    return (
        <AdminStatisticsBlock
            id="entries"
            title={t("adminStatistics.watchlist.entries")}
            tags={<AdminLiveTag />}
        >
            <AdminStatTiles
                label={t("adminStatistics.watchlist.entries")}
                desktopColumns={4}
                tiles={[
                    {
                        id: "total",
                        label: t("adminStatistics.watchlist.tiles.total"),
                        value: format.count(entries.total),
                        detail: t("adminStatistics.activity.everyState"),
                    },
                    {
                        id: "active",
                        label: t("adminStatistics.activity.tiles.active"),
                        value: format.count(active),
                        detail: format.percent(shareOf(active, entries.total)),
                    },
                    {
                        id: "notifications",
                        label: t("adminStatistics.activity.tiles.withNotifications"),
                        value: format.count(entries.activeWithNotifications),
                        detail: t("adminStatistics.activity.ofActive", {
                            percent: format.percent(
                                shareOf(entries.activeWithNotifications, active),
                            ),
                        }),
                    },
                    {
                        id: "created",
                        label: t("adminStatistics.activity.tiles.createdLast7Days"),
                        value: format.count(entries.created.last7Days),
                        detail: t("adminStatistics.activity.whateverState"),
                    },
                ]}
            />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <ActivationStateSplit
                    byState={entries.byState}
                    meta={t("adminStatistics.watchlist.entryCount", {
                        count: entries.total,
                        value: format.count(entries.total),
                    })}
                    format={format}
                />
                <AdminStatPanel
                    id="created"
                    title={t("adminStatistics.activity.created")}
                    meta={t("adminStatistics.activity.createdMeta")}
                >
                    <AdminFigureGrid
                        columns={{ phone: 3, desktop: 3 }}
                        figures={windowFigures(entries.created, format, (key) =>
                            t(`adminStatistics.windowsIn.${key}`),
                        )}
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

function PerUserBlock({
    perUser,
    format,
}: {
    readonly perUser: AdminWatchlistOverview["perUser"];
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    return (
        <AdminStatisticsBlock
            id="per-user"
            title={t("adminStatistics.activity.perUser")}
            tags={<AdminLiveTag />}
        >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="per-user-distribution"
                    title={t("adminStatistics.watchlist.perUser")}
                    meta={t("adminStatistics.activity.usersWithOne")}
                >
                    <AdminDistributionLegend spread="median" />
                    <AdminDistributionTable
                        compact
                        label={t("adminStatistics.watchlist.perUser")}
                        columns={distributionColumns(t)}
                        rows={[
                            distributionRow(
                                "entries",
                                t("adminStatistics.watchlist.perUserRow"),
                                t("adminStatistics.activity.perUserUnit"),
                                perUser.activeEntriesPerUser,
                                format,
                            ),
                        ]}
                    />
                </AdminStatPanel>
                <QuotaFigures
                    usersAtQuota={perUser.usersAtQuota}
                    note={t("adminStatistics.watchlist.quotaNote")}
                    format={format}
                />
            </div>
        </AdminStatisticsBlock>
    );
}

function WatchedListingsBlock({
    watched,
    format,
}: {
    readonly watched: AdminWatchlistOverview["watchedListings"];
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const listingsMeta = t("adminStatistics.watchlist.listingCount", {
        count: watched.total,
        value: format.count(watched.total),
    });
    return (
        <AdminStatisticsBlock
            id="watched"
            title={t("adminStatistics.watchlist.watched")}
            tags={<AdminLiveTag />}
        >
            <p className="-mt-1 text-meta leading-normal text-ink-secondary">
                {t("adminStatistics.watchlist.watchedLead")}
            </p>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="watched-figures"
                    title={t("adminStatistics.watchlist.listings")}
                    className="lg:col-span-2"
                >
                    <AdminFigureGrid
                        columns={{ phone: 1, desktop: 3 }}
                        figures={[
                            {
                                id: "total",
                                value: format.count(watched.total),
                                label: t("adminStatistics.watchlist.watchedTotal"),
                            },
                            {
                                id: "several",
                                value: format.count(watched.withMultipleWatchers),
                                label: t("adminStatistics.watchlist.withMultipleWatchers"),
                            },
                            {
                                id: "max",
                                value: format.count(watched.maxWatchers),
                                label: t("adminStatistics.watchlist.maxWatchers"),
                            },
                        ]}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="lifecycle"
                    title={t("adminStatistics.watchlist.byLifecycle")}
                    meta={listingsMeta}
                >
                    <AdminSplitBar
                        segments={ADMIN_LISTING_LIFECYCLE_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminOverview.productListings.lifecycle.${key}`),
                            value: format.count(watched.byLifecycle[key]),
                            percent: format.percent(
                                shareOf(watched.byLifecycle[key], watched.total),
                            ),
                            share: shareOf(watched.byLifecycle[key], watched.total),
                            tone: key === "active" ? "ink" : "muted",
                        }))}
                    />
                    <AdminStatCallout
                        attention={watched.activeSoldOrUnavailable > 0}
                        note={t("adminStatistics.watchlist.soldOrUnavailableNote")}
                    >
                        <Trans
                            i18nKey="adminStatistics.watchlist.soldOrUnavailable"
                            count={watched.activeSoldOrUnavailable}
                            values={{ value: format.count(watched.activeSoldOrUnavailable) }}
                            components={STRONG_FIGURE}
                        />
                    </AdminStatCallout>
                </AdminStatPanel>
                <AdminStatPanel
                    id="source-type"
                    title={t("adminStatistics.watchlist.bySourceType")}
                    meta={listingsMeta}
                    note={t("adminStatistics.watchlist.bySourceTypeNote")}
                >
                    <AdminShareList
                        label={t("adminStatistics.watchlist.bySourceType")}
                        rows={ADMIN_SOURCE_TYPE_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminStatistics.scopes.${key}`),
                            value: format.count(watched.bySourceType[key]),
                            percent: format.percent(
                                shareOf(watched.bySourceType[key], watched.total),
                            ),
                            share: shareOf(watched.bySourceType[key], watched.total),
                        }))}
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

function AlertsBlock({
    alerts,
    language,
    format,
}: {
    readonly alerts: AdminWatchlistOverview["alerts"];
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    return (
        <AdminCalculatedBlock
            id="alerts"
            title={t("adminStatistics.watchlist.alerts")}
            asOf={alerts?.asOf}
            language={language}
        >
            {alerts && (
                <AdminStatPanel
                    id="alert-windows"
                    title={t("adminStatistics.watchlist.notifications")}
                    meta={t("adminStatistics.activity.beforeCalculation")}
                    note={t("adminStatistics.watchlist.notificationsNote")}
                >
                    <AdminWindowTable
                        label={t("adminStatistics.watchlist.notifications")}
                        firstColumn={t("adminStatistics.watchlist.change")}
                        columns={hourWindowColumns(t)}
                        format={format}
                        rows={[
                            {
                                id: "price",
                                label: t("adminStatistics.watchlist.priceChanged"),
                                windows: alerts.priceChanged,
                            },
                            {
                                id: "availability",
                                label: t("adminStatistics.watchlist.availabilityChanged"),
                                windows: alerts.availabilityChanged,
                            },
                        ]}
                    />
                </AdminStatPanel>
            )}
        </AdminCalculatedBlock>
    );
}

/** Watchlist · Statistics (board "Admin · Watchlist — statistics"). */
export function AdminWatchlistStatisticsPage({
    language,
    historySearch,
    onHistorySearchChange,
}: AdminHistoryPageProps) {
    const { t } = useTranslation();
    const controls = adminHistoryControls(historySearch, onHistorySearchChange);
    const query = useAdminWatchlistOverview(controls.range);
    const format = useStatisticsFormat(language);
    const historyFigures = useWatchlistHistoryFigures();

    let content: ReactNode;
    const state = useAdminHistoryView(query, controls.range);
    if (state.data) {
        content = (
            <div className="flex flex-col gap-14 md:gap-[72px]">
                <EntriesBlock entries={state.data.entries} format={format} />
                <PerUserBlock perUser={state.data.perUser} format={format} />
                <WatchedListingsBlock watched={state.data.watchedListings} format={format} />
                <AlertsBlock alerts={state.data.alerts} language={language} format={format} />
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
        content = <ActivityStatisticsSkeleton label={t("adminStatistics.watchlist.loading")} />;
    }

    return (
        <>
            <AdminPageHeader title={t("adminNavigation.items.watchlist")} />
            {state.outOfDate && <AdminStatisticsOutOfDate />}
            {content}
        </>
    );
}

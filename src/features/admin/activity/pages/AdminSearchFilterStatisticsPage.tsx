import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
    ADMIN_MATCH_FEEDBACK_KEYS,
    ADMIN_MATCHING_EVIDENCE_POLICY_KEYS,
    ADMIN_SEARCH_FILTER_CRITERION_KEYS,
    type AdminMatchFeedbackKey,
    type AdminMatchingEvidencePolicyKey,
    type AdminMatchingRunStatus,
    type AdminSearchFilterOverview,
} from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import { AdminHistoryBlock } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import { useSearchFilterHistoryFigures } from "@/features/admin/common/components/AdminHistoryFigures.tsx";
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
    AdminSplitBar,
    AdminStatisticsBlock,
    AdminStatisticsError,
    AdminStatisticsNotice,
    AdminStatisticsOutOfDate,
    AdminStatPanel,
    type SplitSegment,
    type StatisticsFormat,
    shareOf,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import {
    AdminCalculatedBlock,
    AdminFactList,
    AdminFigureGrid,
    AdminShareList,
    AdminStackRows,
    AdminStatCallout,
    AdminStatTiles,
    distributionColumns,
    distributionRow,
    STRONG_FIGURE,
    windowFigures,
} from "@/features/admin/common/components/AdminStatisticsFigures.tsx";
import type { StatusTone } from "@/components/ui/status-mark.tsx";
import { useAdminSearchFilterOverview } from "../api/useAdminActivityOverviews.ts";
import { languageName } from "@/features/admin/common/lib/adminDisplayNames.ts";
import {
    ActivationStateSplit,
    ActivityStatisticsSkeleton,
    QuotaFigures,
} from "../components/AdminActivityStatistics.tsx";

const POLICY_TONES: Record<AdminMatchingEvidencePolicyKey, SplitSegment["tone"]> = {
    textOnly: "line",
    textAndOneImage: "brassFill",
    enhancedTextAndFourImages: "ink",
};

const FEEDBACK_TONES: Record<AdminMatchFeedbackKey, SplitSegment["tone"]> = {
    positive: "ink",
    negative: "oxblood",
    none: "line",
};

const RUN_MARKS: Record<AdminMatchingRunStatus, StatusTone> = {
    COMPLETED: "ink",
    RUNNING: "brass",
    INTERRUPTED: "oxblood",
};

function FiltersBlock({
    filters,
    language,
    format,
}: {
    readonly filters: AdminSearchFilterOverview["filters"];
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const active = filters.byState.active;
    const activeMeta = t("adminStatistics.searchFilters.activeCount", {
        count: active,
        value: format.count(active),
    });
    const policyTotal = ADMIN_MATCHING_EVIDENCE_POLICY_KEYS.reduce(
        (sum, key) => sum + filters.activeByMatchingEvidencePolicy[key],
        0,
    );
    return (
        <AdminStatisticsBlock
            id="filters"
            title={t("adminStatistics.searchFilters.heading")}
            tags={<AdminLiveTag />}
        >
            <AdminStatTiles
                label={t("adminStatistics.searchFilters.heading")}
                desktopColumns={4}
                tiles={[
                    {
                        id: "total",
                        label: t("adminStatistics.searchFilters.tiles.total"),
                        value: format.count(filters.total),
                        detail: t("adminStatistics.activity.everyState"),
                    },
                    {
                        id: "active",
                        label: t("adminStatistics.activity.tiles.active"),
                        value: format.count(active),
                        detail: format.percent(shareOf(active, filters.total)),
                    },
                    {
                        id: "notifications",
                        label: t("adminStatistics.activity.tiles.withNotifications"),
                        value: format.count(filters.activeWithNotifications),
                        detail: t("adminStatistics.activity.ofActive", {
                            percent: format.percent(
                                shareOf(filters.activeWithNotifications, active),
                            ),
                        }),
                    },
                    {
                        id: "created",
                        label: t("adminStatistics.activity.tiles.createdLast7Days"),
                        value: format.count(filters.created.last7Days),
                        detail: t("adminStatistics.activity.whateverState"),
                    },
                ]}
            />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <ActivationStateSplit
                    byState={filters.byState}
                    meta={t("adminStatistics.searchFilters.filterCount", {
                        count: filters.total,
                        value: format.count(filters.total),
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
                        figures={windowFigures(filters.created, format, (key) =>
                            t(`adminStatistics.windowsIn.${key}`),
                        )}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="policy"
                    title={t("adminStatistics.searchFilters.policy")}
                    meta={activeMeta}
                >
                    <AdminSplitBar
                        segments={ADMIN_MATCHING_EVIDENCE_POLICY_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminStatistics.searchFilters.policies.${key}`),
                            value: format.count(filters.activeByMatchingEvidencePolicy[key]),
                            percent: format.percent(
                                shareOf(filters.activeByMatchingEvidencePolicy[key], policyTotal),
                            ),
                            share: shareOf(
                                filters.activeByMatchingEvidencePolicy[key],
                                policyTotal,
                            ),
                            tone: POLICY_TONES[key],
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="language"
                    title={t("adminStatistics.searchFilters.byLanguage")}
                    meta={activeMeta}
                >
                    <AdminShareList
                        label={t("adminStatistics.searchFilters.byLanguage")}
                        rows={filters.activeByLanguage.map((entry) => ({
                            id: entry.language,
                            label: languageName(entry.language, language),
                            code: entry.language.toUpperCase(),
                            value: format.count(entry.filters),
                            percent: format.percent(shareOf(entry.filters, active)),
                            share: shareOf(entry.filters, active),
                        }))}
                        showAllLabel={(count) =>
                            t("adminStatistics.users.showAllLanguages", {
                                count,
                                value: format.count(count),
                            })
                        }
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="translation"
                    title={t("adminStatistics.searchFilters.translation")}
                    meta={t("adminStatistics.searchFilters.translationMeta")}
                    note={t("adminStatistics.searchFilters.translationNote")}
                    className="lg:col-span-2"
                >
                    <AdminFigureGrid
                        columns={{ phone: 2, desktop: 2 }}
                        figures={[
                            {
                                id: "pending",
                                value: format.count(filters.intentTranslation.pending),
                                label: t("adminStatistics.searchFilters.translationPending"),
                            },
                            {
                                id: "failed",
                                value: format.count(filters.intentTranslation.failed),
                                label: t("adminStatistics.searchFilters.translationFailed"),
                                flag: filters.intentTranslation.failed > 0,
                            },
                        ]}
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
    readonly perUser: AdminSearchFilterOverview["perUser"];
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
                    title={t("adminStatistics.searchFilters.perUser")}
                    meta={t("adminStatistics.activity.usersWithOne")}
                >
                    <AdminDistributionLegend spread="median" />
                    <AdminDistributionTable
                        compact
                        label={t("adminStatistics.searchFilters.perUser")}
                        columns={distributionColumns(t)}
                        rows={[
                            distributionRow(
                                "filters",
                                t("adminStatistics.searchFilters.perUserRow"),
                                t("adminStatistics.activity.perUserUnit"),
                                perUser.activeFiltersPerUser,
                                format,
                            ),
                        ]}
                    />
                </AdminStatPanel>
                <QuotaFigures
                    usersAtQuota={perUser.usersAtQuota}
                    note={t("adminStatistics.searchFilters.quotaNote")}
                    format={format}
                />
            </div>
        </AdminStatisticsBlock>
    );
}

function CriteriaBlock({
    overview,
    format,
}: {
    readonly overview: AdminSearchFilterOverview;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const active = overview.filters.byState.active;
    return (
        <AdminStatisticsBlock
            id="criteria"
            title={t("adminStatistics.searchFilters.criteria")}
            tags={<AdminLiveTag />}
        >
            <AdminStatPanel
                id="criteria-rows"
                title={t("adminStatistics.searchFilters.criteriaUsed")}
                meta={t("adminStatistics.searchFilters.activeCount", {
                    count: active,
                    value: format.count(active),
                })}
                note={t("adminStatistics.searchFilters.criteriaNote")}
            >
                <AdminShareList
                    label={t("adminStatistics.searchFilters.criteriaUsed")}
                    columns={2}
                    rows={ADMIN_SEARCH_FILTER_CRITERION_KEYS.map((key) => ({
                        id: key,
                        label: t(`adminStatistics.searchFilters.criteriaKeys.${key}`),
                        value: format.count(overview.composition[key]),
                        percent: format.percent(shareOf(overview.composition[key], active)),
                        share: shareOf(overview.composition[key], active),
                    }))}
                />
            </AdminStatPanel>
        </AdminStatisticsBlock>
    );
}

function RunsBlock({
    matching,
    language,
    format,
}: {
    readonly matching: AdminSearchFilterOverview["matching"];
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const dateTime = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
    const run = matching.latestRun;
    return (
        <AdminStatisticsBlock
            id="runs"
            title={t("adminStatistics.searchFilters.runs")}
            tags={<AdminLiveTag />}
        >
            {run ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <AdminStatPanel
                        id="latest-run"
                        title={t("adminStatistics.searchFilters.latestRun")}
                    >
                        <AdminFactList
                            facts={[
                                {
                                    id: "status",
                                    label: t("adminStatistics.searchFilters.runStatus"),
                                    value: t(
                                        `adminStatistics.searchFilters.runStatuses.${run.status}`,
                                    ),
                                    mark: RUN_MARKS[run.status],
                                },
                                {
                                    id: "window",
                                    label: t("adminStatistics.searchFilters.windowEnd"),
                                    value: dateTime.format(run.windowEnd),
                                },
                                {
                                    id: "filters",
                                    label: t("adminStatistics.searchFilters.runFilters"),
                                    value: format.count(run.filters),
                                    figure: true,
                                },
                                {
                                    id: "failed",
                                    label: t("adminStatistics.searchFilters.runFailed"),
                                    value: format.count(run.failedFilters),
                                    figure: true,
                                    ...(run.failedFilters > 0 && { mark: "brass" as const }),
                                },
                            ]}
                        />
                    </AdminStatPanel>
                    <AdminStatPanel
                        id="run-history"
                        title={t("adminStatistics.searchFilters.runHistory")}
                        note={t("adminStatistics.searchFilters.runNote")}
                    >
                        <AdminFactList
                            facts={[
                                {
                                    id: "last-completed",
                                    label: t("adminStatistics.searchFilters.lastCompleted"),
                                    value: matching.lastCompletedRunWindowEnd
                                        ? dateTime.format(matching.lastCompletedRunWindowEnd)
                                        : t("adminStatistics.searchFilters.noneCompleted"),
                                },
                                {
                                    id: "interrupted",
                                    label: t("adminStatistics.searchFilters.interrupted"),
                                    value: format.count(matching.interruptedRunsLast30Days),
                                    figure: true,
                                    ...(matching.interruptedRunsLast30Days > 0 && {
                                        mark: "brass" as const,
                                    }),
                                },
                            ]}
                        />
                    </AdminStatPanel>
                </div>
            ) : (
                <AdminStatisticsNotice
                    tone="dashed"
                    title={t("adminStatistics.searchFilters.noRun")}
                >
                    {t("adminStatistics.searchFilters.noRunNote")}
                </AdminStatisticsNotice>
            )}
        </AdminStatisticsBlock>
    );
}

function MatchesBlock({
    statistics,
    language,
    format,
}: {
    readonly statistics: AdminSearchFilterOverview["matchStatistics"];
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const title = t("adminStatistics.searchFilters.matches");
    if (!statistics) {
        return <AdminCalculatedBlock id="matches" title={title} language={language} />;
    }
    const feedback = statistics.feedbackLast30Days;
    const feedbackTotal = ADMIN_MATCH_FEEDBACK_KEYS.reduce(
        (sum, key) => sum + feedback.all[key],
        0,
    );
    const feedbackSegments = (key: AdminMatchFeedbackKey) => ({
        id: key,
        label: t(`adminStatistics.searchFilters.feedbackKeys.${key}`),
        tone: FEEDBACK_TONES[key],
    });
    const withoutMatches = statistics.activeFiltersWithoutMatchesLast30Days;
    return (
        <AdminCalculatedBlock
            id="matches"
            title={title}
            asOf={statistics.asOf}
            language={language}
            lead={t("adminStatistics.searchFilters.matchesLead")}
        >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="kept"
                    title={t("adminStatistics.searchFilters.kept")}
                    meta={t("adminStatistics.activity.atCalculation")}
                    className="lg:col-span-2"
                >
                    <AdminFigureGrid
                        columns={{ phone: 2, desktop: 4 }}
                        figures={[
                            {
                                id: "total",
                                value: format.count(statistics.total),
                                label: t("adminStatistics.searchFilters.keptTotal"),
                            },
                            ...windowFigures(statistics.created, format, (key) =>
                                t(`adminStatistics.activity.createdIn.${key}`),
                            ),
                        ]}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="per-filter"
                    title={t("adminStatistics.searchFilters.perFilter")}
                    meta={t("adminStatistics.searchFilters.perFilterMeta")}
                >
                    <AdminDistributionLegend spread="median" />
                    <AdminDistributionTable
                        compact
                        label={t("adminStatistics.searchFilters.perFilter")}
                        columns={distributionColumns(t)}
                        rows={[
                            distributionRow(
                                "matches",
                                t("adminStatistics.searchFilters.perFilterRow"),
                                t("adminStatistics.searchFilters.perFilterUnit"),
                                statistics.perActiveFilterLast7Days,
                                format,
                            ),
                        ]}
                    />
                    <AdminStatCallout attention={withoutMatches > 0}>
                        <Trans
                            i18nKey="adminStatistics.searchFilters.withoutMatches"
                            count={withoutMatches}
                            values={{ value: format.count(withoutMatches) }}
                            components={STRONG_FIGURE}
                        />
                    </AdminStatCallout>
                </AdminStatPanel>
                <AdminStatPanel
                    id="feedback"
                    title={t("adminStatistics.searchFilters.feedback")}
                    meta={t("adminStatistics.searchFilters.feedbackMeta")}
                >
                    <AdminSplitBar
                        segments={ADMIN_MATCH_FEEDBACK_KEYS.map((key) => ({
                            ...feedbackSegments(key),
                            value: format.count(feedback.all[key]),
                            percent: format.percent(shareOf(feedback.all[key], feedbackTotal)),
                            share: shareOf(feedback.all[key], feedbackTotal),
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="feedback-policy"
                    title={t("adminStatistics.searchFilters.feedbackByPolicy")}
                    meta={t("adminStatistics.searchFilters.feedbackMeta")}
                    note={t("adminStatistics.searchFilters.feedbackByPolicyNote")}
                    className="lg:col-span-2"
                >
                    <AdminStackRows
                        label={t("adminStatistics.searchFilters.feedbackByPolicy")}
                        format={format}
                        parts={ADMIN_MATCH_FEEDBACK_KEYS.map(feedbackSegments)}
                        rows={ADMIN_MATCHING_EVIDENCE_POLICY_KEYS.map((policy) => ({
                            id: policy,
                            label: t(`adminStatistics.searchFilters.policies.${policy}`),
                            values: ADMIN_MATCH_FEEDBACK_KEYS.map(
                                (key) => feedback.byMatchingEvidencePolicy[policy][key],
                            ),
                        }))}
                    />
                </AdminStatPanel>
            </div>
        </AdminCalculatedBlock>
    );
}

/** Saved searches · Statistics (board "Admin · Saved searches — statistics"). */
export function AdminSearchFilterStatisticsPage({
    language,
    historySearch,
    onHistorySearchChange,
}: AdminHistoryPageProps) {
    const { t } = useTranslation();
    const controls = adminHistoryControls(historySearch, onHistorySearchChange);
    const query = useAdminSearchFilterOverview(controls.range);
    const format = useStatisticsFormat(language);
    const historyFigures = useSearchFilterHistoryFigures(format);

    let content: ReactNode;
    const state = useAdminHistoryView(query, controls.range);
    if (state.data) {
        content = (
            <div className="flex flex-col gap-14 md:gap-[72px]">
                <FiltersBlock filters={state.data.filters} language={language} format={format} />
                <PerUserBlock perUser={state.data.perUser} format={format} />
                <CriteriaBlock overview={state.data} format={format} />
                <RunsBlock matching={state.data.matching} language={language} format={format} />
                <MatchesBlock
                    statistics={state.data.matchStatistics}
                    language={language}
                    format={format}
                />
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
        content = <ActivityStatisticsSkeleton label={t("adminStatistics.searchFilters.loading")} />;
    }

    return (
        <>
            <AdminPageHeader
                title={t("adminNavigation.items.savedSearches")}
                views={
                    <AdminSectionViews
                        section="saved-searches"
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

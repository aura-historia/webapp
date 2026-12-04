import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type {
    AdminDailyListingSourceStatistics,
    AdminDailyProductListingStatistics,
    AdminDailySearchFilterStatistics,
    AdminDailyUserStatistics,
    AdminDailyWatchlistStatistics,
} from "@/data/internal/admin/AdminDailyStatistics.ts";
import type { AdminHistoryDay } from "@/data/internal/admin/AdminHistory.ts";
import { ADMIN_LISTING_LIFECYCLE_KEYS } from "@/data/internal/admin/AdminOverview.ts";
import {
    ADMIN_ACTIVATION_STATE_KEYS,
    ADMIN_MATCH_FEEDBACK_KEYS,
    ADMIN_MATCHING_EVIDENCE_POLICY_KEYS,
} from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import { ADMIN_SOURCE_TYPE_KEYS, ADMIN_TIER_KEYS } from "@/data/internal/admin/AdminStatistics.ts";
import type { AdminHistoryFigure } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import {
    AdminStatisticsTag,
    type StatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";

/**
 * The figures each section's History block offers (boards "Admin · Users — statistics with
 * History" and "Admin · … — History block"), in the order of their tiles.
 */

const key = (section: string, name: string) => `adminStatistics.history.${section}.${name}`;

/** Totals follow the live counts' rule: estimated from about 100,000 listings on. */
const ESTIMATE_FROM = 100_000;

function estimatedTag(t: TFunction) {
    return (days: readonly AdminHistoryDay<AdminDailyProductListingStatistics>[]) =>
        days.some((day) => day.total >= ESTIMATE_FROM) ? (
            <AdminStatisticsTag tone="sample" title={t("adminStatistics.history.estimatedHint")}>
                {t("adminStatistics.history.estimated")}
            </AdminStatisticsTag>
        ) : null;
}

function measurementTag(t: TFunction) {
    return (days: readonly AdminHistoryDay<AdminDailyProductListingStatistics>[]) =>
        days.some((day) => day.coverage.measurement === "SAMPLE") ? (
            <AdminStatisticsTag tone="sample" title={t("adminStatistics.history.sampleHint")}>
                {t("adminStatistics.history.measurement.SAMPLE")}
            </AdminStatisticsTag>
        ) : (
            <AdminStatisticsTag tone="exact" title={t("adminStatistics.history.exactHint")}>
                {t("adminStatistics.history.measurement.EXACT")}
            </AdminStatisticsTag>
        );
}

export function useUserHistoryFigures(): readonly AdminHistoryFigure<AdminDailyUserStatistics>[] {
    const { t } = useTranslation();
    return useMemo(() => {
        const k = (name: string) => t(key("users", name));
        return [
            {
                id: "users",
                label: k("users"),
                title: k("usersTitle"),
                kind: "level",
                value: (day) => day.total,
                parts: {
                    label: k("byTier"),
                    ofTotal: true,
                    items: ADMIN_TIER_KEYS.map((tier) => ({
                        id: tier,
                        label: t(`adminOverview.users.tiers.${tier}`),
                        value: (day: AdminDailyUserStatistics) => day.byTier[tier],
                    })),
                },
            },
            {
                id: "signups",
                label: k("signups"),
                title: k("signupsTitle"),
                kind: "flow",
                value: (day) => day.signups,
            },
            {
                id: "active",
                label: k("active"),
                title: k("activeTitle"),
                kind: "daily",
                value: (day) => day.active.today,
                parts: {
                    label: k("byTier"),
                    ofTotal: true,
                    items: ADMIN_TIER_KEYS.map((tier) => ({
                        id: tier,
                        label: t(`adminOverview.users.tiers.${tier}`),
                        value: (day: AdminDailyUserStatistics) => day.activeByTier[tier].today,
                    })),
                },
                note: k("activeNote"),
            },
            {
                id: "deletions",
                label: k("deletions"),
                title: k("deletionsTitle"),
                kind: "flow",
                value: (day) => day.deletions,
            },
            {
                id: "suspended",
                label: k("suspended"),
                title: k("suspendedTitle"),
                kind: "level",
                value: (day) => day.suspended,
            },
            {
                id: "consent",
                label: k("consent"),
                title: k("consentTitle"),
                kind: "level",
                value: (day) => day.withMarketingConsent,
                parts: {
                    label: k("consentChanges"),
                    ofTotal: false,
                    items: [
                        {
                            id: "granted",
                            label: k("granted"),
                            kind: "flow",
                            value: (day: AdminDailyUserStatistics) => day.marketingConsentGranted,
                        },
                        {
                            id: "withdrawn",
                            label: k("withdrawn"),
                            kind: "flow",
                            value: (day: AdminDailyUserStatistics) => day.marketingConsentWithdrawn,
                        },
                    ],
                },
                note: k("consentNote"),
            },
            {
                id: "withSearchFilter",
                label: k("withSearchFilter"),
                title: k("withSearchFilterTitle"),
                kind: "level",
                value: (day) => day.withActiveSearchFilter,
            },
            {
                id: "withWatchlist",
                label: k("withWatchlist"),
                title: k("withWatchlistTitle"),
                kind: "level",
                value: (day) => day.withActiveWatchlist,
            },
            {
                id: "withIntegration",
                label: k("withIntegration"),
                title: k("withIntegrationTitle"),
                kind: "level",
                value: (day) => day.withIntegration,
                parts: {
                    label: k("ofThem"),
                    ofTotal: false,
                    items: [
                        {
                            id: "used",
                            label: k("usedLast7Days"),
                            value: (day: AdminDailyUserStatistics) =>
                                day.withIntegrationUsedLast7Days,
                        },
                    ],
                },
                note: k("withIntegrationNote"),
            },
        ];
    }, [t]);
}

export function useSearchFilterHistoryFigures(
    format: StatisticsFormat,
): readonly AdminHistoryFigure<AdminDailySearchFilterStatistics>[] {
    const { t } = useTranslation();
    return useMemo(() => {
        const k = (name: string) => t(key("searchFilters", name));
        const runSummary = (days: readonly AdminHistoryDay<AdminDailySearchFilterStatistics>[]) => {
            const completed = days.filter((day) => day.matchingRun?.status === "COMPLETED").length;
            const interrupted = days.filter(
                (day) => day.matchingRun?.status === "INTERRUPTED",
            ).length;
            return {
                value: t("adminStatistics.history.runs.summary", {
                    completed: format.count(completed),
                    days: format.count(days.length),
                }),
                detail: interrupted
                    ? t("adminStatistics.history.runs.detailInterrupted", {
                          count: interrupted,
                          interrupted: format.count(interrupted),
                      })
                    : t("adminStatistics.history.runs.detail"),
            };
        };
        return [
            {
                id: "total",
                label: k("total"),
                title: k("totalTitle"),
                kind: "level",
                value: (day) => day.total,
                parts: {
                    label: k("byState"),
                    ofTotal: true,
                    items: ADMIN_ACTIVATION_STATE_KEYS.map((state) => ({
                        id: state,
                        label: t(`adminStatistics.activity.states.${state}`),
                        value: (day: AdminDailySearchFilterStatistics) => day.byState[state],
                    })),
                },
            },
            {
                id: "notifying",
                label: k("notifying"),
                title: k("notifyingTitle"),
                kind: "level",
                value: (day) => day.activeWithNotifications,
            },
            {
                id: "created",
                label: k("created"),
                title: k("createdTitle"),
                kind: "flow",
                value: (day) => day.created,
            },
            {
                id: "matches",
                label: k("matches"),
                title: k("matchesTitle"),
                kind: "flow",
                value: (day) => day.matchesCreated,
            },
            {
                id: "policy",
                label: k("policy"),
                title: k("policyTitle"),
                kind: "level",
                value: (day) => day.byState.active,
                parts: {
                    label: k("policyParts"),
                    ofTotal: true,
                    items: ADMIN_MATCHING_EVIDENCE_POLICY_KEYS.map((policy) => ({
                        id: policy,
                        label: t(`adminStatistics.searchFilters.policies.${policy}`),
                        value: (day: AdminDailySearchFilterStatistics) =>
                            day.activeByMatchingEvidencePolicy[policy],
                    })),
                },
            },
            {
                id: "feedback",
                label: k("feedback"),
                title: k("feedbackTitle"),
                kind: "level",
                value: (day) =>
                    day.matchFeedbackLast30Days.positive +
                    day.matchFeedbackLast30Days.negative +
                    day.matchFeedbackLast30Days.none,
                parts: {
                    label: k("feedbackParts"),
                    ofTotal: true,
                    items: ADMIN_MATCH_FEEDBACK_KEYS.map((feedback) => ({
                        id: feedback,
                        label: t(`adminStatistics.searchFilters.feedbackKeys.${feedback}`),
                        value: (day: AdminDailySearchFilterStatistics) =>
                            day.matchFeedbackLast30Days[feedback],
                    })),
                },
                note: k("feedbackNote"),
            },
            {
                id: "runs",
                label: k("runs"),
                title: k("runsTitle"),
                kind: "daily",
                value: (day) => day.matchingRun?.filters,
                runStatus: (day) => day.matchingRun?.status,
                // The table repeats the strip's status, which is otherwise only drawn.
                dayNote: (day) =>
                    t(`adminStatistics.history.runs.${day.matchingRun?.status ?? "NONE"}`),
                summary: runSummary,
                note: k("runsNote"),
            },
        ];
    }, [t, format]);
}

export function useWatchlistHistoryFigures(): readonly AdminHistoryFigure<AdminDailyWatchlistStatistics>[] {
    const { t } = useTranslation();
    return useMemo(() => {
        const k = (name: string) => t(key("watchlist", name));
        return [
            {
                id: "total",
                label: k("total"),
                title: k("totalTitle"),
                kind: "level",
                value: (day) => day.total,
                parts: {
                    label: k("byState"),
                    ofTotal: true,
                    items: ADMIN_ACTIVATION_STATE_KEYS.map((state) => ({
                        id: state,
                        label: t(`adminStatistics.activity.states.${state}`),
                        value: (day: AdminDailyWatchlistStatistics) => day.byState[state],
                    })),
                },
            },
            {
                id: "notifying",
                label: k("notifying"),
                title: k("notifyingTitle"),
                kind: "level",
                value: (day) => day.activeWithNotifications,
            },
            {
                id: "created",
                label: k("created"),
                title: k("createdTitle"),
                kind: "flow",
                value: (day) => day.created,
            },
            {
                id: "watched",
                label: k("watched"),
                title: k("watchedTitle"),
                kind: "level",
                value: (day) => day.watchedListings,
            },
            {
                id: "soldOrUnavailable",
                label: k("soldOrUnavailable"),
                title: k("soldOrUnavailableTitle"),
                kind: "level",
                value: (day) => day.watchedListingsActiveSoldOrUnavailable,
                note: k("soldOrUnavailableNote"),
            },
            {
                id: "price",
                label: k("price"),
                title: k("priceTitle"),
                kind: "flow",
                value: (day) => day.priceChangedAlerts,
            },
            {
                id: "availability",
                label: k("availability"),
                title: k("availabilityTitle"),
                kind: "flow",
                value: (day) => day.availabilityChangedAlerts,
            },
        ];
    }, [t]);
}

export function useListingSourceHistoryFigures(): readonly AdminHistoryFigure<AdminDailyListingSourceStatistics>[] {
    const { t } = useTranslation();
    return useMemo(() => {
        const k = (name: string) => t(key("listingSources", name));
        return [
            {
                id: "total",
                label: k("total"),
                title: k("totalTitle"),
                kind: "level",
                value: (day) => day.total,
                parts: {
                    label: k("byType"),
                    ofTotal: true,
                    items: ADMIN_SOURCE_TYPE_KEYS.map((type) => ({
                        id: type,
                        label: t(`adminStatistics.scopes.${type}`),
                        value: (day: AdminDailyListingSourceStatistics) => day.byType[type],
                    })),
                },
            },
            {
                id: "withNewListings",
                label: k("withNewListings"),
                title: k("withNewListingsTitle"),
                kind: "daily",
                value: (day) => day.withNewListings,
                note: k("withNewListingsNote"),
            },
        ];
    }, [t]);
}

export function useProductListingHistoryFigures(): readonly AdminHistoryFigure<AdminDailyProductListingStatistics>[] {
    const { t } = useTranslation();
    return useMemo(() => {
        const k = (name: string) => t(key("productListings", name));
        const coverage = (
            id: "images" | "availability" | "embedding",
        ): AdminHistoryFigure<AdminDailyProductListingStatistics> => ({
            id,
            label: k(id),
            title: k(`${id}Title`),
            kind: "share",
            value: (day) => day.coverage[id],
            dayNote: (day) => t(`adminStatistics.history.measurement.${day.coverage.measurement}`),
            tag: measurementTag(t),
            note: k("coverageNote"),
        });
        return [
            {
                id: "total",
                label: k("total"),
                title: k("totalTitle"),
                kind: "level",
                value: (day) => day.total,
                parts: {
                    label: k("byLifecycle"),
                    ofTotal: true,
                    items: ADMIN_LISTING_LIFECYCLE_KEYS.map((lifecycle) => ({
                        id: lifecycle,
                        label: t(`adminOverview.productListings.lifecycle.${lifecycle}`),
                        value: (day: AdminDailyProductListingStatistics) =>
                            day.byLifecycle[lifecycle],
                    })),
                },
                tag: estimatedTag(t),
                note: k("estimatedNote"),
            },
            {
                id: "active",
                label: k("active"),
                title: k("activeTitle"),
                kind: "level",
                value: (day) => day.byLifecycle.active,
                tag: estimatedTag(t),
                note: k("estimatedNote"),
            },
            {
                id: "created",
                label: k("created"),
                title: k("createdTitle"),
                kind: "flow",
                value: (day) => day.created,
            },
            coverage("images"),
            coverage("availability"),
            coverage("embedding"),
        ];
    }, [t]);
}

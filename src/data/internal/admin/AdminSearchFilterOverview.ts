import type {
    AdminActivationStateCountsData,
    AdminMatchFeedbackData,
    AdminMatchingEvidencePolicyCountsData,
    AdminSearchFilterMatchingRunData,
    AdminSearchFilterOverviewData,
} from "@/client";
import {
    type AdminDailySearchFilterStatistics,
    mapSearchFilterHistory,
} from "./AdminDailyStatistics.ts";
import type { AdminHistory } from "./AdminHistory.ts";
import {
    type AdminCountDistribution,
    type AdminTierKey,
    type AdminWindowCounts,
    checkSchemaVersion,
    count,
    countDistribution,
    InvalidAdminStatisticsError,
    positiveCount,
    tierCounts,
    timestamp,
    windowCounts,
} from "./AdminStatistics.ts";

/** States of saved searches and watchlist entries. */
export type AdminActivationStateKey = "active" | "inactiveByUser" | "inactiveByRestrictedPlan";

export const ADMIN_ACTIVATION_STATE_KEYS: readonly AdminActivationStateKey[] = [
    "active",
    "inactiveByUser",
    "inactiveByRestrictedPlan",
];

export type AdminMatchingEvidencePolicyKey =
    | "textOnly"
    | "textAndOneImage"
    | "enhancedTextAndFourImages";

export const ADMIN_MATCHING_EVIDENCE_POLICY_KEYS: readonly AdminMatchingEvidencePolicyKey[] = [
    "textOnly",
    "textAndOneImage",
    "enhancedTextAndFourImages",
];

export type AdminSearchFilterCriterionKey =
    | "text"
    | "enhancedDescription"
    | "price"
    | "availability"
    | "geography"
    | "shipping"
    | "listingSources"
    | "excludedListingSources"
    | "auctions"
    | "listingDates"
    | "lotDates";

/** The API's order. */
export const ADMIN_SEARCH_FILTER_CRITERION_KEYS: readonly AdminSearchFilterCriterionKey[] = [
    "text",
    "enhancedDescription",
    "price",
    "availability",
    "geography",
    "shipping",
    "listingSources",
    "excludedListingSources",
    "auctions",
    "listingDates",
    "lotDates",
];

export type AdminMatchFeedbackKey = "positive" | "negative" | "none";

export const ADMIN_MATCH_FEEDBACK_KEYS: readonly AdminMatchFeedbackKey[] = [
    "positive",
    "negative",
    "none",
];

export type AdminMatchFeedback = Readonly<Record<AdminMatchFeedbackKey, number>>;

export type AdminMatchingRunStatus = "RUNNING" | "COMPLETED" | "INTERRUPTED";

const MATCHING_RUN_STATUSES: readonly AdminMatchingRunStatus[] = [
    "RUNNING",
    "COMPLETED",
    "INTERRUPTED",
];

export type AdminMatchingRun = {
    readonly windowEnd: Date;
    readonly status: AdminMatchingRunStatus;
    /** Saved searches the run matches. */
    readonly filters: number;
    /** The run's saved searches with at least one failed attempt. */
    readonly failedFilters: number;
};

/** Saved-search metrics (`getAdminSearchFilterOverview`). */
export type AdminSearchFilterOverview = {
    /** Live and exact. */
    readonly filters: {
        readonly total: number;
        readonly byState: Readonly<Record<AdminActivationStateKey, number>>;
        readonly activeWithNotifications: number;
        readonly activeByMatchingEvidencePolicy: Readonly<
            Record<AdminMatchingEvidencePolicyKey, number>
        >;
        /** Most first, as the API orders them. */
        readonly activeByLanguage: readonly {
            /** ISO 639-1 code, as the API sends it. */
            readonly language: string;
            readonly filters: number;
        }[];
        readonly created: AdminWindowCounts;
        /** Active saved searches still waiting for their English intent. */
        readonly intentTranslation: { readonly pending: number; readonly failed: number };
    };
    /** Live and exact. */
    readonly perUser: {
        /** Over the users with at least one active saved search. */
        readonly activeFiltersPerUser: AdminCountDistribution;
        readonly usersAtQuota: Readonly<Record<AdminTierKey, number>>;
    };
    /** Live and exact: active saved searches using each criterion. */
    readonly composition: Readonly<Record<AdminSearchFilterCriterionKey, number>>;
    /** Live and exact: the daily matching runs. */
    readonly matching: {
        readonly latestRun?: AdminMatchingRun;
        readonly lastCompletedRunWindowEnd?: Date;
        readonly interruptedRunsLast30Days: number;
    };
    /**
     * A stored calculation, exact as of `asOf` and refreshed about every six hours. Absent until
     * the first calculation after a deploy is stored.
     */
    readonly matchStatistics?: {
        readonly asOf: Date;
        /** Matches kept at `asOf`, of saved searches in any state. */
        readonly total: number;
        readonly created: AdminWindowCounts;
        /** Over the saved searches active at `asOf`, including those without matches. */
        readonly perActiveFilterLast7Days: AdminCountDistribution;
        readonly activeFiltersWithoutMatchesLast30Days: number;
        readonly feedbackLast30Days: {
            readonly all: AdminMatchFeedback;
            readonly byMatchingEvidencePolicy: Readonly<
                Record<AdminMatchingEvidencePolicyKey, AdminMatchFeedback>
            >;
        };
    };
    /** Figures recorded once per closed UTC day (`history`); a missing day was not recorded. */
    readonly history: AdminHistory<AdminDailySearchFilterStatistics>;
};

export function activationStates(
    data: AdminActivationStateCountsData,
): Readonly<Record<AdminActivationStateKey, number>> {
    return {
        active: count(data.active),
        inactiveByUser: count(data.inactiveByUser),
        inactiveByRestrictedPlan: count(data.inactiveByRestrictedPlan),
    };
}

function policies(
    data: AdminMatchingEvidencePolicyCountsData,
): Readonly<Record<AdminMatchingEvidencePolicyKey, number>> {
    return {
        textOnly: count(data.textOnly),
        textAndOneImage: count(data.textAndOneImage),
        enhancedTextAndFourImages: count(data.enhancedTextAndFourImages),
    };
}

function feedback(data: AdminMatchFeedbackData): AdminMatchFeedback {
    return {
        positive: count(data.positive),
        negative: count(data.negative),
        none: count(data.none),
    };
}

function run(data: AdminSearchFilterMatchingRunData): AdminMatchingRun {
    // A status this client does not know could mean anything; refuse it rather than mislabel it.
    const status = MATCHING_RUN_STATUSES.find((value) => value === data.status);
    if (!status) {
        throw new InvalidAdminStatisticsError(
            `Unknown matching run status: ${String(data.status)}`,
        );
    }
    return {
        windowEnd: timestamp(data.windowEnd),
        status,
        filters: count(data.filters),
        failedFilters: count(data.failedFilters),
    };
}

export function mapToAdminSearchFilterOverview(
    data: AdminSearchFilterOverviewData,
): AdminSearchFilterOverview {
    checkSchemaVersion(data.schemaVersion, "saved-search overview");
    const { filters, perUser, composition, matching, matchStatistics } = data;
    return {
        history: mapSearchFilterHistory(data.history),
        filters: {
            total: count(filters.total),
            byState: activationStates(filters.byState),
            activeWithNotifications: count(filters.activeWithNotifications),
            activeByMatchingEvidencePolicy: policies(filters.activeByMatchingEvidencePolicy),
            activeByLanguage: filters.activeByLanguage.map((entry) => ({
                language: entry.language,
                filters: positiveCount(entry.filters),
            })),
            created: windowCounts(filters.created),
            intentTranslation: {
                pending: count(filters.intentTranslation.pending),
                failed: count(filters.intentTranslation.failed),
            },
        },
        perUser: {
            activeFiltersPerUser: countDistribution(perUser.activeFiltersPerUser),
            usersAtQuota: tierCounts(perUser.usersAtQuota),
        },
        composition: {
            text: count(composition.text),
            enhancedDescription: count(composition.enhancedDescription),
            price: count(composition.price),
            availability: count(composition.availability),
            geography: count(composition.geography),
            shipping: count(composition.shipping),
            listingSources: count(composition.listingSources),
            excludedListingSources: count(composition.excludedListingSources),
            auctions: count(composition.auctions),
            listingDates: count(composition.listingDates),
            lotDates: count(composition.lotDates),
        },
        matching: {
            ...(matching.latestRun && { latestRun: run(matching.latestRun) }),
            ...(matching.lastCompletedRunWindowEnd && {
                lastCompletedRunWindowEnd: timestamp(matching.lastCompletedRunWindowEnd),
            }),
            interruptedRunsLast30Days: count(matching.interruptedRunsLast30Days),
        },
        ...(matchStatistics && {
            matchStatistics: {
                asOf: timestamp(matchStatistics.asOf),
                total: count(matchStatistics.total),
                created: windowCounts(matchStatistics.created),
                perActiveFilterLast7Days: countDistribution(
                    matchStatistics.perActiveFilterLast7Days,
                ),
                activeFiltersWithoutMatchesLast30Days: count(
                    matchStatistics.activeFiltersWithoutMatchesLast30Days,
                ),
                feedbackLast30Days: {
                    all: feedback(matchStatistics.feedbackLast30Days.all),
                    byMatchingEvidencePolicy: {
                        textOnly: feedback(
                            matchStatistics.feedbackLast30Days.byMatchingEvidencePolicy.textOnly,
                        ),
                        textAndOneImage: feedback(
                            matchStatistics.feedbackLast30Days.byMatchingEvidencePolicy
                                .textAndOneImage,
                        ),
                        enhancedTextAndFourImages: feedback(
                            matchStatistics.feedbackLast30Days.byMatchingEvidencePolicy
                                .enhancedTextAndFourImages,
                        ),
                    },
                },
            },
        }),
    };
}

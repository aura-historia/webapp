import {
    type QueryClient,
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import {
    adminDecideContentNotice,
    adminGetContentNotice,
    adminSearchContentNotices,
} from "@/client";
import {
    type AdminContentNoticeDecisionInput,
    type AdminContentNoticeFilters,
    type AdminContentNoticePage,
    buildDecideContentNoticeData,
    mapToAdminContentNotice,
    mapToAdminContentNoticeDecided,
    mapToAdminContentNoticePage,
    mapToAdminContentNoticeSearchQuery,
} from "@/data/internal/content-notice/AdminContentNotice.ts";
import { mapToInternalApiError } from "@/data/internal/hooks/ApiError.ts";
import {
    ADMIN_CONTENT_NOTICES_QUERY_KEY,
    ADMIN_LISTING_SOURCES_QUERY_KEY,
    ADMIN_PRODUCT_LISTINGS_QUERY_KEY,
} from "@/features/admin/common/lib/adminQueryKeys.ts";
import { isPublicListingSourceQuery } from "@/features/admin/listing-source-management/api/useAdminListingSources.ts";
import { ADMIN_OVERVIEW_QUERY_KEY } from "@/features/admin/overview/api/useAdminOverview.ts";
import { useApiError } from "@/hooks/common/useApiError.ts";
import { apiErrorCode, ApiRequestError, isIndefiniteStatus } from "@/lib/api/apiRequestError.ts";

export { ADMIN_CONTENT_NOTICES_QUERY_KEY };
export const adminContentNoticeListQueryKey = (filters: AdminContentNoticeFilters) =>
    [...ADMIN_CONTENT_NOTICES_QUERY_KEY, "list", filters] as const;
export const adminContentNoticeDetailQueryKey = (id?: string) =>
    [...ADMIN_CONTENT_NOTICES_QUERY_KEY, "detail", id] as const;

/** Notices hold the notifier's personal data: keep them only while a page shows them. */
const PERSONAL_DATA_GC_TIME = 60_000;

export class AdminContentNoticeRequestError extends ApiRequestError {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message, status);
    }
}

function useAdminContentNoticeError() {
    const { getErrorMessage } = useApiError();
    const { t } = useTranslation();
    return (error: Parameters<typeof mapToInternalApiError>[0], status?: number) => {
        const problem = mapToInternalApiError(error, status);
        let message: string;
        if (problem.status === 404) {
            message = t("adminContentNotices.errors.missing");
        } else if (problem.status === 400) {
            message = t("adminContentNotices.errors.filterRejected");
        } else {
            message = getErrorMessage(problem);
        }
        return new AdminContentNoticeRequestError(message, problem.status);
    };
}

export function useAdminContentNotices(filters: AdminContentNoticeFilters) {
    const requestError = useAdminContentNoticeError();
    return useInfiniteQuery({
        queryKey: adminContentNoticeListQueryKey(filters),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (page: AdminContentNoticePage) => page.searchAfter,
        staleTime: 30_000,
        gcTime: PERSONAL_DATA_GC_TIME,
        queryFn: async ({ pageParam, signal }) => {
            const response = await adminSearchContentNotices({
                query: mapToAdminContentNoticeSearchQuery(filters, pageParam),
                signal,
            });
            if (response.error || !response.data)
                throw requestError(response.error, response.response?.status);
            return mapToAdminContentNoticePage(response.data);
        },
    });
}

export function useAdminContentNotice(id?: string, enabled = true) {
    const requestError = useAdminContentNoticeError();
    return useQuery({
        queryKey: adminContentNoticeDetailQueryKey(id),
        enabled: enabled && Boolean(id),
        staleTime: 30_000,
        gcTime: PERSONAL_DATA_GC_TIME,
        // A missing notice stays missing; other failures get the usual retry.
        retry: (failureCount, error) =>
            !(error instanceof AdminContentNoticeRequestError && error.status === 404) &&
            failureCount < 2,
        queryFn: async ({ signal }) => {
            if (!id) throw new Error("Missing content notice ID");
            const response = await adminGetContentNotice({
                path: { contentNoticeId: id },
                signal,
            });
            if (response.error || !response.data)
                throw requestError(response.error, response.response?.status);
            return mapToAdminContentNotice(response.data);
        },
    });
}

export type AdminContentNoticeDecisionErrorReason =
    | "alreadyDecided"
    | "changed"
    | "missing"
    | "forbidden"
    | "invalid"
    | "indefinite"
    | "requestFailed";

/** Outcomes after which the open record is outdated: it is reloaded and must be read again. */
const DECISION_RECONCILIATION_REASONS = new Set<AdminContentNoticeDecisionErrorReason>([
    "alreadyDecided",
    "changed",
    "missing",
    "indefinite",
]);

/** A failed decision. Its message is fixed copy: problem bodies can echo the rejection reason. */
export class AdminContentNoticeDecisionError extends ApiRequestError {
    constructor(
        message: string,
        status: number | undefined,
        readonly reason: AdminContentNoticeDecisionErrorReason,
    ) {
        super(message, status);
    }

    get requiresReconciliation() {
        return DECISION_RECONCILIATION_REASONS.has(this.reason);
    }
}

export function adminContentNoticeDecisionErrorReason(
    status: number | undefined,
    code?: string,
): AdminContentNoticeDecisionErrorReason {
    if (status === 409) {
        return code === "CONTENT_NOTICE_ALREADY_DECIDED" ? "alreadyDecided" : "changed";
    }
    if (status === 404) return "missing";
    if (status === 401 || status === 403) return "forbidden";
    if (status === 400) return "invalid";
    // 503 may follow a failed commit whose outcome is unknown, like any other server error.
    if (isIndefiniteStatus(status)) return "indefinite";
    return "requestFailed";
}

export function createAdminContentNoticeDecisionError(t: TFunction) {
    return (status: number | undefined, error?: unknown) => {
        const reason = adminContentNoticeDecisionErrorReason(status, apiErrorCode(error));
        return new AdminContentNoticeDecisionError(
            t(`adminContentNotices.decision.errors.${reason}`),
            status,
            reason,
        );
    };
}

/**
 * Reloads the notice (awaited, so the dialog shows the current record before another attempt)
 * and refreshes the lists and the records an approval may have withdrawn or taken down.
 */
async function refreshDecidedNotice(queryClient: QueryClient, id: string) {
    for (const queryKey of [
        [...ADMIN_CONTENT_NOTICES_QUERY_KEY, "list"],
        ADMIN_OVERVIEW_QUERY_KEY,
        ADMIN_LISTING_SOURCES_QUERY_KEY,
        ADMIN_PRODUCT_LISTINGS_QUERY_KEY,
    ] as const) {
        void queryClient.invalidateQueries({ queryKey });
    }
    // An approval can withdraw a source, which public provider pages and search cache.
    void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => isPublicListingSourceQuery(queryKey),
    });
    await queryClient.invalidateQueries({
        queryKey: adminContentNoticeDetailQueryKey(id),
        exact: true,
    });
}

/**
 * Approves or rejects a notice with the version the admin read. Never retried: after a conflict
 * or an unknown outcome the notice is reloaded and the admin decides again.
 */
export function useDecideAdminContentNotice(id: string) {
    const queryClient = useQueryClient();
    const { t } = useTranslation();
    const requestError = createAdminContentNoticeDecisionError(t);
    return useMutation({
        // The variables can hold the rejection reason, which is personal data.
        gcTime: 0,
        retry: false,
        mutationFn: async (input: AdminContentNoticeDecisionInput) => {
            const response = await adminDecideContentNotice({
                path: { contentNoticeId: id },
                body: buildDecideContentNoticeData(input),
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status, response.error);
            }
            return mapToAdminContentNoticeDecided(response.data);
        },
        onSuccess: () => refreshDecidedNotice(queryClient, id),
        onError: async (error) => {
            if (error instanceof AdminContentNoticeDecisionError && error.requiresReconciliation) {
                await refreshDecidedNotice(queryClient, id);
            }
        },
    });
}

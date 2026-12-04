import type { TFunction } from "i18next";
import { InvalidAdminStatisticsError } from "@/data/internal/admin/AdminStatistics.ts";
import { ADMIN_OVERVIEW_QUERY_KEY } from "@/features/admin/overview/api/useAdminOverview.ts";
import { ApiRequestError } from "@/lib/api/apiRequestError.ts";

/**
 * Query keys of the section statistics. They sit under the overview's key, so a mutation that
 * invalidates the overview's aggregates refreshes the statistics too.
 */
export const ADMIN_STATISTICS_QUERY_KEYS = {
    listingSources: [...ADMIN_OVERVIEW_QUERY_KEY, "listing-sources"] as const,
    productListings: [...ADMIN_OVERVIEW_QUERY_KEY, "product-listings"] as const,
    users: [...ADMIN_OVERVIEW_QUERY_KEY, "users"] as const,
    searchFilters: [...ADMIN_OVERVIEW_QUERY_KEY, "search-filters"] as const,
    watchlist: [...ADMIN_OVERVIEW_QUERY_KEY, "watchlist"] as const,
};

/** The statistics endpoints reuse the overview's problems; the copy names the statistics. */
export class AdminStatisticsRequestError extends ApiRequestError {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message, status);
    }

    /** Access is gone: trying again cannot help. */
    get forbidden(): boolean {
        return this.status === 401 || this.status === 403;
    }
}

export type AdminStatisticsErrorFactory = (
    status: number | undefined,
) => AdminStatisticsRequestError;

export function createAdminStatisticsErrorFactory(t: TFunction): AdminStatisticsErrorFactory {
    return (status = 500) => {
        let key: string;
        if (status === 401 || status === 403) {
            key = "adminStatistics.errors.forbidden";
        } else if (status === 503) {
            key = "adminStatistics.errors.unavailable";
        } else {
            key = "adminStatistics.errors.requestFailed";
        }
        return new AdminStatisticsRequestError(t(key), status);
    };
}

/**
 * Reads one statistics endpoint without browser caching (the responses are private and
 * `no-store`) and maps it; a response this client cannot read counts as a failed request.
 */
export async function fetchAdminStatistics<Data, Mapped>(
    request: () => Promise<{ data?: Data; error?: unknown; response?: Response }>,
    map: (data: Data) => Mapped,
    requestError: AdminStatisticsErrorFactory,
): Promise<Mapped> {
    const response = await request();
    if (response.error || !response.data) {
        throw requestError(response.response?.status);
    }
    try {
        return map(response.data);
    } catch (error) {
        if (error instanceof InvalidAdminStatisticsError) throw requestError(500);
        throw error;
    }
}

/**
 * Keeps the previous range's figures on screen while another range loads, unless that read
 * lost access: figures hidden once access is gone must not come back as a placeholder.
 */
export function keepPreviousStatistics<Data>(
    previous: Data | undefined,
    previousQuery: { readonly state: { readonly error: Error | null } } | undefined,
): Data | undefined {
    const error = previousQuery?.state.error;
    if (error instanceof AdminStatisticsRequestError && error.forbidden) return undefined;
    return previous;
}

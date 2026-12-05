import { useState } from "react";
import type { AdminHistoryState } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import { statisticsQueryState } from "@/features/admin/common/components/AdminStatistics.tsx";
import type {
    AdminHistoryGroup,
    AdminHistoryRange,
    AdminHistorySearch,
} from "@/features/admin/common/lib/adminHistory.ts";
import {
    DEFAULT_ADMIN_HISTORY_GROUP,
    DEFAULT_ADMIN_HISTORY_RANGE,
} from "@/features/admin/common/lib/adminHistory.ts";

type HistoryQuery<Data> = {
    readonly data?: Data;
    readonly error: Error | null;
    readonly isPlaceholderData: boolean;
    readonly refetch: () => unknown;
};

export type AdminHistoryView<Data> = ReturnType<typeof statisticsQueryState<Data>> & {
    /** The range of the history shown, which lags the chosen one while it loads or failed. */
    readonly historyRange: AdminHistoryRange;
    readonly historyState: AdminHistoryState;
};

/**
 * What a statistics view with a History block shows. A new range reads the whole overview again;
 * meanwhile, and when that read fails, the previous range stays on screen with its figures.
 */
export function useAdminHistoryView<Data>(
    query: HistoryQuery<Data>,
    range: AdminHistoryRange,
): AdminHistoryView<Data> {
    const [shown, setShown] = useState<{
        readonly data: Data;
        readonly range: AdminHistoryRange;
    }>();
    const forbidden = Boolean(query.error && "forbidden" in query.error && query.error.forbidden);
    const settled = query.data !== undefined && !query.isPlaceholderData && !forbidden;
    if (settled && (shown?.data !== query.data || shown.range !== range)) {
        // Adjusting state while rendering: the last response that belongs to its range.
        setShown({ data: query.data as Data, range });
    } else if (forbidden && shown) {
        // Figures hidden once access is gone must not come back through a later failed range.
        setShown(undefined);
    }
    if (query.isPlaceholderData && query.data !== undefined && shown && !forbidden) {
        return {
            data: query.data,
            outOfDate: false,
            historyRange: shown.range,
            historyState: { kind: "loading", range },
        };
    }
    if (query.data === undefined && query.error && !forbidden && shown && shown.range !== range) {
        return {
            data: shown.data,
            outOfDate: false,
            historyRange: shown.range,
            historyState: { kind: "failed", range, onRetry: () => void query.refetch() },
        };
    }
    return { ...statisticsQueryState(query), historyRange: range, historyState: { kind: "idle" } };
}

/** The History block's range and grouping, read from and written to the view's URL. */
export function adminHistoryControls(
    search: AdminHistorySearch,
    onChange: (search: AdminHistorySearch) => void,
) {
    const range = search.historyDays ?? DEFAULT_ADMIN_HISTORY_RANGE;
    const group = search.group ?? DEFAULT_ADMIN_HISTORY_GROUP;
    return {
        range,
        group,
        onRangeChange: (next: AdminHistoryRange) =>
            onChange({
                ...search,
                historyDays: next === DEFAULT_ADMIN_HISTORY_RANGE ? undefined : next,
            }),
        onGroupChange: (next: AdminHistoryGroup) =>
            onChange({
                ...search,
                group: next === DEFAULT_ADMIN_HISTORY_GROUP ? undefined : next,
            }),
    };
}

/** Props of a statistics view with a History block; its route owns the search params. */
export type AdminHistoryPageProps = {
    readonly language: string;
    readonly historySearch: AdminHistorySearch;
    readonly onHistorySearchChange: (search: AdminHistorySearch) => void;
};

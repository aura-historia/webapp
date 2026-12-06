import type { StatusTone } from "@/components/ui/status-mark.tsx";
import type { ResourceState } from "@/data/internal/common/ResourceState.ts";

/** Each state's label and mark: active ink, paused by its owner hollow, locked by plan brass. */
export const ADMIN_SEARCH_FILTER_STATE: Record<
    ResourceState,
    { readonly key: string; readonly tone: StatusTone }
> = {
    ACTIVE: { key: "adminSearchFilters.states.active", tone: "ink" },
    INACTIVE_BY_USER: { key: "adminSearchFilters.states.pausedByUser", tone: "hollow" },
    INACTIVE_BY_RESTRICTED_PLAN: { key: "adminSearchFilters.states.lockedByPlan", tone: "brass" },
};

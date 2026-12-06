import { BellRing } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
import { StatusMark } from "@/components/ui/status-mark.tsx";
import {
    ADMIN_SEARCH_FILTER_MAX_ID_LENGTH,
    ADMIN_SEARCH_FILTER_STATES,
    type AdminSearchFilterFilters,
} from "@/data/internal/admin/AdminSearchFilter.ts";
import type { ResourceState } from "@/data/internal/common/ResourceState.ts";
import type { UserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";
import {
    type AdminChip,
    AdminActiveChips,
    AdminCell,
    AdminFilterPanel,
    AdminLedger,
    AdminLedgerRow,
    AdminLedgerSkeleton,
    AdminLoadMore,
    AdminPrimaryCell,
    AdminQuickSelect,
    AdminResultLine,
    AdminRowChevron,
    AdminSortSelect,
    AdminTextField,
    AdminToolbar,
} from "@/features/admin/common/components/AdminDirectory.tsx";
import { AdminPageHeader } from "@/features/admin/common/components/AdminPageHeader.tsx";
import { AdminSectionViews } from "@/features/admin/common/components/AdminSectionViews.tsx";
import { AdminStatePanel } from "@/features/admin/common/components/AdminStatePanel.tsx";
import { formatAdminDateTime } from "@/features/admin/common/lib/adminDates.ts";
import { getQueryTerms } from "@/features/saved-searches/hooks/useSearchFilterCriteria.ts";
import { formatNumber, formatShortDate, formatTime } from "@/lib/utils.ts";
import {
    AdminSearchFilterRequestError,
    useAdminSearchFilters,
} from "../api/useAdminSearchFilters.ts";
import { AdminSearchFilterDialog } from "../components/AdminSearchFilterDialog.tsx";
import { ADMIN_SEARCH_FILTER_STATE } from "../lib/adminSearchFilterPresentation.ts";
import {
    ADMIN_SEARCH_FILTER_SORT_OPTIONS,
    type AdminSearchFilterRouteSearch,
    adminSearchFilterFiltersOf,
    adminSearchFilterSortValue,
} from "../lib/adminSearchFilterSearch.ts";

const COLUMNS = "minmax(0, 2.4fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 0.9fr) 16px";

/** Drops empty values so the URL and the query key only hold active filters. */
function clean(search: AdminSearchFilterRouteSearch): AdminSearchFilterRouteSearch {
    return Object.fromEntries(
        Object.entries(search).filter(([, value]) => typeof value === "string" && value.trim()),
    ) as AdminSearchFilterRouteSearch;
}

/** A UTC timestamp for a ledger cell, e.g. "6 Dec 2026, 14:02". */
function formatUpdated(date: Date, language: string): string {
    return `${formatShortDate(date, language, "UTC")}, ${formatTime(date, language, "UTC")}`;
}

/**
 * Every user's saved searches, read-only (board "Admin · Directory — Saved searches"): state and
 * owner filters in the URL, keyset pages without a total, rows that open the record dialog (also
 * by URL).
 */
export function AdminSearchFiltersPage({
    search,
    language,
    onSearchChange,
}: {
    readonly search: AdminSearchFilterRouteSearch;
    readonly language: string;
    readonly onSearchChange: (search: AdminSearchFilterRouteSearch) => void;
}) {
    const { t, i18n } = useTranslation();
    const filters = adminSearchFilterFiltersOf(search);
    const {
        data,
        isPending,
        error,
        refetch,
        hasNextPage,
        fetchNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
    } = useAdminSearchFilters(filters);
    const items = data?.pages.flatMap((page) => page.items) ?? [];
    const selected = items.find((item) => item.id === search.searchFilter);

    const setFilters = (next: AdminSearchFilterFilters) =>
        onSearchChange(clean({ ...next, searchFilter: search.searchFilter }));
    const update = (patch: Partial<AdminSearchFilterFilters>) =>
        setFilters({ ...filters, ...patch });
    const resetFilters = () => update({ userId: undefined, state: undefined });
    const openSearchFilter = (id?: string) =>
        onSearchChange(clean({ ...filters, searchFilter: id }));

    const stateOptions = ADMIN_SEARCH_FILTER_STATES.map((state) => ({
        value: state,
        label: t(ADMIN_SEARCH_FILTER_STATE[state].key),
    }));
    const chips = filterChips(filters, t, update);
    const hasFilters = chips.length > 0;
    let content: ReactNode;
    if (error && items.length === 0) {
        content = (
            <ListError
                error={error}
                ownerFiltered={Boolean(filters.userId)}
                onReset={resetFilters}
                onRetry={() => refetch()}
            />
        );
    } else if (isPending) {
        content = <AdminLedgerSkeleton label={t("adminSearchFilters.loading")} />;
    } else if (items.length === 0) {
        content = (
            <AdminStatePanel
                tone="empty"
                icon={hasFilters ? undefined : BellRing}
                title={t(hasFilters ? "adminSearchFilters.noMatches" : "adminSearchFilters.empty")}
            >
                {hasFilters && (
                    <Button onClick={resetFilters} variant="secondary">
                        {t("adminCommon.filters.clearSearch")}
                    </Button>
                )}
            </AdminStatePanel>
        );
    } else {
        content = (
            <>
                <AdminLedger
                    label={t("adminSearchFilters.list.label")}
                    columns={COLUMNS}
                    headings={[
                        t("adminSearchFilters.columns.searchFilter"),
                        t("adminSearchFilters.columns.state"),
                        t("adminSearchFilters.columns.owner"),
                        t("adminSearchFilters.columns.updated"),
                    ]}
                >
                    {items.map((item) => (
                        <SearchFilterRow
                            key={item.id}
                            filter={item}
                            selected={item.id === search.searchFilter}
                            onOpen={() => openSearchFilter(item.id)}
                        />
                    ))}
                </AdminLedger>
                <AdminLoadMore
                    hasNextPage={hasNextPage}
                    isFetchingNextPage={isFetchingNextPage}
                    isError={isFetchNextPageError}
                    onLoadMore={() => fetchNextPage()}
                    label={t("adminSearchFilters.list.loadMore")}
                    endLabel={t("adminSearchFilters.list.end")}
                />
            </>
        );
    }

    return (
        <>
            <AdminPageHeader
                title={t("adminNavigation.items.savedSearches")}
                views={
                    <AdminSectionViews
                        section="saved-searches"
                        current="directory"
                        language={language}
                    />
                }
            />
            <AdminToolbar
                label={t("adminSearchFilters.filters.title")}
                quickFilters={
                    <AdminQuickSelect
                        label={t("adminSearchFilters.filters.state")}
                        value={filters.state ?? ""}
                        options={stateOptions}
                        onChange={(value) =>
                            update({ state: (value || undefined) as ResourceState | undefined })
                        }
                    />
                }
                panelLabel={t("adminSearchFilters.filters.byOwner")}
                panelCount={filters.userId ? 1 : 0}
                panel={
                    <OwnerFilterPanel
                        userId={filters.userId}
                        onApply={(userId) => update({ userId })}
                        onReset={() => update({ userId: undefined })}
                    />
                }
                chips={<AdminActiveChips chips={chips} onClearAll={resetFilters} />}
            />
            <AdminResultLine
                summary={t("adminCommon.result.loaded", {
                    loaded: formatNumber(items.length, i18n.language),
                })}
                sort={
                    <AdminSortSelect
                        value={adminSearchFilterSortValue(filters)}
                        options={ADMIN_SEARCH_FILTER_SORT_OPTIONS.map((option) => ({
                            value: option.value,
                            label: t(option.labelKey),
                        }))}
                        onChange={(value) => {
                            const option = ADMIN_SEARCH_FILTER_SORT_OPTIONS.find(
                                (candidate) => candidate.value === value,
                            );
                            if (option) update({ sort: option.sort, order: option.order });
                        }}
                    />
                }
            />
            {content}
            <AdminSearchFilterDialog
                searchFilterId={search.searchFilter}
                summary={selected}
                language={language}
                onClose={() => openSearchFilter()}
            />
        </>
    );
}

type Translate = ReturnType<typeof useTranslation>["t"];

/** One removable chip per active filter. */
function filterChips(
    filters: AdminSearchFilterFilters,
    t: Translate,
    update: (patch: Partial<AdminSearchFilterFilters>) => void,
): AdminChip[] {
    const chips: AdminChip[] = [];
    if (filters.userId) {
        chips.push({
            key: "owner",
            label: `${t("adminSearchFilters.filters.owner")}: ${filters.userId}`,
            onRemove: () => update({ userId: undefined }),
        });
    }
    if (filters.state) {
        chips.push({
            key: "state",
            label: `${t("adminSearchFilters.filters.state")}: ${t(ADMIN_SEARCH_FILTER_STATE[filters.state].key)}`,
            onRemove: () => update({ state: undefined }),
        });
    }
    return chips;
}

/**
 * The first page failed. Only the owner ID is free text, so a 400 with an owner filter blames it
 * and offers Reset filters; a 400 without one names no filter the admin could fix.
 */
function ListError({
    error,
    ownerFiltered,
    onReset,
    onRetry,
}: {
    readonly error: Error;
    readonly ownerFiltered: boolean;
    readonly onReset: () => void;
    readonly onRetry: () => void;
}) {
    const { t } = useTranslation();
    const rejected = error instanceof AdminSearchFilterRequestError && error.status === 400;
    if (rejected && ownerFiltered) {
        return (
            <AdminStatePanel tone="error" title={t("adminSearchFilters.errors.filterRejected")}>
                <Button onClick={onReset} variant="secondary">
                    {t("adminCommon.filters.clearSearch")}
                </Button>
            </AdminStatePanel>
        );
    }
    return (
        <AdminStatePanel
            tone="error"
            title={rejected ? t("adminSearchFilters.errors.requestFailed") : error.message}
        >
            <Button onClick={onRetry} variant="secondary">
                {t("adminCommon.retry")}
            </Button>
        </AdminStatePanel>
    );
}

function SearchFilterRow({
    filter,
    selected,
    onOpen,
}: {
    readonly filter: UserSearchFilter;
    readonly selected: boolean;
    readonly onOpen: () => void;
}) {
    const { t, i18n } = useTranslation();
    const terms = getQueryTerms(filter.search);
    const state = ADMIN_SEARCH_FILTER_STATE[filter.state];
    return (
        <AdminLedgerRow
            selected={selected}
            onClick={onOpen}
            aria-label={t("adminSearchFilters.list.open", { name: filter.name })}
        >
            <AdminPrimaryCell
                title={filter.name}
                sub={
                    terms.length > 0
                        ? terms.map((term) => `“${term}”`).join(" · ")
                        : t("adminSearchFilters.list.noTerms")
                }
            />
            <AdminCell head={t("adminSearchFilters.columns.state")}>
                <StatusMark tone={state.tone} label={t(state.key)} />
            </AdminCell>
            <AdminCell head={t("adminSearchFilters.columns.owner")}>
                <code
                    title={filter.userId}
                    className="truncate font-mono text-meta text-ink-secondary"
                >
                    {filter.userId}
                </code>
            </AdminCell>
            <AdminCell head={t("adminSearchFilters.columns.updated")}>
                <time
                    dateTime={filter.updated.toISOString()}
                    className="tabular-nums"
                    title={formatAdminDateTime(filter.updated, i18n.language)}
                >
                    {formatUpdated(filter.updated, i18n.language)}
                </time>
            </AdminCell>
            <AdminRowChevron />
        </AdminLedgerRow>
    );
}

/** The owner filter: one exact user ID, applied with the panel's Apply. */
function OwnerFilterPanel({
    userId,
    onApply,
    onReset,
}: {
    readonly userId?: string;
    readonly onApply: (userId: string | undefined) => void;
    readonly onReset: () => void;
}) {
    const { t } = useTranslation();
    const [draft, setDraft] = useState(userId ?? "");
    return (
        <AdminFilterPanel
            onApply={() => {
                onApply(draft.trim() || undefined);
                return undefined;
            }}
            onReset={onReset}
        >
            <AdminTextField
                label={t("adminSearchFilters.filters.ownerUserId")}
                value={draft}
                onChange={setDraft}
                placeholder="usr_…"
                maxLength={ADMIN_SEARCH_FILTER_MAX_ID_LENGTH}
                mono
            />
        </AdminFilterPanel>
    );
}

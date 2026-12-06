import { Link } from "@tanstack/react-router";
import { List, LockKeyhole, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonVariants, Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusMark } from "@/components/ui/status-mark.tsx";
import type { UserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";
import { AdminFacts } from "@/features/admin/common/components/AdminFacts.tsx";
import { AdminRecordDialog } from "@/features/admin/common/components/AdminRecordDialog.tsx";
import { AdminStatePanel } from "@/features/admin/common/components/AdminStatePanel.tsx";
import { formatAdminDateTime } from "@/features/admin/common/lib/adminDates.ts";
import {
    ADMIN_INSET_CLASS,
    ADMIN_SECTION_TITLE_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { AdminErrorLine } from "@/features/admin/partnership-management/components/AdminConflictNotice.tsx";
import { useAdminUser } from "@/features/admin/user-management/api/useAdminUsers.ts";
import { adminUserDisplayName } from "@/features/admin/user-management/components/AdminUserPicker.tsx";
import { DEFAULT_ADMIN_USER_FILTERS } from "@/features/admin/user-management/lib/adminUserSearch.ts";
import { SearchFilterConfigurationGrid } from "@/features/saved-searches/components/SearchFilterConfigurationGrid.tsx";
import { useRetainedDialogValue } from "@/hooks/common/useRetainedDialogValue.ts";
import { cn } from "@/lib/utils.ts";
import {
    AdminSearchFilterRequestError,
    useAdminSearchFilter,
} from "../api/useAdminSearchFilters.ts";
import { ADMIN_SEARCH_FILTER_STATE } from "../lib/adminSearchFilterPresentation.ts";

/**
 * The read-only record of one saved search, whoever owns it (board "Admin · Saved search — record
 * dialog"): its state and notifications, the owner resolved through the admin user read, and the
 * criteria as the owner sees them. The API has no write path for other users' saved searches.
 */
export function AdminSearchFilterDialog({
    searchFilterId: requestedId,
    summary: requestedSummary,
    language,
    onClose,
}: {
    readonly searchFilterId?: string;
    /** The row that opened the dialog: fills the header while the record loads. */
    readonly summary?: UserSearchFilter;
    readonly language: string;
    readonly onClose: () => void;
}) {
    const { t } = useTranslation();
    const open = Boolean(requestedId);
    const [searchFilterId, releaseId] = useRetainedDialogValue(requestedId, open);
    const [summary, releaseSummary] = useRetainedDialogValue(requestedSummary, open);
    const { data, isPending, error, refetch } = useAdminSearchFilter(searchFilterId, open);
    const header = data ?? (summary?.id === searchFilterId ? summary : undefined);

    return (
        <AdminRecordDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
            onCloseAutoFocus={() => {
                releaseId();
                releaseSummary();
            }}
            eyebrow={t("adminSearchFilters.detail.eyebrow")}
            title={header?.name ?? t("adminSearchFilters.detail.fallbackTitle")}
            subtitle={header && <HeaderSubtitle filter={header} />}
        >
            <DialogBody
                filter={data}
                error={error}
                isPending={isPending}
                language={language}
                onRetry={() => void refetch()}
                onClose={onClose}
            />
        </AdminRecordDialog>
    );
}

function HeaderSubtitle({ filter }: { readonly filter: UserSearchFilter }) {
    const { t } = useTranslation();
    const state = ADMIN_SEARCH_FILTER_STATE[filter.state];
    return (
        <span className="flex flex-wrap items-center gap-2">
            <StatusMark tone={state.tone} label={t(state.key)} className="text-ink" />
            <span aria-hidden="true" className="text-ink-muted">
                ·
            </span>
            <span>
                {t(
                    filter.notifications
                        ? "adminSearchFilters.detail.notificationsOn"
                        : "adminSearchFilters.detail.notificationsOff",
                )}
            </span>
        </span>
    );
}

/** The record, or its not-found, failed or loading state. */
function DialogBody({
    filter,
    error,
    isPending,
    language,
    onRetry,
    onClose,
}: {
    readonly filter?: UserSearchFilter;
    readonly error: Error | null;
    readonly isPending: boolean;
    readonly language: string;
    readonly onRetry: () => void;
    readonly onClose: () => void;
}) {
    const { t } = useTranslation();
    if (filter) return <SearchFilterRecord filter={filter} language={language} />;
    if (
        error instanceof AdminSearchFilterRequestError &&
        (error.status === 404 || error.status === 400)
    ) {
        return (
            <AdminStatePanel
                tone="empty"
                framed={false}
                className="min-h-0 py-6"
                title={t("adminSearchFilters.errors.missing")}
            >
                <Button onClick={onClose} variant="secondary">
                    {t("adminSearchFilters.detail.back")}
                </Button>
            </AdminStatePanel>
        );
    }
    if (error) {
        // Lost access stays lost; only other failures are worth another try.
        const denied =
            error instanceof AdminSearchFilterRequestError &&
            (error.status === 401 || error.status === 403);
        return (
            <div className="flex flex-wrap items-center justify-between gap-3.5">
                <AdminErrorLine
                    message={denied ? error.message : t("adminSearchFilters.errors.detailFailed")}
                    className="text-body-sm"
                />
                {!denied && (
                    <Button onClick={onRetry} variant="secondary" size="sm">
                        <span className="text-box-cap">{t("adminCommon.retry")}</span>
                    </Button>
                )}
            </div>
        );
    }
    if (!isPending) return null;
    return (
        <div aria-busy="true" className="flex flex-col gap-3.5">
            <div className="grid grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((index) => (
                    <Skeleton key={index} className="h-10 rounded-sm" />
                ))}
            </div>
            <Skeleton className="h-24 rounded-md" />
            <Skeleton className="h-40 rounded-panel" />
            <output className="block text-meta text-ink-secondary">
                {t("adminSearchFilters.loadingDetail")}
            </output>
        </div>
    );
}

function SearchFilterRecord({
    filter,
    language,
}: {
    readonly filter: UserSearchFilter;
    readonly language: string;
}) {
    const { t, i18n } = useTranslation();
    return (
        <>
            <AdminFacts
                facts={[
                    {
                        key: "id",
                        label: t("adminSearchFilters.fields.id"),
                        value: filter.id,
                        mono: true,
                    },
                    {
                        key: "notifications",
                        label: t("adminSearchFilters.fields.notifications"),
                        value: t(
                            filter.notifications
                                ? "adminSearchFilters.fields.on"
                                : "adminSearchFilters.fields.off",
                        ),
                    },
                    {
                        key: "created",
                        label: t("adminSearchFilters.fields.created"),
                        value: formatAdminDateTime(filter.created, i18n.language),
                    },
                    {
                        key: "updated",
                        label: t("adminSearchFilters.fields.updated"),
                        value: formatAdminDateTime(filter.updated, i18n.language),
                    },
                ]}
            />
            <Section id="owner" title={t("adminSearchFilters.owner.title")}>
                <OwnerRows userId={filter.userId} />
                <div className="flex flex-wrap gap-2.5">
                    <Link
                        to="/$lng/admin/users"
                        params={{ lng: language }}
                        search={{ ...DEFAULT_ADMIN_USER_FILTERS, userId: filter.userId }}
                        className={cn(
                            buttonVariants({ variant: "secondary" }),
                            "basis-full sm:basis-auto",
                        )}
                    >
                        <UserRound aria-hidden="true" className="size-4" strokeWidth={1.7} />
                        {t("adminSearchFilters.owner.openAccount")}
                    </Link>
                    <Link
                        to="/$lng/admin/saved-searches"
                        params={{ lng: language }}
                        search={{ userId: filter.userId }}
                        className={cn(
                            buttonVariants({ variant: "secondary" }),
                            "basis-full sm:basis-auto",
                        )}
                    >
                        <List aria-hidden="true" className="size-4" strokeWidth={1.7} />
                        {t("adminSearchFilters.owner.allOfUser")}
                    </Link>
                </div>
            </Section>
            <Section id="criteria" title={t("adminSearchFilters.criteria.title")}>
                <SearchFilterConfigurationGrid
                    search={filter.search}
                    enhancedSearchDescription={filter.enhancedSearchDescription}
                    geography={filter.geography}
                    className="bg-surface sm:px-[22px]"
                />
            </Section>
            <p className="flex items-start gap-2.5 rounded-md bg-surface-sunken px-3.5 py-3 text-meta text-ink-secondary">
                <LockKeyhole
                    aria-hidden="true"
                    className="mt-0.5 size-[15px] shrink-0 text-ink-muted"
                    strokeWidth={1.8}
                />
                <span>{t("adminSearchFilters.detail.readOnly")}</span>
            </p>
        </>
    );
}

/** The owner's account, read with the admin user detail; the ID alone when it cannot be read. */
function OwnerRows({ userId }: { readonly userId: string }) {
    const { t } = useTranslation();
    const owner = useAdminUser(userId);
    let account: ReactNode;
    if (owner.data) {
        const name = adminUserDisplayName(owner.data);
        account = (
            <span className="flex min-w-0 flex-col gap-0.5">
                <span>{name}</span>
                {name !== owner.data.email && (
                    <span className="text-meta break-all text-ink-secondary">
                        {owner.data.email}
                    </span>
                )}
            </span>
        );
    } else if (owner.isError) {
        account = (
            <span className="text-ink-muted">{t("adminSearchFilters.owner.unavailable")}</span>
        );
    } else {
        account = (
            <span aria-busy="true" className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-2.5 w-52" />
                <span className="sr-only">{t("adminSearchFilters.owner.loading")}</span>
            </span>
        );
    }
    const rows = [
        { key: "account", label: t("adminSearchFilters.owner.account"), value: account },
        {
            key: "userId",
            label: t("adminSearchFilters.owner.userId"),
            value: <span className="font-mono text-meta break-all">{userId}</span>,
        },
    ];
    return (
        <dl className={cn(ADMIN_INSET_CLASS, "px-[18px] py-1")}>
            {rows.map((row, index) => (
                <div
                    key={row.key}
                    className={cn(
                        "grid grid-cols-1 items-baseline gap-0.5 py-[11px] sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4",
                        index < rows.length - 1 && "border-b border-line-subtle",
                    )}
                >
                    <dt className="text-meta text-ink-secondary">{row.label}</dt>
                    <dd className="min-w-0 text-body-sm break-words">{row.value}</dd>
                </div>
            ))}
        </dl>
    );
}

function Section({
    id,
    title,
    children,
}: {
    readonly id: string;
    readonly title: string;
    readonly children: ReactNode;
}) {
    const titleId = `admin-search-filter-${id}`;
    return (
        <section aria-labelledby={titleId} className="flex flex-col gap-3">
            <h3 id={titleId} className={cn(ADMIN_SECTION_TITLE_CLASS, "text-question")}>
                {title}
            </h3>
            {children}
        </section>
    );
}

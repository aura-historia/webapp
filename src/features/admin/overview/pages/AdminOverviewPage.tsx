import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import {
    ADMIN_APPLICATION_STATE_KEYS,
    ADMIN_CONTENT_NOTICE_STATE_KEYS,
    ADMIN_LISTING_AVAILABILITY_KEYS,
    ADMIN_LISTING_LIFECYCLE_KEYS,
    ADMIN_USER_TIER_KEYS,
    type AdminApplicationStateKey,
    type AdminOverview,
    type AdminOverviewBreakdown,
} from "@/data/internal/admin/AdminOverview.ts";
import type { AdminSectionRoute } from "@/features/admin/common/components/AdminNav.tsx";
import { AdminStatePanel } from "@/features/admin/common/components/AdminStatePanel.tsx";
import { StatusDot, type StatusTone } from "@/components/ui/status-mark.tsx";
import {
    ADMIN_PAGE_SECTION_TITLE_CLASS,
    ADMIN_PANEL_CLASS,
    ADMIN_SECTION_TITLE_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";
import { useAdminOverview } from "../api/useAdminOverview.ts";
import { AdminOverviewTrends } from "../components/AdminOverviewTrends.tsx";
import { AdminServiceStatusPanel } from "../components/AdminServiceStatusPanel.tsx";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { PAGE_TITLE_CLASS } from "@/components/common/PageHeader.tsx";

type Format = (value: number) => string;

type CountRow = {
    readonly id: string;
    readonly label: string;
    readonly value: number;
    readonly mark?: StatusTone;
    /** Brass bar for the "nothing reported" remainder rows. */
    readonly remainder?: boolean;
};

const APPLICATION_MARKS: Record<AdminApplicationStateKey, StatusTone> = {
    submitted: "hollow",
    inReview: "brass",
    approved: "ink",
    rejected: "oxblood",
    withdrawn: "dashed",
};

function rowsFor<Key extends string>(
    values: AdminOverviewBreakdown<Key>,
    keys: readonly Key[],
    label: (key: Key) => string,
    mark?: (key: Key) => StatusTone,
): CountRow[] {
    return keys.map((key) => ({
        id: key,
        label: label(key),
        value: values[key],
        ...(mark && { mark: mark(key) }),
    }));
}

// ─── Totals ─────────────────────────────────────────────────────────────────

type Total = {
    readonly id: string;
    readonly label: string;
    readonly value: number;
    readonly detail?: string;
    /** Brass ring before the detail: something needs attention. */
    readonly flag?: boolean;
    readonly to: AdminSectionRoute;
};

// Two columns on phones, three from 768px.
const PHONE_COLUMNS = 2;
const DESKTOP_COLUMNS = 3;
/** One tile per entry of `totals` in `OverviewContent`; the loading skeleton mirrors it. */
const TOTAL_TILE_COUNT = 9;

/**
 * A last tile that would sit alone in its row spans the row, so it does not leave a lone tile
 * beside empty cells. Any other tile keeps its single cell.
 */
function loneLastTileSpan(index: number, count: number): string | undefined {
    if (index !== count - 1) return undefined;
    const alonePhone = index % PHONE_COLUMNS === 0;
    const aloneDesktop = index % DESKTOP_COLUMNS === 0;
    return cn(
        alonePhone && "col-span-2",
        aloneDesktop ? "md:col-span-3" : alonePhone && "md:col-span-1",
    );
}

function TotalTile({
    total,
    index,
    count,
    format,
    language,
}: {
    readonly total: Total;
    readonly index: number;
    /** How many tiles the grid holds. */
    readonly count: number;
    readonly format: Format;
    readonly language: string;
}) {
    // Every tile but a row's first has a rule on its left.
    const firstOnPhone = index % PHONE_COLUMNS === 0;
    const firstOnDesktop = index % DESKTOP_COLUMNS === 0;
    return (
        <li
            className={cn(
                "min-w-0 border-b border-line",
                !firstOnPhone && "shadow-[inset_1px_0_0_var(--line)]",
                firstOnDesktop ? "md:shadow-none" : "md:shadow-[inset_1px_0_0_var(--line)]",
                loneLastTileSpan(index, count),
            )}
        >
            <Link
                to={total.to}
                params={{ lng: language }}
                className={cn(
                    // Every tile keeps padding on both sides, so its content never meets the edge.
                    "group flex h-full flex-col gap-2.5 px-4 py-[18px] hover:bg-surface-raised md:px-7 md:py-6",
                    "focus-ring",
                )}
            >
                <span
                    className={cn(
                        monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
                        "flex items-center justify-between gap-2",
                    )}
                >
                    {total.label}
                    <ArrowRight
                        aria-hidden="true"
                        className="size-[13px] shrink-0 transition-transform group-hover:translate-x-[3px] motion-reduce:transition-none"
                        strokeWidth={1.8}
                    />
                </span>
                {/* Sized to fit nine digits in the narrowest tile: two columns on phones, three beside
                    the nav at 1024px. */}
                <span className="font-serif text-question tabular-nums lining-nums md:text-title-md xl:text-title-lg">
                    {format(total.value)}
                </span>
                <span className="flex min-h-5 items-center gap-2 text-meta text-ink-secondary">
                    {total.flag && <StatusDot tone="brass" className="size-2" />}
                    {total.detail}
                </span>
            </Link>
        </li>
    );
}

// ─── Breakdown ──────────────────────────────────────────────────────────────

/**
 * A ruled count list with share bars. `base` is the population each value is measured against;
 * values are shown as reported and never summed.
 */
function CountGroup({
    title,
    rows,
    base,
    format,
    columns = 1,
}: {
    readonly title: string;
    readonly rows: readonly CountRow[];
    readonly base: number;
    readonly format: Format;
    readonly columns?: 1 | 2;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <h4
                className={cn(
                    monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
                    "font-normal",
                )}
            >
                {title}
            </h4>
            <dl
                className={cn(
                    "grid grid-cols-1 gap-x-7 border-t border-line",
                    columns === 2 && "md:grid-cols-2",
                )}
            >
                {rows.map((row) => {
                    const share = base > 0 ? Math.min(row.value / base, 1) : 0;
                    return (
                        <div
                            key={row.id}
                            className={cn(
                                "flex flex-col gap-1.5 border-b border-line-subtle pt-2.5 pb-[9px]",
                                row.value === 0 ? "text-ink-muted" : "text-ink",
                            )}
                        >
                            <div className="flex items-baseline justify-between gap-3">
                                <dt className="inline-flex items-center gap-2 text-body-sm">
                                    {row.mark && <StatusDot tone={row.mark} />}
                                    {row.label}
                                </dt>
                                <dd className="font-serif text-object-title tabular-nums lining-nums">
                                    {format(row.value)}
                                </dd>
                            </div>
                            <span
                                aria-hidden="true"
                                className="h-[3px] overflow-hidden rounded-pill bg-surface-sunken"
                            >
                                <span
                                    className={cn(
                                        "block h-full",
                                        row.remainder ? "bg-brass" : "bg-ink",
                                    )}
                                    style={{ width: `${(share * 100).toFixed(1)}%` }}
                                />
                            </span>
                        </div>
                    );
                })}
            </dl>
        </div>
    );
}

function Panel({
    id,
    title,
    children,
    className,
}: {
    readonly id: string;
    readonly title: string;
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const titleId = `admin-overview-${id}-title`;
    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                ADMIN_PANEL_CLASS,
                "flex min-w-0 flex-col gap-5 px-5 py-[22px] md:p-7",
                className,
            )}
        >
            <h3 id={titleId} className={ADMIN_SECTION_TITLE_CLASS}>
                {title}
            </h3>
            {children}
        </section>
    );
}

function OverviewContent({
    overview,
    language,
}: {
    readonly overview: AdminOverview;
    readonly language: string;
}) {
    const { t } = useTranslation();
    const formatter = new Intl.NumberFormat(language);
    const format: Format = (value) => formatter.format(value);
    const { users, partnershipApplications, parties, partnerships, listingSources } = overview;
    const { contentNotices } = overview;
    const { productListings } = overview;
    const applicationStates = partnershipApplications.byState;
    // Submitted and in-review are distinct states, so their sum is exact.
    const awaitingReview = applicationStates.submitted + applicationStates.inReview;
    const counted = (key: string, value: number) => t(key, { count: value, value: format(value) });

    const totals: Total[] = [
        {
            id: "users",
            label: t("adminOverview.users.title"),
            value: users.total,
            detail: t("adminOverview.totals.usersDetail", {
                count: users.signupsLast7Days,
                signups: format(users.signupsLast7Days),
                consent: format(users.withMarketingConsent),
            }),
            to: "/$lng/admin/users",
        },
        {
            id: "saved-searches",
            label: t("adminOverview.savedSearches.title"),
            value: overview.searchFilters.active,
            detail: t("adminOverview.totals.activeSavedSearches"),
            to: "/$lng/admin/saved-searches",
        },
        {
            id: "watchlist",
            label: t("adminOverview.watchlist.title"),
            value: overview.watchlist.activeEntries,
            detail: t("adminOverview.totals.activeEntries"),
            to: "/$lng/admin/watchlist",
        },
        {
            id: "applications",
            label: t("adminOverview.applications.label"),
            value: partnershipApplications.total,
            detail: counted("adminOverview.totals.awaitingReview", awaitingReview),
            flag: awaitingReview > 0,
            to: "/$lng/admin/partnership-applications",
        },
        {
            id: "partnerships",
            label: t("adminOverview.partnerships.title"),
            value: partnerships.total,
            to: "/$lng/admin/partnerships",
        },
        {
            id: "parties",
            label: t("adminOverview.parties.title"),
            value: parties.total,
            to: "/$lng/admin/parties",
        },
        {
            id: "listing-sources",
            label: t("adminOverview.listingSources.title"),
            value: listingSources.total,
            detail: counted(
                "adminOverview.totals.withoutIngestionMethod",
                listingSources.withoutIngestionMethod,
            ),
            to: "/$lng/admin/listing-sources",
        },
        {
            id: "product-listings",
            label: t("adminOverview.productListings.title"),
            value: productListings.total,
            detail: counted("adminOverview.totals.active", productListings.byLifecycle.active),
            to: "/$lng/admin/product-listings",
        },
        {
            id: "content-notices",
            label: t("adminOverview.contentNotices.title"),
            value: contentNotices.total,
            detail: counted(
                "adminOverview.totals.noticesSubmitted",
                contentNotices.byState.submitted,
            ),
            flag: contentNotices.byState.submitted > 0,
            to: "/$lng/admin/content-notices",
        },
    ];

    return (
        <>
            <section aria-labelledby="admin-overview-totals-title" className="flex flex-col gap-5">
                <h2 id="admin-overview-totals-title" className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                    {t("adminOverview.summary.label")}
                </h2>
                <ul
                    aria-label={t("adminOverview.summary.label")}
                    className="grid grid-cols-2 border-t border-line md:grid-cols-3"
                >
                    {totals.map((total, index) => (
                        <TotalTile
                            key={total.id}
                            total={total}
                            index={index}
                            count={totals.length}
                            format={format}
                            language={language}
                        />
                    ))}
                </ul>
            </section>

            <AdminOverviewTrends trends={overview.trends} language={language} />

            <section
                aria-labelledby="admin-overview-breakdown-title"
                className="flex flex-col gap-5"
            >
                <h2 id="admin-overview-breakdown-title" className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                    {t("adminOverview.breakdown")}
                </h2>
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                    {/* Users and content notices share a column beside the taller applications panel. */}
                    <div className="flex min-w-0 flex-col gap-5">
                        <Panel id="users" title={t("adminOverview.users.title")}>
                            <CountGroup
                                title={t("adminOverview.users.byTier")}
                                rows={rowsFor(users.byTier, ADMIN_USER_TIER_KEYS, (key) =>
                                    t(`adminOverview.users.tiers.${key}`),
                                )}
                                base={users.total}
                                format={format}
                            />
                        </Panel>

                        <Panel id="content-notices" title={t("adminOverview.contentNotices.title")}>
                            {contentNotices.byState.submitted > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-sunken px-4 py-3.5">
                                    <p className="flex items-center gap-2.5 text-body-sm">
                                        <StatusDot tone="hollow" />
                                        <span>
                                            <Trans
                                                i18nKey="adminOverview.contentNotices.submitted"
                                                count={contentNotices.byState.submitted}
                                                values={{
                                                    value: format(contentNotices.byState.submitted),
                                                }}
                                                components={{
                                                    strong: (
                                                        <strong className="font-semibold tabular-nums" />
                                                    ),
                                                }}
                                            />
                                        </span>
                                    </p>
                                    <Link
                                        to="/$lng/admin/content-notices"
                                        params={{ lng: language }}
                                        className={cn(
                                            buttonVariants({ variant: "primary", size: "sm" }),
                                            "h-9 px-3.5",
                                        )}
                                    >
                                        <span className="text-box-cap">
                                            {t("adminOverview.contentNotices.review")}
                                        </span>
                                    </Link>
                                </div>
                            )}
                            <CountGroup
                                title={t("adminOverview.contentNotices.byState")}
                                rows={rowsFor(
                                    contentNotices.byState,
                                    ADMIN_CONTENT_NOTICE_STATE_KEYS,
                                    (key) => t(`adminOverview.contentNotices.states.${key}`),
                                    () => "hollow",
                                )}
                                base={contentNotices.total}
                                format={format}
                            />
                        </Panel>
                    </div>

                    {/* Applications take the second column. */}
                    <div className="flex min-w-0 flex-col gap-5">
                        <Panel id="applications" title={t("adminOverview.applications.label")}>
                            {awaitingReview > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-sunken px-4 py-3.5">
                                    <p className="flex items-center gap-2.5 text-body-sm">
                                        <StatusDot tone="brass" />
                                        <span>
                                            <Trans
                                                i18nKey="adminOverview.applications.awaitingReview"
                                                count={awaitingReview}
                                                values={{ value: format(awaitingReview) }}
                                                components={{
                                                    strong: (
                                                        <strong className="font-semibold tabular-nums" />
                                                    ),
                                                }}
                                            />
                                        </span>
                                    </p>
                                    <Link
                                        to="/$lng/admin/partnership-applications"
                                        params={{ lng: language }}
                                        className={cn(
                                            buttonVariants({ variant: "primary", size: "sm" }),
                                            "h-9 px-3.5",
                                        )}
                                    >
                                        <span className="text-box-cap">
                                            {t("adminOverview.applications.review")}
                                        </span>
                                    </Link>
                                </div>
                            )}
                            <CountGroup
                                title={t("adminOverview.applications.byState")}
                                rows={rowsFor(
                                    applicationStates,
                                    ADMIN_APPLICATION_STATE_KEYS,
                                    (key) => t(`adminOverview.applications.states.${key}`),
                                    (key) => APPLICATION_MARKS[key],
                                )}
                                base={partnershipApplications.total}
                                format={format}
                            />
                        </Panel>
                    </div>

                    <Panel
                        id="product-listings"
                        title={t("adminOverview.productListings.title")}
                        className="lg:col-span-2"
                    >
                        <CountGroup
                            title={t("adminOverview.productListings.byLifecycle")}
                            rows={rowsFor(
                                productListings.byLifecycle,
                                ADMIN_LISTING_LIFECYCLE_KEYS,
                                (key) => t(`adminOverview.productListings.lifecycle.${key}`),
                            )}
                            base={productListings.total}
                            format={format}
                            columns={2}
                        />
                        <CountGroup
                            title={t("adminOverview.productListings.activeAvailability")}
                            rows={[
                                ...rowsFor(
                                    productListings.activeAvailability,
                                    ADMIN_LISTING_AVAILABILITY_KEYS,
                                    (key) => t(`adminOverview.productListings.availability.${key}`),
                                ),
                                {
                                    id: "activeWithoutAvailability",
                                    label: t(
                                        "adminOverview.productListings.activeWithoutAvailability",
                                    ),
                                    value: productListings.activeWithoutAvailability,
                                    remainder: true,
                                },
                            ]}
                            base={productListings.byLifecycle.active}
                            format={format}
                            columns={2}
                        />
                    </Panel>
                </div>
            </section>
        </>
    );
}

function OverviewSkeleton() {
    const { t } = useTranslation();
    const bar = (className: string) => <Skeleton className={className} />;
    return (
        <div aria-busy="true" className="flex flex-col gap-12 md:gap-16">
            <output className="sr-only">{t("adminOverview.loading")}</output>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-40")}
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                    {Array.from({ length: TOTAL_TILE_COUNT }, (_, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed run of identical placeholders
                        <span key={index} className={loneLastTileSpan(index, TOTAL_TILE_COUNT)}>
                            {bar("block h-28 rounded-sm")}
                        </span>
                    ))}
                </div>
            </div>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-48")}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {bar("h-72 rounded-panel")}
                    {bar("h-72 rounded-panel")}
                </div>
            </div>
        </div>
    );
}

export function AdminOverviewPage({ language }: { readonly language: string }) {
    const { t } = useTranslation();
    const overviewQuery = useAdminOverview();
    const stale = Boolean(overviewQuery.data && overviewQuery.error);

    let content: ReactNode;
    if (overviewQuery.data) {
        content = <OverviewContent overview={overviewQuery.data} language={language} />;
    } else if (overviewQuery.error) {
        // Counters stay unavailable on failure; never substitute zero for an unknown value.
        content = (
            <AdminStatePanel tone="error" title={t("adminOverview.unavailable")}>
                <Button onClick={() => void overviewQuery.refetch()} variant="secondary">
                    {t("adminCommon.retry")}
                </Button>
            </AdminStatePanel>
        );
    } else {
        content = <OverviewSkeleton />;
    }

    return (
        <div className="flex flex-col gap-12 md:gap-16">
            <div className="-mb-4 flex flex-col gap-8 md:-mb-6 md:gap-10">
                <h1 className={PAGE_TITLE_CLASS}>{t("adminOverview.pageTitle")}</h1>
                {stale && (
                    <p
                        role="alert"
                        className="flex gap-2.5 rounded-md px-3.5 py-3 text-body-sm shadow-[inset_0_0_0_1.5px_var(--brass)]"
                    >
                        <StatusDot tone="brass" className="mt-1.5" />
                        {t("adminOverview.errors.outOfDate")}
                    </p>
                )}
            </div>
            {/* Independent of the counters, so it stays visible when the overview cannot load. */}
            <AdminServiceStatusPanel language={language} />
            {content}
        </div>
    );
}

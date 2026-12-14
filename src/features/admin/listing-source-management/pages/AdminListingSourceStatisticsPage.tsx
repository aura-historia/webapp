import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
    ADMIN_LISTING_SOURCE_PRESENCE_KEYS,
    ADMIN_LISTINGS_PER_SOURCE_KEYS,
    type AdminListingSourceGroupStatistics,
    type AdminListingSourceOverview,
} from "@/data/internal/admin/AdminListingSourceOverview.ts";
import {
    ADMIN_INGESTION_METHOD_KEYS,
    type AdminIngestionMethodKey,
} from "@/data/internal/admin/AdminOverview.ts";
import {
    ADMIN_SOURCE_TYPE_KEYS,
    type AdminSourceTypeKey,
    type AdminStatisticsScope,
} from "@/data/internal/admin/AdminStatistics.ts";
import { formatCountryName, parseCountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ADMIN_LISTING_SOURCE_INGESTION_METHODS } from "@/data/internal/listing-source/AdminListingSource.ts";
import type { ListingSourceType } from "@/data/internal/listing-source/ListingSourceType.ts";
import { AdminHistoryBlock } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import { useListingSourceHistoryFigures } from "@/features/admin/common/components/AdminHistoryFigures.tsx";
import {
    type AdminHistoryPageProps,
    adminHistoryControls,
    useAdminHistoryView,
} from "@/features/admin/common/lib/useAdminHistoryView.ts";
import { AdminPageHeader } from "@/features/admin/common/components/AdminPageHeader.tsx";
import { AdminSectionViews } from "@/features/admin/common/components/AdminSectionViews.tsx";
import {
    AdminDistributionTable,
    AdminLiveTag,
    AdminScopeSwitch,
    AdminShareRowContent,
    AdminSplitBar,
    AdminStatisticsBlock,
    AdminStatisticsError,
    AdminStatisticsNotice,
    AdminStatisticsOutOfDate,
    AdminStatisticsTag,
    AdminStatPanel,
    type SplitSegment,
    type StatisticsFormat,
    shareOf,
    useCalculationAge,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import { ADMIN_PANEL_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { ADMIN_TILE_FIGURE_CLASS } from "@/features/admin/common/components/AdminStatisticsFigures.tsx";
import { cn } from "@/lib/utils.ts";
import { useAdminListingSourceOverview } from "../api/useAdminListingSourceOverview.ts";
import { DEFAULT_ADMIN_LISTING_SOURCE_FILTERS } from "../lib/adminListingSourceSearch.ts";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

/** Rows a breakdown shows before "Show all". */
const COLLAPSED_ROWS = 8;

const LISTING_SOURCE_TYPE: Record<AdminSourceTypeKey, ListingSourceType> = {
    dealer: "DEALER",
    auctionHouse: "AUCTION_HOUSE",
    marketplace: "MARKETPLACE",
    auctionPlatform: "AUCTION_PLATFORM",
};

type IngestionMethod = (typeof ADMIN_LISTING_SOURCE_INGESTION_METHODS)[number];

const INGESTION_METHOD: Record<AdminIngestionMethodKey, IngestionMethod> = {
    webCrawl: "WEB_CRAWL",
    shopify: "SHOPIFY",
    woocommerce: "WOOCOMMERCE",
    partnerApi: "PARTNER_API",
};

type DirectoryFilter = {
    readonly listingSourceType?: ListingSourceType;
    readonly ingestionMethod?: IngestionMethod;
    readonly country?: ReturnType<typeof parseCountryCode>;
    readonly platformTechnology?: string;
};

/** A link to the listing source directory narrowed to one filter. */
function DirectoryLink({
    language,
    filter,
    className,
    children,
}: {
    readonly language: string;
    readonly filter: DirectoryFilter;
    readonly className: string;
    readonly children: ReactNode;
}) {
    return (
        <Link
            to="/$lng/admin/listing-sources"
            params={{ lng: language }}
            search={{ ...DEFAULT_ADMIN_LISTING_SOURCE_FILTERS, ...filter }}
            className={cn(className, "focus-ring")}
        >
            {children}
        </Link>
    );
}

// ─── Sources (live) ─────────────────────────────────────────────────────────

function TypeTiles({
    sources,
    language,
    format,
}: {
    readonly sources: AdminListingSourceOverview["sources"];
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const tiles: {
        readonly id: AdminStatisticsScope;
        readonly value: number;
        readonly detail: string;
        readonly filter: DirectoryFilter;
    }[] = [
        {
            id: "all",
            value: sources.total,
            detail: t("adminStatistics.listingSources.inDirectory"),
            filter: {},
        },
        ...ADMIN_SOURCE_TYPE_KEYS.map((key) => ({
            id: key,
            value: sources.byType[key],
            detail: format.percent(shareOf(sources.byType[key], sources.total)),
            filter: { listingSourceType: LISTING_SOURCE_TYPE[key] },
        })),
    ];
    return (
        <ul className="grid grid-cols-2 border-t border-line md:grid-cols-5">
            {tiles.map((tile, index) => {
                // Phones: the total spans the first row, the four types sit two by two below it.
                const firstInRowOnPhone = index === 0 || index % 2 === 1;
                return (
                    <li
                        key={tile.id}
                        className={cn(
                            "min-w-0 border-b border-line",
                            index === 0 && "col-span-2 md:col-span-1",
                            !firstInRowOnPhone && "shadow-[inset_1px_0_0_var(--line)]",
                            index === 0
                                ? "md:shadow-none"
                                : "md:shadow-[inset_1px_0_0_var(--line)]",
                        )}
                    >
                        <DirectoryLink
                            language={language}
                            filter={tile.filter}
                            className="group flex h-full flex-col gap-2.5 p-4 hover:bg-surface-raised md:px-5 md:py-[22px]"
                        >
                            <span
                                className={cn(
                                    monoLabelVariants({
                                        size: "legend",
                                        className: "text-ink-muted",
                                    }),
                                    "flex items-center justify-between gap-2",
                                )}
                            >
                                {t(
                                    tile.id === "all"
                                        ? "adminStatistics.listingSources.allSources"
                                        : `adminStatistics.scopes.${tile.id}`,
                                )}
                                <ArrowRight
                                    aria-hidden="true"
                                    className="size-[13px] shrink-0 transition-transform group-hover:translate-x-[3px] motion-reduce:transition-none"
                                    strokeWidth={1.8}
                                />
                            </span>
                            <span
                                className={cn(
                                    "font-serif leading-none tracking-[-0.02em] tabular-nums lining-nums",
                                    ADMIN_TILE_FIGURE_CLASS,
                                )}
                            >
                                {format.count(tile.value)}
                            </span>
                            <span className="text-meta text-ink-secondary">{tile.detail}</span>
                        </DirectoryLink>
                    </li>
                );
            })}
        </ul>
    );
}

type BreakdownRow = {
    readonly id: string;
    readonly label: string;
    readonly code?: string;
    readonly mono?: boolean;
    readonly value: number;
    /** Opens the directory filtered to this row; "Without …" rows have no such filter. */
    readonly filter?: DirectoryFilter;
    readonly remainder?: boolean;
};

const ROW_CLASS = "flex flex-col gap-1.5 pt-2.5 pb-[9px]";

function Breakdown({
    id,
    title,
    note,
    rows,
    remainder,
    total,
    showAllLabel,
    language,
    format,
    wide = false,
}: {
    readonly id: string;
    readonly title: string;
    readonly note: string;
    readonly rows: readonly BreakdownRow[];
    readonly remainder: BreakdownRow;
    readonly total: number;
    /** Needed when there can be more rows than the collapsed list shows. */
    readonly showAllLabel?: string;
    readonly language: string;
    readonly format: StatisticsFormat;
    /** Two columns of rows from 768px, for a panel across the block. */
    readonly wide?: boolean;
}) {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(false);
    const listId = `admin-statistics-${id}-rows`;
    const shown = expanded ? rows : rows.slice(0, COLLAPSED_ROWS);
    return (
        <AdminStatPanel id={id} title={title} note={note} className={cn(wide && "lg:col-span-2")}>
            <ul
                id={listId}
                className={cn(
                    "grid grid-cols-1 gap-x-7 border-t border-line",
                    wide && "md:grid-cols-2",
                )}
            >
                {[...shown, remainder].map((row) => {
                    const content = (
                        <AdminShareRowContent
                            label={row.label}
                            code={row.code}
                            mono={row.mono}
                            value={format.count(row.value)}
                            share={shareOf(row.value, total)}
                            remainder={row.remainder}
                            trailing={
                                row.filter && (
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="size-3 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                                        strokeWidth={2}
                                    />
                                )
                            }
                        />
                    );
                    return (
                        <li key={row.id} className="border-b border-line-subtle">
                            {row.filter ? (
                                <DirectoryLink
                                    language={language}
                                    filter={row.filter}
                                    className={cn(
                                        ROW_CLASS,
                                        "group -mx-2.5 rounded-sm px-2.5 hover:bg-surface-sunken",
                                    )}
                                >
                                    {content}
                                </DirectoryLink>
                            ) : (
                                <div className={ROW_CLASS}>{content}</div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {rows.length > COLLAPSED_ROWS && showAllLabel && (
                <Button
                    aria-expanded={expanded}
                    aria-controls={listId}
                    onClick={() => setExpanded((open) => !open)}
                    variant="secondary"
                    size="sm"
                    className="self-start"
                >
                    <span className="text-box-cap">
                        {expanded ? t("adminStatistics.listingSources.showFewer") : showAllLabel}
                    </span>
                    <ChevronDown
                        aria-hidden="true"
                        className={cn("size-[13px]", expanded && "rotate-180")}
                        strokeWidth={1.9}
                    />
                </Button>
            )}
        </AdminStatPanel>
    );
}

function SourcesBlock({
    sources,
    language,
    format,
}: {
    readonly sources: AdminListingSourceOverview["sources"];
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const countries = sources.byCountry.map((entry): BreakdownRow => {
        const code = parseCountryCode(entry.country);
        return {
            id: entry.country,
            label: code ? formatCountryName(code, language) : entry.country,
            code: entry.country,
            value: entry.sources,
            // A code this client does not know cannot be a directory filter.
            ...(code && { filter: { country: code } }),
        };
    });
    const platforms = sources.byPlatformTechnology.map(
        (entry): BreakdownRow => ({
            id: entry.platformTechnology,
            label: entry.platformTechnology,
            mono: true,
            value: entry.sources,
            filter: { platformTechnology: entry.platformTechnology },
        }),
    );
    return (
        <AdminStatisticsBlock
            id="sources"
            title={t("adminStatistics.listingSources.sources")}
            tags={<AdminLiveTag />}
        >
            <TypeTiles sources={sources} language={language} format={format} />
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <Breakdown
                    id="countries"
                    title={t("adminStatistics.listingSources.byCountry")}
                    note={t("adminStatistics.listingSources.countryNote")}
                    rows={countries}
                    remainder={{
                        id: "withoutCountry",
                        label: t("adminStatistics.listingSources.withoutCountry"),
                        value: sources.withoutCountry,
                        remainder: true,
                    }}
                    total={sources.total}
                    showAllLabel={t("adminStatistics.listingSources.showAllCountries", {
                        count: countries.length,
                    })}
                    language={language}
                    format={format}
                />
                <Breakdown
                    id="platforms"
                    title={t("adminStatistics.listingSources.byPlatform")}
                    note={t("adminStatistics.listingSources.platformNote")}
                    rows={platforms}
                    remainder={{
                        id: "withoutPlatformTechnology",
                        label: t("adminStatistics.listingSources.withoutPlatform"),
                        value: sources.withoutPlatformTechnology,
                        remainder: true,
                    }}
                    total={sources.total}
                    showAllLabel={t("adminStatistics.listingSources.showAllPlatforms", {
                        count: platforms.length,
                    })}
                    language={language}
                    format={format}
                />
                <Breakdown
                    id="methods"
                    title={t("adminStatistics.listingSources.byMethod")}
                    note={t("adminStatistics.listingSources.methodNote")}
                    rows={ADMIN_INGESTION_METHOD_KEYS.map((key) => ({
                        id: key,
                        label: t(`adminStatistics.listingSources.methods.${key}`),
                        value: sources.methodAssignments[key],
                        filter: { ingestionMethod: INGESTION_METHOD[key] },
                    }))}
                    remainder={{
                        id: "withoutIngestionMethod",
                        label: t("adminStatistics.listingSources.withoutMethod"),
                        value: sources.withoutIngestionMethod,
                        remainder: true,
                    }}
                    total={sources.total}
                    language={language}
                    format={format}
                    wide
                />
            </div>
        </AdminStatisticsBlock>
    );
}

// ─── Listings (stored calculation) ──────────────────────────────────────────

const PRESENCE_TONES: Record<
    (typeof ADMIN_LISTING_SOURCE_PRESENCE_KEYS)[number],
    SplitSegment["tone"]
> = {
    withActiveListings: "ink",
    onlyWithdrawnListings: "muted",
    withoutListings: "brass",
};

function GroupStatistics({
    group,
    format,
}: {
    readonly group: AdminListingSourceGroupStatistics;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const { presence, activity, listingsPerSource } = group;
    const sources = ADMIN_LISTING_SOURCE_PRESENCE_KEYS.reduce((sum, key) => sum + presence[key], 0);
    const withListings = presence.withActiveListings + presence.onlyWithdrawnListings;
    const columns = (["mean", "median", "p90", "max"] as const).map((key) =>
        t(`adminStatistics.columns.${key}`),
    );
    return (
        <>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="presence"
                    title={t("adminStatistics.listingSources.presence")}
                    meta={t("adminStatistics.listingSources.sourceCount", {
                        count: sources,
                        value: format.count(sources),
                    })}
                >
                    <AdminSplitBar
                        segments={ADMIN_LISTING_SOURCE_PRESENCE_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminStatistics.listingSources.presenceKeys.${key}`),
                            value: format.count(presence[key]),
                            percent: format.percent(shareOf(presence[key], sources)),
                            share: shareOf(presence[key], sources),
                            tone: PRESENCE_TONES[key],
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="activity"
                    title={t("adminStatistics.listingSources.activity")}
                    meta={t("adminStatistics.listingSources.activityWindow")}
                >
                    <dl className="grid grid-cols-2 border-t border-line">
                        <div className="flex flex-col-reverse gap-1.5 border-b border-line-subtle py-4 pr-4">
                            <dt className="text-meta text-ink-secondary">
                                {t("adminStatistics.listingSources.listingsCreated")}
                            </dt>
                            <dd
                                className={cn(
                                    "font-serif tabular-nums lining-nums",
                                    ADMIN_TILE_FIGURE_CLASS,
                                )}
                            >
                                {format.count(activity.listingsCreatedLast7Days)}
                            </dd>
                        </div>
                        <div className="flex flex-col-reverse gap-1.5 border-b border-line-subtle py-4 pl-4 shadow-[inset_1px_0_0_var(--line-subtle)]">
                            <dt className="text-meta text-ink-secondary">
                                {t("adminStatistics.listingSources.sourcesAdding")}
                            </dt>
                            <dd
                                className={cn(
                                    "font-serif tabular-nums lining-nums",
                                    ADMIN_TILE_FIGURE_CLASS,
                                )}
                            >
                                {format.count(activity.sourcesWithNewListingsLast7Days)}
                            </dd>
                        </div>
                    </dl>
                    <div className="flex items-start gap-3 rounded-md bg-surface-sunken px-4 py-3.5">
                        <StatusDot
                            tone={activity.quietSources > 0 ? "brass" : "hollow"}
                            className="mt-1.5"
                        />
                        <span className="flex flex-col gap-1">
                            <span className="text-body-sm">
                                <Trans
                                    i18nKey="adminStatistics.listingSources.quietSources"
                                    count={activity.quietSources}
                                    values={{ value: format.count(activity.quietSources) }}
                                    components={{
                                        strong: <strong className="font-semibold tabular-nums" />,
                                    }}
                                />
                            </span>
                            <span className="text-meta text-ink-muted">
                                {t("adminStatistics.listingSources.quietNote")}
                            </span>
                        </span>
                    </div>
                </AdminStatPanel>
            </div>
            <AdminStatPanel
                id="per-source"
                title={t("adminStatistics.listingSources.perSource")}
                meta={t("adminStatistics.listingSources.withListings", {
                    count: withListings,
                    value: format.count(withListings),
                })}
                note={t("adminStatistics.listingSources.perSourceNote")}
            >
                <AdminDistributionTable
                    label={t("adminStatistics.listingSources.perSource")}
                    firstColumn={t("adminStatistics.columns.listings")}
                    columns={columns}
                    rows={ADMIN_LISTINGS_PER_SOURCE_KEYS.map((key) => {
                        const value = listingsPerSource[key];
                        return {
                            id: key,
                            label: t(`adminStatistics.listingSources.perSourceRows.${key}`),
                            sub: key === "activeSoldOrUnavailable" || key === "activeOther",
                            cells: [
                                format.decimal(value.mean),
                                format.decimal(value.median),
                                format.decimal(value.p90),
                                format.count(value.max),
                            ],
                        };
                    })}
                />
            </AdminStatPanel>
        </>
    );
}

function ListingsBlock({
    overview,
    language,
    format,
}: {
    readonly overview: AdminListingSourceOverview;
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const statistics = overview.listingStatistics;
    if (!statistics) {
        return (
            <AdminStatisticsBlock
                id="listings"
                title={t("adminStatistics.listingSources.listings")}
            >
                <AdminStatisticsNotice
                    tone="dashed"
                    title={t("adminStatistics.listingSources.notCalculated")}
                >
                    {t("adminStatistics.listingSources.notCalculatedNote")}
                </AdminStatisticsNotice>
            </AdminStatisticsBlock>
        );
    }
    return (
        <CalculatedListings
            statistics={statistics}
            overview={overview}
            language={language}
            format={format}
        />
    );
}

function CalculatedListings({
    statistics,
    overview,
    language,
    format,
}: {
    readonly statistics: NonNullable<AdminListingSourceOverview["listingStatistics"]>;
    readonly overview: AdminListingSourceOverview;
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const [scope, setScope] = useState<AdminStatisticsScope>("all");
    const age = useCalculationAge(statistics.asOf, language);
    const group = statistics.groups[scope];
    const empty = ADMIN_LISTING_SOURCE_PRESENCE_KEYS.every((key) => group.presence[key] === 0);
    const counts = { all: overview.sources.total, ...overview.sources.byType };
    const when = age.relative ? `${age.absolute} · ${age.relative}` : age.absolute;
    return (
        <AdminStatisticsBlock
            id="listings"
            title={t("adminStatistics.listingSources.listings")}
            tags={
                <AdminStatisticsTag
                    tone={age.stale ? "stale" : "calculated"}
                    title={t("adminStatistics.calculatedHint")}
                >
                    {t("adminStatistics.calculated", { time: when })}
                </AdminStatisticsTag>
            }
        >
            {age.stale && (
                <output className="flex items-center gap-2.5 rounded-md bg-surface-sunken px-4 py-3 text-body-sm">
                    <StatusDot tone="brass" />
                    {t("adminStatistics.stale")}
                </output>
            )}
            <AdminScopeSwitch value={scope} onChange={setScope} counts={counts} format={format} />
            {empty ? (
                <AdminStatisticsNotice
                    tone="hollow"
                    title={t(`adminStatistics.listingSources.empty.${scope}`)}
                >
                    {t("adminStatistics.listingSources.emptyNote")}
                </AdminStatisticsNotice>
            ) : (
                <GroupStatistics group={group} format={format} />
            )}
        </AdminStatisticsBlock>
    );
}

// ─── Page ───────────────────────────────────────────────────────────────────

function StatisticsSkeleton() {
    const { t } = useTranslation();
    const bar = (className: string) => <Skeleton className={className} />;
    return (
        <div aria-busy="true" className="flex flex-col gap-14 md:gap-[72px]">
            <output className="sr-only">{t("adminStatistics.listingSources.loading")}</output>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-40")}
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
                    {Array.from({ length: 5 }, (_, index) => (
                        <span
                            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed run of identical placeholders
                            key={index}
                            className={index === 0 ? "col-span-2 md:col-span-1" : undefined}
                        >
                            {bar("h-24 rounded-sm")}
                        </span>
                    ))}
                </div>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-64 rounded-sm")}</span>
                    <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-64 rounded-sm")}</span>
                </div>
            </div>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-36")}
                {bar("h-52 rounded-panel")}
            </div>
        </div>
    );
}

/** Listing sources · Statistics (board "Admin · Listing sources — statistics"). */
export function AdminListingSourceStatisticsPage({
    language,
    historySearch,
    onHistorySearchChange,
}: AdminHistoryPageProps) {
    const { t } = useTranslation();
    const controls = adminHistoryControls(historySearch, onHistorySearchChange);
    const query = useAdminListingSourceOverview(controls.range);
    const format = useStatisticsFormat(language);
    const historyFigures = useListingSourceHistoryFigures();

    let content: ReactNode;
    const state = useAdminHistoryView(query, controls.range);
    if (state.data) {
        content = (
            <div className="flex flex-col gap-14 md:gap-[72px]">
                <SourcesBlock sources={state.data.sources} language={language} format={format} />
                <ListingsBlock overview={state.data} language={language} format={format} />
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
        content = <StatisticsSkeleton />;
    }

    return (
        <>
            <AdminPageHeader
                title={t("adminListingSources.heading")}
                views={
                    <AdminSectionViews
                        section="listing-sources"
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

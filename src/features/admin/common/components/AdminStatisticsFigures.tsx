import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ADMIN_WINDOW_KEYS,
    type AdminCountDistribution,
    type AdminWindowCounts,
    type AdminWindowKey,
} from "@/data/internal/admin/AdminStatistics.ts";
import type { TFunction } from "i18next";
import {
    AdminShareRowContent,
    AdminStatisticsBlock,
    AdminStatisticsNotice,
    AdminStatisticsTag,
    type DistributionRow,
    SEGMENT_CLASS,
    type SplitSegment,
    type StatisticsFormat,
    useCalculationAge,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import { StatusDot, type StatusTone } from "@/components/ui/status-mark.tsx";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

/**
 * Figures, windows, facts and calculated blocks of the statistics views that count people and
 * their activity (boards "Admin · Users — statistics", "Admin · Saved searches — statistics" and
 * "Admin · Watchlist — statistics").
 */

const PHONE_COLUMNS = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3" } as const;
const DESKTOP_COLUMNS = {
    1: "md:grid-cols-1",
    2: "md:grid-cols-2",
    3: "md:grid-cols-3",
    4: "md:grid-cols-4",
} as const;

type Columns = {
    readonly phone: keyof typeof PHONE_COLUMNS;
    readonly desktop: keyof typeof DESKTOP_COLUMNS;
};

/** Every cell but a row's first has a rule and padding on its left, per breakpoint. */
function cellEdge(index: number, columns: Columns) {
    const firstOnPhone = index % columns.phone === 0;
    const firstOnDesktop = index % columns.desktop === 0;
    return cn(
        firstOnPhone ? "pl-0" : "pl-4 shadow-[inset_1px_0_0_var(--line-subtle)]",
        firstOnDesktop
            ? "md:pl-0 md:shadow-none"
            : "md:pl-4 md:shadow-[inset_1px_0_0_var(--line-subtle)]",
    );
}

/**
 * The size of a figure in a ruled tile or figure grid (statistics tiles and figure grids, the
 * overview's Totals), the total included. Fitted to the narrowest tile with the type tokens: six digits in five columns beside
 * the nav at 1024px, seven in four, nine in three.
 */
export const ADMIN_TILE_FIGURE_CLASS = "text-question md:text-title-sm xl:text-title-lg";

// ─── Tiles ──────────────────────────────────────────────────────────────────

export type StatTile = {
    readonly id: string;
    readonly label: string;
    readonly value: string;
    readonly detail?: string;
};

/**
 * The ruled figures under a block's heading. On phones two to a row; with `leadSpans`, the first
 * (the total) takes its own row.
 */
export function AdminStatTiles({
    label,
    tiles,
    desktopColumns,
    leadSpans = false,
}: {
    /** Accessible name of the list. */
    readonly label: string;
    readonly tiles: readonly StatTile[];
    readonly desktopColumns: 3 | 4 | 5;
    readonly leadSpans?: boolean;
}) {
    const desktop = { 3: "md:grid-cols-3", 4: "md:grid-cols-4", 5: "md:grid-cols-5" }[
        desktopColumns
    ];
    return (
        <ul aria-label={label} className={cn("grid grid-cols-2 border-t border-line", desktop)}>
            {tiles.map((tile, index) => {
                const lead = index === 0;
                const phoneIndex = leadSpans ? index - 1 : index;
                const firstOnPhone = leadSpans ? lead || phoneIndex % 2 === 0 : index % 2 === 0;
                const firstOnDesktop = index % desktopColumns === 0;
                return (
                    <li
                        key={tile.id}
                        className={cn(
                            "flex min-w-0 flex-col gap-2.5 border-b border-line p-4 md:px-5 md:py-[22px]",
                            leadSpans && lead && "col-span-2 md:col-span-1",
                            !firstOnPhone && "shadow-[inset_1px_0_0_var(--line)]",
                            firstOnDesktop
                                ? "md:shadow-none"
                                : "md:shadow-[inset_1px_0_0_var(--line)]",
                        )}
                    >
                        <span
                            className={monoLabelVariants({
                                size: "legend",
                                className: "text-ink-muted",
                            })}
                        >
                            {tile.label}
                        </span>
                        <span
                            className={cn(
                                "font-serif leading-none tracking-[-0.02em] tabular-nums lining-nums",
                                ADMIN_TILE_FIGURE_CLASS,
                            )}
                        >
                            {tile.value}
                        </span>
                        {tile.detail && (
                            <span className="text-meta text-ink-secondary">{tile.detail}</span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

// ─── Figures ────────────────────────────────────────────────────────────────

export type StatFigure = {
    readonly id: string;
    readonly value: string;
    readonly label: string;
    /** A brass ring: worth a second look. */
    readonly flag?: boolean;
    readonly muted?: boolean;
};

/** Large figures over their labels, in a ruled grid inside a panel. */
export function AdminFigureGrid({
    figures,
    columns,
}: {
    readonly figures: readonly StatFigure[];
    readonly columns: Columns;
}) {
    return (
        <dl
            className={cn(
                "grid border-t border-line",
                PHONE_COLUMNS[columns.phone],
                DESKTOP_COLUMNS[columns.desktop],
            )}
        >
            {figures.map((figure, index) => (
                <div
                    key={figure.id}
                    className={cn(
                        "flex min-w-0 flex-col-reverse gap-1.5 border-b border-line-subtle py-4 pr-4",
                        cellEdge(index, columns),
                    )}
                >
                    <dt className="flex items-center gap-2 text-meta text-ink-secondary">
                        {figure.flag && <StatusDot tone="brass" className="size-2" />}
                        {figure.label}
                    </dt>
                    <dd
                        className={cn(
                            "font-serif tabular-nums lining-nums",
                            ADMIN_TILE_FIGURE_CLASS,
                            figure.muted && "text-ink-muted",
                        )}
                    >
                        {figure.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

// ─── Windows ────────────────────────────────────────────────────────────────

export type WindowRow<Key extends string = AdminWindowKey> = {
    readonly id: string;
    readonly label: string;
    readonly windows: Readonly<Record<Key, number>>;
};

export type WindowColumn<Key extends string> = {
    readonly key: Key;
    readonly label: string;
};

/** The hour windows (24 hours, 7 days, 30 days before the read) as table columns. */
export function hourWindowColumns(t: TFunction): readonly WindowColumn<AdminWindowKey>[] {
    return ADMIN_WINDOW_KEYS.map((key) => ({ key, label: t(`adminStatistics.windows.${key}`) }));
}

/**
 * Counts per window, one row per measure: the hour windows (`hourWindowColumns`) or others, such
 * as the UTC days of active users. The columns name the windows each row must count.
 */
export function AdminWindowTable<Key extends string>({
    label,
    firstColumn,
    rows,
    format,
    columns,
}: {
    /** Accessible name of the table. */
    readonly label: string;
    readonly firstColumn: string;
    readonly rows: readonly WindowRow<Key>[];
    readonly format: StatisticsFormat;
    readonly columns: readonly WindowColumn<Key>[];
}) {
    const headClass = cn(
        monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
        "pb-2.5 font-normal",
    );
    return (
        <table aria-label={label} className="w-full border-collapse">
            <thead>
                <tr className="border-b border-line">
                    <th scope="col" className={cn(headClass, "text-left")}>
                        {firstColumn}
                    </th>
                    {columns.map((column) => (
                        <th
                            key={column.key}
                            scope="col"
                            className={cn(headClass, "w-16 text-right md:w-28")}
                        >
                            {column.label}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row.id} className="border-b border-line-subtle">
                        <th scope="row" className="py-3 text-left text-body-sm font-normal">
                            {row.label}
                        </th>
                        {columns.map((column) => (
                            <td
                                key={column.key}
                                className="py-3 text-right font-serif text-object-title tabular-nums lining-nums"
                            >
                                {format.count(row.windows[column.key])}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/** One measure's windows as three figures. */
export function windowFigures(
    windows: AdminWindowCounts,
    format: StatisticsFormat,
    label: (key: keyof AdminWindowCounts) => string,
): StatFigure[] {
    return ADMIN_WINDOW_KEYS.map((key) => ({
        id: key,
        value: format.count(windows[key]),
        label: label(key),
    }));
}

// ─── Share rows ─────────────────────────────────────────────────────────────

export type ShareRow = {
    readonly id: string;
    readonly label: string;
    readonly code?: string;
    readonly value: string;
    readonly percent?: string;
    readonly share: number;
    /** A "Not set" or "None" row, with a brass bar. */
    readonly remainder?: boolean;
};

/** Rows a list shows before "Show all". */
const COLLAPSED_ROWS = 8;

/**
 * Labelled counts with share bars. Long lists show eight rows and "Show all"; remainder rows
 * (not set, none) always stay at the end.
 */
export function AdminShareList({
    label,
    rows,
    remainders = [],
    columns = 1,
    showAllLabel,
}: {
    /** Accessible name of the list. */
    readonly label: string;
    readonly rows: readonly ShareRow[];
    readonly remainders?: readonly ShareRow[];
    readonly columns?: 1 | 2;
    /** "Show all {count} …"; needed when the list can be longer than eight rows. */
    readonly showAllLabel?: (count: number) => string;
}) {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(false);
    const collapsible = Boolean(showAllLabel) && rows.length > COLLAPSED_ROWS;
    const shown = collapsible && !expanded ? rows.slice(0, COLLAPSED_ROWS) : rows;
    return (
        <>
            <ul
                aria-label={label}
                className={cn(
                    "grid grid-cols-1 gap-x-7 border-t border-line",
                    columns === 2 && "md:grid-cols-2",
                )}
            >
                {[...shown, ...remainders].map((row) => (
                    <li
                        key={row.id}
                        className="flex flex-col gap-1.5 border-b border-line-subtle pt-2.5 pb-[9px]"
                    >
                        <AdminShareRowContent
                            label={row.label}
                            code={row.code}
                            value={row.value}
                            percent={row.percent}
                            share={row.share}
                            remainder={row.remainder}
                        />
                    </li>
                ))}
            </ul>
            {collapsible && showAllLabel && (
                <Button
                    aria-expanded={expanded}
                    onClick={() => setExpanded((value) => !value)}
                    variant="secondary"
                    size="sm"
                    className="self-start"
                >
                    <span className="text-box-cap">
                        {expanded ? t("adminStatistics.showFewer") : showAllLabel(rows.length)}
                    </span>
                    <ChevronDown
                        aria-hidden="true"
                        className={cn("size-[13px]", expanded && "rotate-180")}
                        strokeWidth={1.9}
                    />
                </Button>
            )}
        </>
    );
}

// ─── Facts and stacked rows ─────────────────────────────────────────────────

export type StatFact = {
    readonly id: string;
    readonly label: string;
    readonly value: string;
    readonly mark?: StatusTone;
    /** A count, set in the serif figures; anything else (a status, a time) in the body face. */
    readonly figure?: boolean;
};

/** Labelled values, one ruled row each. */
export function AdminFactList({ facts }: { readonly facts: readonly StatFact[] }) {
    return (
        <dl className="border-t border-line">
            {facts.map((fact) => (
                <div
                    key={fact.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5 border-b border-line-subtle pt-3 pb-[11px]"
                >
                    <dt className="text-body-sm text-ink-secondary">{fact.label}</dt>
                    <dd
                        className={cn(
                            "inline-flex items-center gap-2",
                            fact.figure
                                ? "font-serif text-object-title tabular-nums lining-nums"
                                : "text-body-sm",
                        )}
                    >
                        {fact.mark && <StatusDot tone={fact.mark} />}
                        {fact.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export type StackPart = {
    readonly id: string;
    readonly label: string;
    readonly tone: SplitSegment["tone"];
};

export type StackRow = {
    readonly id: string;
    readonly label: string;
    /** One value per part, in the parts' order. */
    readonly values: readonly number[];
};

/** Rows that each split into the same parts: a key, then a summary line and a bar per row. */
export function AdminStackRows({
    label,
    parts,
    rows,
    format,
}: {
    /** Accessible name of the list. */
    readonly label: string;
    readonly parts: readonly StackPart[];
    readonly rows: readonly StackRow[];
    readonly format: StatisticsFormat;
}) {
    return (
        <>
            <p
                aria-hidden="true"
                className={cn(
                    monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
                    "flex flex-wrap items-center gap-3.5",
                )}
            >
                {parts.map((part) => (
                    <span key={part.id} className="inline-flex items-center gap-1.5">
                        <span
                            className={cn(
                                "inline-block size-[9px] rounded-pill",
                                SEGMENT_CLASS[part.tone],
                            )}
                        />
                        {part.label}
                    </span>
                ))}
            </p>
            <ul aria-label={label} className="border-t border-line">
                {rows.map((row) => {
                    const total = row.values.reduce((sum, value) => sum + value, 0);
                    const share = (value: number) => (total > 0 ? value / total : 0);
                    return (
                        <li
                            key={row.id}
                            className="flex flex-col gap-2 border-b border-line-subtle pt-3 pb-[11px]"
                        >
                            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                <span className="text-body-sm">{row.label}</span>
                                <span className="font-mono text-meta text-ink-secondary tabular-nums">
                                    {[
                                        ...parts.map(
                                            (part, index) =>
                                                `${part.label} ${format.percent(share(row.values[index] ?? 0))}`,
                                        ),
                                        format.count(total),
                                    ].join(" · ")}
                                </span>
                            </span>
                            <span
                                aria-hidden="true"
                                className="flex h-2 gap-0.5 overflow-hidden rounded-pill bg-surface-sunken"
                            >
                                {parts.map((part, index) => (
                                    <span
                                        key={part.id}
                                        className={cn("h-full", SEGMENT_CLASS[part.tone])}
                                        style={{
                                            width: `${(share(row.values[index] ?? 0) * 100).toFixed(2)}%`,
                                        }}
                                    />
                                ))}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}

// ─── Callouts ───────────────────────────────────────────────────────────────

/** A sunken line on a finding inside a panel; a brass ring when it needs a second look. */
export function AdminStatCallout({
    attention,
    children,
    note,
}: {
    readonly attention: boolean;
    readonly children: ReactNode;
    readonly note?: string;
}) {
    return (
        <div className="flex items-start gap-3 rounded-md bg-surface-sunken px-4 py-3.5">
            <StatusDot tone={attention ? "brass" : "hollow"} className="mt-1.5" />
            <span className="flex flex-col gap-1">
                <span className="text-body-sm">{children}</span>
                {note && <span className="text-meta text-ink-muted">{note}</span>}
            </span>
        </div>
    );
}

// ─── Calculated blocks ──────────────────────────────────────────────────────

/**
 * A block from a stored calculation: its time and age as the tag, the "older than expected" line,
 * and, until the first calculation exists, the dashed "Not calculated yet" notice instead.
 */
export function AdminCalculatedBlock({
    id,
    title,
    asOf,
    language,
    lead,
    children,
}: {
    readonly id: string;
    readonly title: string;
    readonly asOf?: Date;
    readonly language: string;
    readonly lead?: string;
    /** Absent while there is no calculation to show. */
    readonly children?: ReactNode;
}) {
    const { t } = useTranslation();
    if (!asOf) {
        return (
            <AdminStatisticsBlock id={id} title={title}>
                <AdminStatisticsNotice tone="dashed" title={t("adminStatistics.notCalculated")}>
                    {t("adminStatistics.notCalculatedNote")}
                </AdminStatisticsNotice>
            </AdminStatisticsBlock>
        );
    }
    return (
        <CalculatedContent id={id} title={title} asOf={asOf} language={language} lead={lead}>
            {children}
        </CalculatedContent>
    );
}

function CalculatedContent({
    id,
    title,
    asOf,
    language,
    lead,
    children,
}: {
    readonly id: string;
    readonly title: string;
    readonly asOf: Date;
    readonly language: string;
    readonly lead?: string;
    readonly children: ReactNode;
}) {
    const { t } = useTranslation();
    const age = useCalculationAge(asOf, language);
    const when = age.relative ? `${age.absolute} · ${age.relative}` : age.absolute;
    return (
        <AdminStatisticsBlock
            id={id}
            title={title}
            tags={
                <AdminStatisticsTag
                    tone={age.stale ? "stale" : "calculated"}
                    title={t("adminStatistics.calculatedHint")}
                >
                    {t("adminStatistics.calculated", { time: when })}
                </AdminStatisticsTag>
            }
        >
            {lead && <p className="-mt-1 text-meta text-ink-secondary">{lead}</p>}
            {age.stale && (
                <output className="flex items-center gap-2.5 rounded-md bg-surface-sunken px-4 py-3 text-body-sm">
                    <StatusDot tone="brass" />
                    {t("adminStatistics.stale")}
                </output>
            )}
            {children}
        </AdminStatisticsBlock>
    );
}

// ─── Shared pieces ──────────────────────────────────────────────────────────

/** `<strong>` for the figure in a `Trans` line. */
export const STRONG_FIGURE = { strong: <strong className="font-semibold tabular-nums" /> };

/** Column labels of a count distribution: mean, median, P90, max. */
export function distributionColumns(t: TFunction): string[] {
    return (["mean", "median", "p90", "max"] as const).map((key) =>
        t(`adminStatistics.columns.${key}`),
    );
}

/** A count distribution as a table row, with its median–P90 glyph. */
export function distributionRow(
    id: string,
    label: string,
    unit: string,
    distribution: AdminCountDistribution,
    format: StatisticsFormat,
): DistributionRow {
    return {
        id,
        label,
        unit,
        cells: [
            format.decimal(distribution.mean),
            format.decimal(distribution.median),
            format.decimal(distribution.p90),
            format.count(distribution.max),
        ],
        glyph: { mean: distribution.mean, median: distribution.median, p90: distribution.p90 },
    };
}

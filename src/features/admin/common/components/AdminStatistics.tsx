import { Clock } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ADMIN_STATISTICS_SCOPES,
    type AdminStatisticsScope,
} from "@/data/internal/admin/AdminStatistics.ts";
import { AdminSelect } from "@/features/admin/common/components/AdminDirectory.tsx";
import { AdminStatePanel } from "@/features/admin/common/components/AdminStatePanel.tsx";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import {
    ADMIN_PAGE_SECTION_TITLE_CLASS,
    ADMIN_PANEL_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import type { AdminStatisticsRequestError } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

/**
 * Building blocks of the section statistics views (boards "Admin · Listing sources — statistics",
 * "Admin · Product listings — statistics" and "Admin · Statistics — states").
 */

/** A stored calculation older than twice its six-hour refresh interval is flagged. */
export const STALE_CALCULATION_MS = 12 * 60 * 60 * 1000;

export type StatisticsFormat = {
    /** Whole counts, grouped by locale. */
    readonly count: (value: number) => string;
    /** Means and percentiles: at most one decimal. */
    readonly decimal: (value: number) => string;
    /** A share from 0 to 1 as a percentage with one decimal. */
    readonly percent: (value: number) => string;
};

export function useStatisticsFormat(language: string): StatisticsFormat {
    return useMemo(() => {
        const whole = new Intl.NumberFormat(language);
        const decimal = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
        const percent = new Intl.NumberFormat(language, {
            style: "percent",
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        });
        return {
            count: (value) => whole.format(value),
            decimal: (value) => decimal.format(value),
            percent: (value) => percent.format(value),
        };
    }, [language]);
}

/** A share of a whole for a bar width, 0 when the whole is empty. */
export function shareOf(value: number, whole: number): number {
    return whole > 0 ? Math.min(value / whole, 1) : 0;
}

// ─── Headings and tags ──────────────────────────────────────────────────────

/** A block of a statistics view: serif heading, its provenance tags, then the panels. */
export function AdminStatisticsBlock({
    id,
    title,
    tags,
    children,
}: {
    readonly id: string;
    readonly title: string;
    readonly tags?: ReactNode;
    readonly children: ReactNode;
}) {
    const titleId = `admin-statistics-${id}-title`;
    return (
        <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id={titleId} className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                    {title}
                </h2>
                {tags && <p className="flex flex-wrap gap-2">{tags}</p>}
            </div>
            {children}
        </section>
    );
}

type TagTone = "live" | "calculated" | "stale" | "exact" | "sample";

const TAG_FRAME: Record<TagTone, string> = {
    live: "bg-surface-sunken",
    calculated: "shadow-[inset_0_0_0_1px_var(--line-strong)]",
    stale: "shadow-[inset_0_0_0_1.5px_var(--brass)]",
    exact: "shadow-[inset_0_0_0_1px_var(--line-strong)]",
    sample: "shadow-[inset_0_0_0_1.5px_var(--brass)]",
};

/**
 * Says where a figure comes from: live (read on every visit), a stored calculation and when it
 * was taken, or how listing content was measured. Brass rings mark what needs a second look.
 */
export function AdminStatisticsTag({
    tone,
    title,
    children,
}: {
    readonly tone: TagTone;
    /** Tooltip with the longer explanation. */
    readonly title?: string;
    readonly children: ReactNode;
}) {
    let mark: ReactNode;
    if (tone === "calculated" || tone === "stale") {
        mark = (
            <Clock
                aria-hidden="true"
                className={cn(
                    "size-3 shrink-0",
                    tone === "stale" ? "text-brass-ink" : "text-ink-muted",
                )}
                strokeWidth={2}
            />
        );
    } else if (tone === "sample") {
        mark = <StatusDot tone="brass" className="size-[7px]" />;
    } else {
        mark = <StatusDot tone="ink" className="size-[7px]" />;
    }
    return (
        <span
            title={title}
            className={cn(
                "inline-flex min-h-[26px] items-center gap-2 rounded-pill px-2.5 py-1 font-mono text-legend text-ink-secondary uppercase",
                TAG_FRAME[tone],
            )}
        >
            {mark}
            {children}
            {/* The tooltip never reaches keyboard, touch or screen-reader users; say it here too. */}
            {title && <span className="sr-only">{` (${title})`}</span>}
        </span>
    );
}

/** The live tag shared by every live block. */
export function AdminLiveTag() {
    const { t } = useTranslation();
    return (
        <AdminStatisticsTag tone="live" title={t("adminStatistics.liveHint")}>
            {t("adminStatistics.live")}
        </AdminStatisticsTag>
    );
}

/**
 * When a stored calculation was taken. The date is absolute; the relative age and the stale
 * check need the clock, so they are added after mount and refreshed every minute.
 */
export function useCalculationAge(asOf: Date, language: string) {
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => {
        setNow(Date.now());
        const timer = window.setInterval(() => setNow(Date.now()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    const absolute = useMemo(
        () =>
            new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(
                asOf,
            ),
        [asOf, language],
    );
    if (now === null) return { absolute, relative: undefined, stale: false };
    const elapsed = Math.max(0, now - asOf.getTime());
    return {
        absolute,
        relative: formatAge(elapsed, language),
        stale: elapsed > STALE_CALCULATION_MS,
    };
}

function formatAge(elapsedMs: number, language: string): string {
    const format = new Intl.RelativeTimeFormat(language, { numeric: "always", style: "short" });
    const minutes = Math.floor(elapsedMs / 60_000);
    if (minutes < 60) return format.format(-minutes, "minute");
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return format.format(-hours, "hour");
    return format.format(-Math.floor(hours / 24), "day");
}

// ─── Source type switch ─────────────────────────────────────────────────────

/**
 * Chooses the group a block shows: all sources or one type. Toggle pills from 768px, the styled
 * select below. Changes the figures in place; no navigation.
 */
export function AdminScopeSwitch({
    value,
    onChange,
    counts,
    format,
}: {
    readonly value: AdminStatisticsScope;
    readonly onChange: (scope: AdminStatisticsScope) => void;
    /** Sources per scope, shown beside each label when given. */
    readonly counts?: Readonly<Record<AdminStatisticsScope, number>>;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const selectId = useId();
    const label = t("adminStatistics.sourceType");
    const optionLabel = (scope: AdminStatisticsScope) =>
        counts
            ? t("adminStatistics.scopeWithCount", {
                  scope: t(`adminStatistics.scopes.${scope}`),
                  count: format.count(counts[scope]),
              })
            : t(`adminStatistics.scopes.${scope}`);
    return (
        <>
            <fieldset className="m-0 hidden min-w-0 flex-wrap gap-1.5 border-0 p-0 md:flex">
                <legend className="sr-only">{label}</legend>
                {ADMIN_STATISTICS_SCOPES.map((scope) => {
                    const pressed = scope === value;
                    return (
                        <button
                            key={scope}
                            type="button"
                            aria-pressed={pressed}
                            onClick={() => onChange(scope)}
                            className={cn(
                                "inline-flex h-9 cursor-pointer items-center gap-2 rounded-pill px-3.5 text-meta",
                                pressed
                                    ? "bg-ink font-medium text-surface"
                                    : "text-ink-secondary shadow-[inset_0_0_0_1px_var(--line-strong)] hover:text-ink",
                                "focus-ring",
                            )}
                        >
                            <span className="text-box-cap">
                                {t(`adminStatistics.scopes.${scope}`)}
                            </span>
                            {counts && (
                                <span
                                    className={cn(
                                        "font-mono text-[10px] tracking-[0.06em] tabular-nums",
                                        pressed ? "text-surface" : "text-ink-muted",
                                    )}
                                >
                                    {format.count(counts[scope])}
                                </span>
                            )}
                        </button>
                    );
                })}
            </fieldset>
            <div className="flex flex-col gap-2 md:hidden">
                <label
                    htmlFor={selectId}
                    className={monoLabelVariants({ size: "legend", className: "text-ink-muted" })}
                >
                    {label}
                </label>
                <AdminSelect
                    id={selectId}
                    value={value}
                    onChange={(next) => onChange(next as AdminStatisticsScope)}
                    options={ADMIN_STATISTICS_SCOPES.map((scope) => ({
                        value: scope,
                        label: optionLabel(scope),
                    }))}
                    raised
                />
            </div>
        </>
    );
}

// ─── Panels and rows ────────────────────────────────────────────────────────

export function AdminStatPanel({
    id,
    title,
    meta,
    note,
    children,
    className,
}: {
    readonly id: string;
    readonly title: string;
    /** Mono label on the right of the title (a population or a window). */
    readonly meta?: string;
    readonly note?: ReactNode;
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const titleId = `admin-statistics-${id}-panel`;
    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                ADMIN_PANEL_CLASS,
                "flex min-w-0 flex-col gap-4 px-5 py-[22px] md:p-7",
                className,
            )}
        >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 id={titleId} className="font-serif text-[22px] leading-[1.2] font-normal">
                    {title}
                </h3>
                {meta && (
                    <span
                        className={monoLabelVariants({
                            size: "legend",
                            className: "text-ink-muted",
                        })}
                    >
                        {meta}
                    </span>
                )}
            </div>
            {children}
            {note && <p className="text-xs leading-normal text-ink-muted">{note}</p>}
        </section>
    );
}

/** A label, its figure and a hairline share bar; `remainder` marks a "Without …" row in brass. */
export function AdminShareRowContent({
    label,
    code,
    mono = false,
    value,
    percent,
    share,
    remainder = false,
    trailing,
}: {
    readonly label: string;
    /** A mono code after the label (a country code). */
    readonly code?: string;
    /** Show the label itself in mono (platform technology codes). */
    readonly mono?: boolean;
    readonly value: string;
    /** The row's share as text, shown in mono before the value. */
    readonly percent?: string;
    readonly share: number;
    readonly remainder?: boolean;
    readonly trailing?: ReactNode;
}) {
    return (
        <>
            <span className="flex items-baseline justify-between gap-3">
                <span className="inline-flex min-w-0 items-baseline gap-2 text-sm">
                    <span
                        className={cn(
                            "min-w-0 break-words",
                            mono && "font-mono text-xs tracking-[0.06em]",
                        )}
                    >
                        {label}
                    </span>
                    {code && (
                        <span className="font-mono text-[10px] tracking-[0.1em] text-ink-muted">
                            {code}
                        </span>
                    )}
                </span>
                <span className="inline-flex shrink-0 items-baseline gap-2">
                    {percent && (
                        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {percent}
                        </span>
                    )}
                    <span className="font-serif text-lg tabular-nums lining-nums">{value}</span>
                    {trailing}
                </span>
            </span>
            <span
                aria-hidden="true"
                className="h-[3px] overflow-hidden rounded-pill bg-surface-sunken"
            >
                <span
                    className={cn("block h-full", remainder ? "bg-brass" : "bg-ink")}
                    style={{ width: `${(share * 100).toFixed(1)}%` }}
                />
            </span>
        </>
    );
}

export type SplitSegment = {
    readonly id: string;
    readonly label: string;
    readonly value: string;
    /** The segment's share as text, shown in mono before the value. */
    readonly percent?: string;
    readonly share: number;
    readonly tone:
        | "ink"
        | "muted"
        | "brassFill"
        | "brass"
        | "hollow"
        | "line"
        | "oxblood"
        | "dashed";
};

export const SEGMENT_CLASS: Record<SplitSegment["tone"], string> = {
    ink: "bg-ink",
    muted: "bg-ink-muted",
    brassFill: "bg-brass",
    brass: "shadow-[inset_0_0_0_1.5px_var(--brass)]",
    hollow: "shadow-[inset_0_0_0_1.5px_var(--ink-muted)]",
    line: "shadow-[inset_0_0_0_1.5px_var(--line-strong)]",
    oxblood: "bg-oxblood",
    dashed: "border-[1.5px] border-dashed border-ink-muted",
};

/** A bar split into parts that add up to a whole, with a ruled legend of the parts. */
export function AdminSplitBar({ segments }: { readonly segments: readonly SplitSegment[] }) {
    return (
        <>
            <span
                aria-hidden="true"
                className="flex h-2.5 gap-0.5 overflow-hidden rounded-pill bg-surface-sunken"
            >
                {segments.map((segment) => (
                    <span
                        key={segment.id}
                        className={cn("h-full", SEGMENT_CLASS[segment.tone])}
                        style={{ width: `${(segment.share * 100).toFixed(2)}%` }}
                    />
                ))}
            </span>
            <dl className="border-t border-line">
                {segments.map((segment) => (
                    <div
                        key={segment.id}
                        className="flex items-baseline justify-between gap-3 border-b border-line-subtle pt-2.5 pb-[9px]"
                    >
                        <dt className="inline-flex items-center gap-2 text-sm">
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "inline-block size-[9px] shrink-0 rounded-pill",
                                    SEGMENT_CLASS[segment.tone],
                                )}
                            />
                            {segment.label}
                        </dt>
                        <dd className="inline-flex items-baseline gap-2.5">
                            {segment.percent && (
                                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                                    {segment.percent}
                                </span>
                            )}
                            <span className="font-serif text-lg tabular-nums lining-nums">
                                {segment.value}
                            </span>
                        </dd>
                    </div>
                ))}
            </dl>
        </>
    );
}

// ─── Distribution table ─────────────────────────────────────────────────────

export type DistributionGlyph = {
    /** Without it (counts per user or per search), the span runs from the median to P90. */
    readonly p10?: number;
    readonly median: number;
    readonly p90: number;
    readonly mean: number;
};

export type DistributionRow = {
    readonly id: string;
    readonly label: string;
    readonly unit?: string;
    /** A part of the row above it, indented and in secondary ink. */
    readonly sub?: boolean;
    readonly cells: readonly string[];
    readonly glyph?: DistributionGlyph;
};

/** Where a value sits on a row's own scale (P90 plus some headroom). */
function glyphStyle(glyph: DistributionGlyph) {
    const scale = glyph.p90 * 1.15 || 1;
    const at = (value: number) => `${Math.min((value / scale) * 100, 100).toFixed(1)}%`;
    return {
        spread: {
            left: at(glyph.p10 ?? glyph.median),
            width: at(glyph.p90 - (glyph.p10 ?? glyph.median)),
        },
        median: { left: at(glyph.median) },
        mean: { left: at(glyph.mean) },
    };
}

function Glyph({ glyph }: { readonly glyph: DistributionGlyph }) {
    const style = glyphStyle(glyph);
    return (
        <span aria-hidden="true" className="relative block h-3.5">
            <span className="absolute inset-x-0 top-1.5 h-0.5 bg-surface-sunken" />
            <span
                className="absolute top-1 h-1.5 rounded-pill bg-line-strong"
                style={style.spread}
            />
            <span className="absolute top-px h-3 w-0.5 bg-ink" style={style.median} />
            <span
                className="absolute top-[3px] -ml-1 size-2 rounded-pill bg-oxblood"
                style={style.mean}
            />
        </span>
    );
}

/** The glyph's key: P10–P90 (or median–P90) span, median tick, mean dot. */
export function AdminDistributionLegend({
    spread = "p10",
}: {
    readonly spread?: "p10" | "median";
} = {}) {
    const { t } = useTranslation();
    return (
        <span
            aria-hidden="true"
            className={cn(
                monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
                "inline-flex flex-wrap items-center gap-3.5",
            )}
        >
            <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-[18px] rounded-pill bg-line-strong" />
                {spread === "p10"
                    ? t("adminStatistics.legend.spread")
                    : t("adminStatistics.legend.upperSpread")}
            </span>
            <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-0.5 bg-ink" />
                {t("adminStatistics.legend.median")}
            </span>
            <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-pill bg-oxblood" />
                {t("adminStatistics.legend.mean")}
            </span>
        </span>
    );
}

/**
 * Figures per row with row and column headers from 768px; below, each row lists its figures
 * under their own labels. Bars and glyphs are decoration: the figures carry the meaning.
 */
export function AdminDistributionTable({
    label,
    firstColumn,
    columns,
    rows,
    compact = false,
}: {
    /** Accessible name of the table. */
    readonly label: string;
    /** Heading of the row labels; the compact form has no table and needs none. */
    readonly firstColumn?: string;
    readonly columns: readonly string[];
    readonly rows: readonly DistributionRow[];
    /** Always the stacked rows, for a half-width panel. */
    readonly compact?: boolean;
}) {
    const hasGlyph = rows.some((row) => row.glyph);
    const headClass = cn(
        monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
        "pb-2.5 font-normal",
    );
    return (
        <>
            {!compact && (
                <div className="hidden md:block">
                    <table aria-label={label} className="w-full border-collapse">
                        <thead>
                            <tr className="border-b border-line">
                                <th scope="col" className={cn(headClass, "text-left")}>
                                    {firstColumn}
                                </th>
                                {hasGlyph && <td className="w-[220px] pb-2.5" aria-hidden="true" />}
                                {columns.map((column) => (
                                    <th
                                        key={column}
                                        scope="col"
                                        className={cn(headClass, "w-24 text-right lg:w-28")}
                                    >
                                        {column}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.id} className="border-b border-line-subtle">
                                    <th
                                        scope="row"
                                        className={cn(
                                            "py-3 text-left text-sm font-normal",
                                            row.sub ? "pl-5 text-ink-secondary" : "text-ink",
                                        )}
                                    >
                                        <span className="flex flex-col gap-0.5">
                                            {row.label}
                                            {row.unit && (
                                                <span className="text-xs text-ink-muted">
                                                    {row.unit}
                                                </span>
                                            )}
                                        </span>
                                    </th>
                                    {hasGlyph && (
                                        // Decoration only, like its header cell: the figures carry the meaning.
                                        <td aria-hidden="true" className="py-3 pr-6">
                                            {row.glyph && <Glyph glyph={row.glyph} />}
                                        </td>
                                    )}
                                    {row.cells.map((cell, index) => (
                                        <td
                                            key={columns[index]}
                                            className="py-3 text-right font-serif text-lg tabular-nums lining-nums"
                                        >
                                            {cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <ul aria-label={label} className={cn("border-t border-line", !compact && "md:hidden")}>
                {rows.map((row) => (
                    <li
                        key={row.id}
                        className={cn(
                            "flex flex-col gap-2.5 border-b border-line-subtle py-3",
                            row.sub && "pl-5",
                        )}
                    >
                        <span className="flex items-baseline justify-between gap-2">
                            <span
                                className={cn(
                                    "text-sm",
                                    row.sub ? "text-ink-secondary" : "text-ink",
                                )}
                            >
                                {row.label}
                            </span>
                            {row.unit && <span className="text-xs text-ink-muted">{row.unit}</span>}
                        </span>
                        {row.glyph && <Glyph glyph={row.glyph} />}
                        <dl className="grid grid-cols-4 gap-2">
                            {row.cells.map((cell, index) => (
                                <div key={columns[index]} className="flex flex-col-reverse gap-0.5">
                                    <dt className="font-mono text-legend text-ink-muted uppercase">
                                        {columns[index]}
                                    </dt>
                                    <dd className="font-serif text-base tabular-nums lining-nums">
                                        {cell}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </li>
                ))}
            </ul>
        </>
    );
}

// ─── States ─────────────────────────────────────────────────────────────────

/** A one-line state in place of a block's panels (not calculated yet, a type without data). */
export function AdminStatisticsNotice({
    tone,
    title,
    children,
}: {
    readonly tone: "dashed" | "hollow";
    readonly title: string;
    readonly children: ReactNode;
}) {
    return (
        <output className={cn(ADMIN_PANEL_CLASS, "flex items-start gap-4 px-5 py-[22px] md:p-7")}>
            <StatusDot tone={tone} className="mt-1.5 size-3" />
            <span className="flex flex-col gap-1.5">
                <span className="font-serif text-[22px] leading-[1.2]">{title}</span>
                <span className="text-sm leading-normal text-ink-secondary">{children}</span>
            </span>
        </output>
    );
}

/** A refresh failed while earlier figures are still shown. */
export function AdminStatisticsOutOfDate() {
    const { t } = useTranslation();
    return (
        <p
            role="alert"
            className="mb-8 flex gap-2.5 rounded-md px-3.5 py-3 text-sm leading-normal shadow-[inset_0_0_0_1.5px_var(--brass)]"
        >
            <StatusDot tone="brass" className="mt-1.5" />
            {t("adminStatistics.errors.outOfDate")}
        </p>
    );
}

/**
 * What a statistics view shows for its query: the figures (with an out-of-date line when a
 * refresh failed), the error when nothing can be shown or access is gone, else the skeleton.
 */
export function statisticsQueryState<Data>(query: {
    readonly data?: Data;
    readonly error: Error | null;
}): { readonly data?: Data; readonly error?: Error; readonly outOfDate: boolean } {
    const forbidden = Boolean(query.error && "forbidden" in query.error && query.error.forbidden);
    if (query.data !== undefined && !forbidden) {
        return { data: query.data, outOfDate: Boolean(query.error) };
    }
    return { error: query.error ?? undefined, outOfDate: false };
}

/** A statistics request failed: its message, and Try again unless access is gone. */
export function AdminStatisticsError({
    error,
    onRetry,
}: {
    readonly error: AdminStatisticsRequestError | Error;
    readonly onRetry: () => void;
}) {
    const { t } = useTranslation();
    const forbidden = "forbidden" in error && error.forbidden;
    return (
        <AdminStatePanel tone="error" title={error.message}>
            {!forbidden && (
                <button
                    type="button"
                    onClick={onRetry}
                    className={buttonVariants({ variant: "secondary" })}
                >
                    {t("adminCommon.retry")}
                </button>
            )}
        </AdminStatePanel>
    );
}

import { CalendarDays, LoaderCircle, Table2 } from "lucide-react";
import {
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    useId,
    useMemo,
    useState,
} from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
    type AdminHistory,
    type AdminHistoryDay,
    dayAfter,
    dayStart,
} from "@/data/internal/admin/AdminHistory.ts";
import type { AdminMatchingRunStatus } from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import {
    AdminStatisticsNotice,
    AdminStatisticsTag,
    type StatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import {
    ADMIN_HISTORY_GROUPS,
    ADMIN_HISTORY_RANGES,
    type AdminHistoryGroup,
    type AdminHistoryKind,
    type AdminHistoryPeriod,
    type AdminHistoryPoint,
    type AdminHistoryRange,
    adminHistoryPeriods,
    adminHistoryPoint,
    effectiveAdminHistoryGroup,
    isAdminHistoryDayLate,
    isAdminHistoryGroupAvailable,
} from "@/features/admin/common/lib/adminHistory.ts";
import {
    ADMIN_PAGE_SECTION_TITLE_CLASS,
    ADMIN_PANEL_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import { Button } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { cn } from "@/lib/utils.ts";

/**
 * The History block of a section's Statistics view (boards "Admin · Statistics — History block"
 * and "Admin · History & trends — states"): figure tiles that pick the chart's figure, one chart
 * with a readout, a table view, the figure's parts as rows and, for saved searches, the matching
 * run of each day. A day missing from the history is a gap, never zero.
 */

// ─── Figure definitions ─────────────────────────────────────────────────────

export type AdminHistoryPart<Figures> = {
    readonly id: string;
    readonly label: string;
    /** Defaults to the figure's kind. */
    readonly kind?: AdminHistoryKind;
    readonly value: (day: Figures) => number | undefined;
};

export type AdminHistoryFigure<Figures> = {
    readonly id: string;
    /** The tile's mono label. */
    readonly label: string;
    /** The chart's heading. */
    readonly title: string;
    readonly kind: AdminHistoryKind;
    readonly value: (day: Figures) => number | undefined;
    /** Rows under the chart: parts of the figure (with their share) or related figures. */
    readonly parts?: {
        readonly label: string;
        /** The parts add up to the figure, so each shows its share. */
        readonly ofTotal: boolean;
        readonly items: readonly AdminHistoryPart<Figures>[];
    };
    /** A tag beside the chart's meta line (estimated, sampled), from the recorded days. */
    readonly tag?: (days: readonly AdminHistoryDay<Figures>[]) => ReactNode;
    readonly note?: string;
    /** A strip of each day's matching run under the chart. */
    readonly runStatus?: (day: Figures) => AdminMatchingRunStatus | undefined;
    /** The tile's figure and line instead of the kind's default. */
    readonly summary?: (days: readonly AdminHistoryDay<Figures>[]) => {
        readonly value: string;
        readonly detail: string;
    };
    /** A note on a day in the table (how it was measured). */
    readonly dayNote?: (day: Figures) => string | undefined;
};

// ─── Formatting ─────────────────────────────────────────────────────────────

type HistoryFormat = {
    readonly value: (kind: AdminHistoryKind, value: number | undefined) => string;
    readonly axis: (kind: AdminHistoryKind, value: number, step: number) => string;
    readonly day: (day: string) => string;
    readonly dayLong: (day: string) => string;
    readonly month: (day: string) => string;
    readonly monthShort: (day: string) => string;
    readonly recordedAt: (asOf: Date) => string;
};

function useHistoryFormat(language: string, format: StatisticsFormat): HistoryFormat {
    return useMemo(() => {
        // Every date is a UTC calendar day from the API, so it is formatted in UTC.
        const utc = (options: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(language, { timeZone: "UTC", ...options });
        const day = utc({ day: "numeric", month: "short" });
        const dayLong = utc({ weekday: "short", day: "numeric", month: "short" });
        const month = utc({ month: "long", year: "numeric" });
        const monthShort = utc({ month: "short" });
        const recordedAt = utc({
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        });
        const compact = new Intl.NumberFormat(language, {
            notation: "compact",
            maximumFractionDigits: 1,
        });
        const at = (value: string) => new Date(dayStart(value));
        return {
            value: (kind, value) => {
                if (value === undefined) return "—";
                if (kind === "share") return format.percent(value);
                if (kind === "daily") return format.decimal(value);
                return format.count(value);
            },
            axis: (kind, value, step) => {
                if (kind === "share") {
                    return new Intl.NumberFormat(language, {
                        style: "percent",
                        maximumFractionDigits: step < 0.01 ? 1 : 0,
                    }).format(value);
                }
                return Math.abs(value) >= 10_000 ? compact.format(value) : format.count(value);
            },
            day: (value) => day.format(at(value)),
            dayLong: (value) => dayLong.format(at(value)),
            month: (value) => month.format(at(value)),
            monthShort: (value) => monthShort.format(at(value)),
            recordedAt: (asOf) => `${recordedAt.format(asOf)} UTC`,
        };
    }, [language, format]);
}

function periodLabel(
    period: AdminHistoryPeriod<unknown>,
    group: AdminHistoryGroup,
    f: HistoryFormat,
    t: TFunction,
): string {
    let label: string;
    if (group === "day") label = f.dayLong(period.start);
    else if (group === "week") label = `${f.day(period.start)} – ${f.day(period.end)}`;
    else label = f.month(period.start);
    return period.toDate ? t("adminStatistics.history.toDate", { period: label }) : label;
}

function axisLabel(
    period: AdminHistoryPeriod<unknown>,
    group: AdminHistoryGroup,
    f: HistoryFormat,
) {
    return group === "month" ? f.monthShort(period.start) : f.day(period.start);
}

// ─── Scale ──────────────────────────────────────────────────────────────────

type Scale = { readonly min: number; readonly max: number; readonly step: number };

/** Round ticks around the values; bars always start at zero. */
export function historyScale(values: readonly number[], fromZero: boolean): Scale {
    let low = values.length ? Math.min(...values) : 0;
    let high = values.length ? Math.max(...values) : 1;
    if (fromZero) low = Math.min(0, low);
    if (high === low) high = low + (high > 0 && high <= 1 && !fromZero ? 0.01 : 1);
    const rough = (high - low) / 3;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step =
        [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((value) => value >= rough) ??
        magnitude * 10;
    const min = fromZero ? 0 : Math.floor(low / step) * step;
    const max = Math.max(min + step, Math.ceil(high / step) * step);
    return { min, max, step };
}

function isBars(kind: AdminHistoryKind): boolean {
    return kind === "flow" || kind === "daily";
}

/** A sparkline: bars for flows and per-day counts, a line with gaps for levels. */
export function AdminSparkline({
    kind,
    values,
    height = 32,
    className,
}: {
    readonly kind: AdminHistoryKind;
    readonly values: readonly (number | undefined)[];
    readonly height?: number;
    readonly className?: string;
}) {
    const known = values.filter((value): value is number => value !== undefined);
    const bars = isBars(kind);
    let path = "";
    if (known.length) {
        let low = bars ? 0 : Math.min(...known);
        let high = Math.max(...known);
        if (high === low) high = low + 1;
        const pad = bars ? 0 : (high - low) * 0.12;
        low -= pad;
        high += pad;
        const y = (value: number) => height - 1 - ((value - low) / (high - low)) * (height - 4);
        const x = (index: number) => ((index + 0.5) / values.length) * 100;
        let drawing = false;
        values.forEach((value, index) => {
            if (value === undefined) {
                drawing = false;
                return;
            }
            if (bars) {
                path += `M${x(index).toFixed(2)} ${height - 1}V${Math.min(height - 2, y(value)).toFixed(2)}`;
                return;
            }
            path += `${drawing ? "L" : "M"}${x(index).toFixed(2)} ${y(value).toFixed(2)}`;
            // A lone day between gaps still shows as a dot.
            if (!drawing && values[index + 1] === undefined) path += "h0.01";
            drawing = true;
        });
    }
    return (
        <svg
            aria-hidden="true"
            viewBox={`0 0 100 ${height}`}
            preserveAspectRatio="none"
            className={cn("block w-full overflow-visible", className)}
            style={{ height }}
        >
            <path
                d={`M0 ${height - 0.5}H100`}
                stroke="var(--line)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
            />
            {path && (
                <path
                    d={path}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={bars && values.length <= 40 ? 2 : 1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                />
            )}
        </svg>
    );
}

// ─── Controls ───────────────────────────────────────────────────────────────

function Segmented<Value extends string | number>({
    label,
    options,
    value,
    onChange,
}: {
    readonly label: string;
    readonly options: readonly {
        readonly value: Value;
        readonly label: string;
        readonly unavailable?: string;
    }[];
    readonly value: Value;
    readonly onChange: (value: Value) => void;
}) {
    return (
        <fieldset
            aria-label={label}
            className="flex w-full min-w-0 gap-[3px] rounded-pill bg-surface-sunken p-[3px] md:w-auto"
        >
            {options.map((option) => {
                const pressed = option.value === value;
                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={pressed}
                        // Stays focusable, so its title can say why it does not apply.
                        aria-disabled={option.unavailable ? true : undefined}
                        title={option.unavailable}
                        onClick={() => {
                            if (!option.unavailable && !pressed) onChange(option.value);
                        }}
                        className={cn(
                            "min-h-11 flex-1 rounded-pill px-3.5 text-meta whitespace-nowrap md:min-h-[34px] md:flex-none md:pointer-coarse:min-h-11",
                            pressed
                                ? "bg-surface-raised font-medium text-ink shadow-ring forced-colors:outline-2 forced-colors:-outline-offset-2"
                                : "text-ink-secondary",
                            option.unavailable
                                ? "cursor-default text-ink-muted"
                                : !pressed && "cursor-pointer hover:text-ink",
                            "focus-ring",
                        )}
                    >
                        {option.label}
                        {option.unavailable && (
                            <span className="sr-only">{` (${option.unavailable})`}</span>
                        )}
                    </button>
                );
            })}
        </fieldset>
    );
}

// ─── Chart ──────────────────────────────────────────────────────────────────

type ChartPoint = {
    readonly period: AdminHistoryPeriod<unknown>;
    readonly point: AdminHistoryPoint<unknown>;
};

function readout(
    entry: ChartPoint,
    figure: AdminHistoryFigure<never>,
    group: AdminHistoryGroup,
    f: HistoryFormat,
    t: TFunction,
): { readonly value: string; readonly note: string; readonly late: boolean } {
    const { period, point } = entry;
    if (point.value === undefined) {
        return { value: "—", note: missingNote(period, figure, group, t), late: false };
    }
    if (group !== "day") {
        return {
            value: f.value(figure.kind, point.value),
            note: periodNote(entry, figure, f, t),
            late: false,
        };
    }
    const notes: string[] = [];
    const day = point.day;
    if (figure.runStatus && day) {
        const status = figure.runStatus(day as never);
        notes.push(t(`adminStatistics.history.runs.${status ?? "NONE"}`));
    }
    const late = Boolean(day && isAdminHistoryDayLate(day));
    if (late && day) {
        notes.push(t("adminStatistics.history.recordedLate", { time: f.recordedAt(day.asOf) }));
    }
    return { value: f.value(figure.kind, point.value), note: notes.join(" · "), late };
}

/** Why a period has no value: not recorded at all, no run, or no figure. */
function missingNote(
    period: AdminHistoryPeriod<unknown>,
    figure: AdminHistoryFigure<never>,
    group: AdminHistoryGroup,
    t: TFunction,
): string {
    if (period.days.length === 0) {
        return group === "day"
            ? t("adminStatistics.history.notRecorded")
            : t("adminStatistics.history.nothingRecorded");
    }
    if (figure.runStatus) {
        return group === "day"
            ? t("adminStatistics.history.runs.NONE")
            : t("adminStatistics.history.runs.nonePeriod");
    }
    return t("adminStatistics.history.noValue");
}

/** The note of a week or month that has a value. */
function periodNote(
    { period, point }: ChartPoint,
    figure: AdminHistoryFigure<never>,
    f: HistoryFormat,
    t: TFunction,
): string {
    const notes: string[] = [];
    const level = figure.kind === "level" || figure.kind === "share";
    if (level && point.day) {
        notes.push(t("adminStatistics.history.onDay", { day: f.day(point.day.day) }));
    }
    if (figure.kind === "daily") {
        notes.push(t("adminStatistics.history.averagePerDay"));
    }
    notes.push(
        t("adminStatistics.history.recordedOf", {
            count: period.length,
            recorded: point.recorded,
        }),
    );
    return notes.join(" · ");
}

/** Each status differs in shape as well as colour: an interrupted run is a half-height cell. */
const RUN_TONES: Record<AdminMatchingRunStatus | "NONE" | "MISSING", string> = {
    COMPLETED: "h-full bg-ink",
    RUNNING: "h-full bg-brass",
    INTERRUPTED: "h-1/2 bg-oxblood",
    NONE: "h-full border-[1.5px] border-dashed border-ink-muted",
    MISSING: "h-full bg-surface-sunken",
};

function RunStrip<Figures>({
    history,
    status,
}: {
    readonly history: AdminHistory<Figures>;
    readonly status: (day: Figures) => AdminMatchingRunStatus | undefined;
}) {
    const { t } = useTranslation();
    const recorded = new Map(history.days.map((day) => [day.day, day]));
    const cells: { day: string; tone: keyof typeof RUN_TONES }[] = [];
    for (let day = history.from; dayStart(day) <= dayStart(history.to); day = dayAfter(day)) {
        const entry = recorded.get(day);
        cells.push({ day, tone: entry ? (status(entry) ?? "NONE") : "MISSING" });
    }
    let gap = "gap-0.5";
    if (cells.length > 90) gap = "gap-0";
    else if (cells.length > 30) gap = "gap-px";
    return (
        <div className="flex flex-col gap-2 pt-1.5">
            <span aria-hidden="true" className={cn("flex h-3.5 items-end", gap)}>
                {cells.map((cell) => (
                    <span
                        key={cell.day}
                        className={cn("min-w-0 flex-1 rounded-[2px]", RUN_TONES[cell.tone])}
                    />
                ))}
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                {(["COMPLETED", "RUNNING", "INTERRUPTED", "NONE"] as const).map((tone) => (
                    <span key={tone} className="inline-flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className={cn(
                                "w-[9px] rounded-[2px]",
                                RUN_TONES[tone],
                                tone !== "INTERRUPTED" && "h-[9px]",
                                tone === "INTERRUPTED" && "h-[5px]",
                            )}
                        />
                        {t(`adminStatistics.history.runs.${tone}`)}
                    </span>
                ))}
            </span>
        </div>
    );
}

function HistoryChart<Figures>({
    figure,
    entries,
    group,
    format: f,
    history,
}: {
    readonly figure: AdminHistoryFigure<Figures>;
    readonly entries: readonly ChartPoint[];
    readonly group: AdminHistoryGroup;
    readonly format: HistoryFormat;
    readonly history: AdminHistory<Figures>;
}) {
    const { t } = useTranslation();
    const count = entries.length;
    const lastWithValue = useMemo(() => {
        for (let index = count - 1; index >= 0; index -= 1) {
            if (entries[index].point.value !== undefined) return index;
        }
        return count - 1;
    }, [entries, count]);
    // The cursor belongs to one figure and grouping; another starts at the latest period.
    const cursorKey = `${figure.id}:${group}:${count}:${entries[0]?.period.start}`;
    const [cursorState, setCursorState] = useState<{ key: string; index: number }>();
    const cursor = cursorState?.key === cursorKey ? cursorState.index : lastWithValue;
    const setCursor = (index: number) =>
        setCursorState({ key: cursorKey, index: Math.max(0, Math.min(count - 1, index)) });

    const bars = isBars(figure.kind);
    const values = entries.flatMap((entry) =>
        entry.point.value === undefined ? [] : [entry.point.value],
    );
    const scale = historyScale(values, bars);
    const y = (value: number) => 100 - ((value - scale.min) / (scale.max - scale.min)) * 100;
    const slot = 100 / count;
    const x = (index: number) => (index + 0.5) * slot;

    const ticks: number[] = [];
    for (let tick = scale.min; tick <= scale.max + scale.step / 2; tick += scale.step) {
        ticks.push(tick);
    }

    // Periods without a recorded value merge into shaded gaps.
    const gaps: { start: number; end: number }[] = [];
    entries.forEach((entry, index) => {
        // Only days that were not recorded; a recorded day can lack a figure (no run that day).
        if (entry.period.days.length > 0) return;
        const previous = gaps.at(-1);
        if (previous?.end === index - 1) previous.end = index;
        else gaps.push({ start: index, end: index });
    });

    let path = "";
    const dots: number[] = [];
    if (!bars) {
        let drawing = false;
        entries.forEach((entry, index) => {
            const value = entry.point.value;
            if (value === undefined) {
                drawing = false;
                return;
            }
            path += `${drawing ? "L" : "M"}${(x(index) * 10).toFixed(2)} ${y(value).toFixed(2)}`;
            const alone = !drawing && entries[index + 1]?.point.value === undefined;
            if (alone || index === count - 1) dots.push(index);
            drawing = true;
        });
    }

    const labelCount = Math.min(count, 6);
    const labels = Array.from({ length: labelCount }, (_, index) =>
        labelCount === 1 ? 0 : Math.round((index * (count - 1)) / (labelCount - 1)),
    );

    const current = entries[cursor];
    const text = readout(current, figure as AdminHistoryFigure<never>, group, f, t);
    const period = periodLabel(current.period, group, f, t);

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const moves: Record<string, number> = {
            ArrowLeft: cursor - 1,
            ArrowDown: cursor - 1,
            ArrowRight: cursor + 1,
            ArrowUp: cursor + 1,
            PageDown: cursor - 7,
            PageUp: cursor + 7,
            Home: 0,
            End: count - 1,
        };
        if (event.key in moves) {
            event.preventDefault();
            setCursor(moves[event.key]);
        }
    };
    const onPointer = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        if (box.width > 0) setCursor(Math.floor(((event.clientX - box.left) / box.width) * count));
    };

    return (
        <div className="flex flex-col gap-4">
            <p className="flex min-h-11 flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line-subtle pb-2.5">
                <span className={monoLabelVariants({ size: "label", className: "text-ink-muted" })}>
                    {period}
                </span>
                <span
                    className={cn(
                        "font-serif text-2xl leading-[1.1] tabular-nums lining-nums",
                        current.point.value === undefined && "text-ink-muted",
                    )}
                >
                    {text.value}
                </span>
                <span className="inline-flex items-center gap-2 text-meta text-ink-secondary">
                    {text.late && <StatusDot tone="brass" size="sm" />}
                    {text.note}
                </span>
            </p>
            <div className="grid grid-cols-[48px_minmax(0,1fr)] gap-x-2.5 md:grid-cols-[60px_minmax(0,1fr)]">
                <div aria-hidden="true" className="relative h-[200px] md:h-[260px]">
                    {ticks.map((tick) => (
                        <span
                            key={tick}
                            className="absolute right-0 -translate-y-1/2 font-mono text-[10px] whitespace-nowrap text-ink-muted tabular-nums"
                            style={{ top: `${y(tick)}%` }}
                        >
                            {f.axis(figure.kind, tick, scale.step)}
                        </span>
                    ))}
                </div>
                <div
                    role="slider"
                    tabIndex={0}
                    aria-label={t("adminStatistics.history.chartLabel", { figure: figure.title })}
                    aria-valuemin={0}
                    aria-valuemax={count - 1}
                    aria-valuenow={cursor}
                    aria-valuetext={[`${period}: ${text.value}`, text.note]
                        .filter(Boolean)
                        .join(", ")}
                    onKeyDown={onKeyDown}
                    onPointerMove={onPointer}
                    onPointerDown={onPointer}
                    className="relative h-[200px] touch-pan-y rounded-[2px] md:h-[260px] focus-ring"
                >
                    {ticks.map((tick) => (
                        <span
                            key={tick}
                            aria-hidden="true"
                            className={cn(
                                "absolute inset-x-0 h-px",
                                bars && tick === scale.min ? "bg-transparent" : "bg-line-subtle",
                            )}
                            style={{ top: `${y(tick)}%` }}
                        />
                    ))}
                    {gaps.map((gap) => {
                        const width = (gap.end - gap.start + 1) * slot;
                        return (
                            <span
                                key={gap.start}
                                aria-hidden="true"
                                className="@container absolute inset-y-0 flex justify-center overflow-hidden bg-surface-sunken pt-2"
                                style={{ left: `${gap.start * slot}%`, width: `${width}%` }}
                            >
                                {/* Only where the band is wide enough for the whole word. */}
                                <span className="hidden font-mono text-[9px] tracking-[0.12em] whitespace-nowrap text-ink-muted uppercase @min-[6.5rem]:inline">
                                    {t("adminStatistics.history.notRecorded")}
                                </span>
                            </span>
                        );
                    })}
                    <span
                        aria-hidden="true"
                        className="absolute inset-y-0 w-px bg-line-strong"
                        style={{ left: `${x(cursor)}%` }}
                    />
                    {bars &&
                        entries.map((entry, index) => {
                            const value = entry.point.value;
                            if (value === undefined) return null;
                            // A sum over a period with days missing or cut by the range is incomplete.
                            const partial =
                                figure.kind === "flow" &&
                                entry.point.recorded < entry.period.calendarLength;
                            return (
                                <span
                                    key={entry.period.start}
                                    aria-hidden="true"
                                    className="absolute inset-y-0 flex flex-col items-center justify-end"
                                    style={{ left: `${index * slot}%`, width: `${slot}%` }}
                                >
                                    <span
                                        className={cn(
                                            "w-[64%] max-w-6 rounded-t-[4px]",
                                            partial
                                                ? "shadow-[inset_0_0_0_1.5px_var(--ink)]"
                                                : "bg-ink",
                                        )}
                                        style={{ height: `${Math.max(1.5, 100 - y(value))}%` }}
                                    />
                                </span>
                            );
                        })}
                    {!bars && path && (
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 1000 100"
                            preserveAspectRatio="none"
                            className="absolute inset-0 size-full overflow-visible"
                        >
                            <path
                                d={path}
                                fill="none"
                                stroke="var(--ink)"
                                strokeWidth={2}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                vectorEffect="non-scaling-stroke"
                            />
                        </svg>
                    )}
                    {!bars &&
                        dots.map((index) => {
                            const value = entries[index].point.value ?? 0;
                            return (
                                <span
                                    key={index}
                                    aria-hidden="true"
                                    className="absolute -mt-1 -ml-1 size-2 rounded-pill bg-ink shadow-[0_0_0_2px_var(--surface-raised)]"
                                    style={{ left: `${x(index)}%`, top: `${y(value)}%` }}
                                />
                            );
                        })}
                    {!bars && current.point.value !== undefined && (
                        <span
                            aria-hidden="true"
                            className="absolute -mt-[5px] -ml-[5px] size-2.5 rounded-pill bg-surface-raised shadow-[inset_0_0_0_2.5px_var(--ink),0_0_0_2px_var(--surface-raised)]"
                            style={{ left: `${x(cursor)}%`, top: `${y(current.point.value)}%` }}
                        />
                    )}
                </div>
                <span />
                <div aria-hidden="true" className="relative h-[26px] border-t border-line">
                    {labels.map((index, position) => (
                        <span
                            key={index}
                            className={cn(
                                "absolute top-2 font-mono text-[10px] tracking-[0.08em] whitespace-nowrap text-ink-muted uppercase",
                                axisLabelShift(position, labels.length),
                                // Phones keep the first, middle and last label.
                                position !== 0 &&
                                    position !== labels.length - 1 &&
                                    position !== Math.floor(labels.length / 2) &&
                                    "hidden md:inline",
                            )}
                            style={{ left: `${x(index)}%` }}
                        >
                            {axisLabel(entries[index].period, group, f)}
                        </span>
                    ))}
                </div>
                {figure.runStatus && (
                    <>
                        <span />
                        <div className="flex flex-col gap-1.5 pt-2">
                            <span className="font-mono text-[9px] tracking-[0.1em] text-ink-muted uppercase">
                                {t("adminStatistics.history.runs.label")}
                            </span>
                            <RunStrip history={history} status={figure.runStatus} />
                        </div>
                    </>
                )}
            </div>
            <p className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-2">
                    <span
                        aria-hidden="true"
                        className="h-2.5 w-3.5 rounded-[2px] bg-surface-sunken"
                    />
                    {t("adminStatistics.history.gapKey")}
                </span>
                {figure.kind === "flow" && group !== "day" && (
                    <span className="inline-flex items-center gap-2">
                        <span
                            aria-hidden="true"
                            className="h-3 w-2 rounded-t-[3px] shadow-[inset_0_0_0_1.5px_var(--ink)]"
                        />
                        {t("adminStatistics.history.partialKey")}
                    </span>
                )}
            </p>
        </div>
    );
}

/** The value column's heading: weeks and months sum flows and average daily figures. */
function valueHeading(kind: AdminHistoryFigure<never>["kind"], group: AdminHistoryGroup) {
    if (group === "day") return "value";
    if (kind === "flow") return "sum";
    if (kind === "daily") return "average";
    return "value";
}

/** Keeps the first and last axis label inside the chart. */
function axisLabelShift(position: number, count: number): string {
    if (position === 0) return "-translate-x-[20%]";
    if (position === count - 1) return "-translate-x-[80%]";
    return "-translate-x-1/2";
}

function HistoryTable<Figures>({
    figure,
    entries,
    group,
    format: f,
}: {
    readonly figure: AdminHistoryFigure<Figures>;
    readonly entries: readonly ChartPoint[];
    readonly group: AdminHistoryGroup;
    readonly format: HistoryFormat;
}) {
    const { t } = useTranslation();
    const captionId = useId();
    const rows = [...entries].reverse();
    return (
        <section
            aria-label={t("adminStatistics.history.table.label", { figure: figure.title })}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the scrolling table must be reachable by keyboard.
            tabIndex={0} // NOSONAR: the scrolling table must be reachable by keyboard.
            className="max-h-[420px] overflow-auto border-t border-line focus-ring"
        >
            <table className="w-full border-separate border-spacing-0">
                <caption id={captionId} className="sr-only">
                    {figure.title}
                </caption>
                <thead className="sticky top-0 z-[1] bg-surface-raised">
                    <tr>
                        {[
                            t(`adminStatistics.history.table.period.${group}`),
                            t(
                                `adminStatistics.history.table.value.${valueHeading(figure.kind, group)}`,
                            ),
                            t("adminStatistics.history.table.recorded"),
                        ].map((heading, index) => (
                            <th
                                key={heading}
                                scope="col"
                                className={cn(
                                    monoLabelVariants({
                                        size: "legend",
                                        className: "text-ink-muted",
                                    }),
                                    "border-b border-line py-2.5 font-normal",
                                    index === 0 ? "text-left" : "text-right",
                                    index === 2 && "pl-4",
                                )}
                            >
                                {heading}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((entry) => {
                        const { point, period } = entry;
                        const missing = point.value === undefined;
                        const late =
                            group === "day" && point.day && isAdminHistoryDayLate(point.day);
                        let recorded: string;
                        if (missing && period.days.length === 0) {
                            recorded = t("adminStatistics.history.notRecorded");
                        } else if (group === "day" && (point.day ?? period.days[0])) {
                            const recordedDay = point.day ?? period.days[0];
                            const note = figure.dayNote?.(recordedDay as never);
                            recorded = [note, f.recordedAt(recordedDay.asOf)]
                                .filter(Boolean)
                                .join(" · ");
                        } else {
                            recorded = t("adminStatistics.history.recordedOf", {
                                count: period.length,
                                recorded: point.recorded,
                            });
                        }
                        return (
                            <tr key={period.start} className={cn(missing && "text-ink-muted")}>
                                <th
                                    scope="row"
                                    className="border-b border-line-subtle py-2.5 text-left text-sm font-normal"
                                >
                                    {periodLabel(period, group, f, t)}
                                </th>
                                <td className="border-b border-line-subtle py-2.5 text-right font-serif text-[17px] tabular-nums lining-nums">
                                    {f.value(figure.kind, point.value)}
                                </td>
                                <td className="border-b border-line-subtle py-2.5 pl-4 text-right text-meta text-ink-secondary">
                                    <span className="inline-flex items-center gap-2">
                                        {late && <StatusDot tone="brass" size="sm" />}
                                        {late
                                            ? t("adminStatistics.history.recordedLateShort", {
                                                  time: recorded,
                                              })
                                            : recorded}
                                    </span>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </section>
    );
}

// ─── Block ──────────────────────────────────────────────────────────────────

function signed(value: number, text: string): string {
    return `${value >= 0 ? "+" : "−"}${text}`;
}

function changeText(
    kind: AdminHistoryKind,
    first: number,
    last: number,
    format: StatisticsFormat,
    t: TFunction,
): string {
    const delta = last - first;
    if (kind === "share") {
        return t("adminStatistics.history.points", {
            value: signed(delta, format.decimal(Math.abs(delta) * 100)),
        });
    }
    return signed(delta, format.count(Math.abs(delta)));
}

type HistoryState =
    | { readonly kind: "idle" }
    | { readonly kind: "loading"; readonly range: AdminHistoryRange }
    | { readonly kind: "failed"; readonly range: AdminHistoryRange; readonly onRetry: () => void };

export type AdminHistoryBlockProps<Figures> = {
    readonly history: AdminHistory<Figures>;
    readonly figures: readonly AdminHistoryFigure<Figures>[];
    /** The range the shown history covers. */
    readonly range: AdminHistoryRange;
    readonly group: AdminHistoryGroup;
    readonly onRangeChange: (range: AdminHistoryRange) => void;
    readonly onGroupChange: (group: AdminHistoryGroup) => void;
    /** Another range is loading, or could not be loaded. */
    readonly state?: HistoryState;
    readonly language: string;
    readonly format: StatisticsFormat;
};

export function AdminHistoryBlock<Figures>({
    history,
    figures,
    range,
    group: chosenGroup,
    onRangeChange,
    onGroupChange,
    state = { kind: "idle" },
    language,
    format,
}: AdminHistoryBlockProps<Figures>) {
    const { t } = useTranslation();
    const f = useHistoryFormat(language, format);
    const [figureId, setFigureId] = useState(figures[0]?.id);
    const [table, setTable] = useState(false);
    const figure = figures.find((entry) => entry.id === figureId) ?? figures[0];
    const pressedRange = state.kind === "loading" ? state.range : range;
    const group = effectiveAdminHistoryGroup(range, chosenGroup);
    const periods = useMemo(() => adminHistoryPeriods(history, group), [history, group]);
    const titleId = "admin-statistics-history-title";
    const days = history.days;
    const first = days[0];

    const header = (
        <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
                <h2 id={titleId} className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                    {t("adminStatistics.history.title")}
                </h2>
                <AdminStatisticsTag tone="exact" title={t("adminStatistics.history.tagHint")}>
                    <CalendarDays
                        aria-hidden="true"
                        className="-ml-1 size-3 text-ink-muted"
                        strokeWidth={2}
                    />
                    {t("adminStatistics.history.tag")}
                </AdminStatisticsTag>
            </div>
            {days.length > 0 && (
                <div className="flex w-full flex-wrap gap-2.5 md:w-auto">
                    <Segmented
                        label={t("adminStatistics.history.range")}
                        value={pressedRange}
                        onChange={onRangeChange}
                        options={ADMIN_HISTORY_RANGES.map((value) => ({
                            value,
                            label: t(`adminStatistics.history.ranges.${value}`),
                        }))}
                    />
                    <Segmented
                        label={t("adminStatistics.history.groupBy")}
                        value={group}
                        onChange={onGroupChange}
                        options={ADMIN_HISTORY_GROUPS.map((value) => ({
                            value,
                            label: t(`adminStatistics.history.groups.${value}`),
                            unavailable: isAdminHistoryGroupAvailable(range, value)
                                ? undefined
                                : t(`adminStatistics.history.unavailable.${value}`),
                        }))}
                    />
                </div>
            )}
        </div>
    );

    if (!figure || days.length === 0 || !first) {
        return (
            <section
                id="history"
                aria-labelledby={titleId}
                className="flex min-w-0 scroll-mt-28 flex-col gap-5"
            >
                {header}
                <AdminStatisticsNotice tone="dashed" title={t("adminStatistics.history.empty")}>
                    {t("adminStatistics.history.emptyNote")}
                </AdminStatisticsNotice>
            </section>
        );
    }

    const pointsOf = (kind: AdminHistoryKind, value: (day: Figures) => number | undefined) =>
        periods.map((period) => ({ period, point: adminHistoryPoint(period, kind, value) }));
    const entries = pointsOf(figure.kind, figure.value);

    const tiles = figures.map((entry) => {
        const values = days.flatMap((day) => {
            const value = entry.value(day);
            return value === undefined ? [] : [{ day, value }];
        });
        let value = "—";
        let detail = "";
        if (entry.summary) {
            ({ value, detail } = entry.summary(days));
        } else if (values.length) {
            const firstValue = values[0];
            const lastValue = values.at(-1) ?? firstValue;
            const sum = values.reduce((total, item) => total + item.value, 0);
            if (entry.kind === "level" || entry.kind === "share") {
                value = f.value(entry.kind, lastValue.value);
                detail =
                    values.length > 1
                        ? t("adminStatistics.history.changeSince", {
                              change: changeText(
                                  entry.kind,
                                  firstValue.value,
                                  lastValue.value,
                                  format,
                                  t,
                              ),
                              day: f.day(firstValue.day.day),
                          })
                        : t("adminStatistics.history.recordedSince", {
                              day: f.day(firstValue.day.day),
                          });
            } else if (entry.kind === "flow") {
                value = format.count(sum);
                detail = t("adminStatistics.history.flowDetail", {
                    count: values.length,
                    days: format.count(values.length),
                    average: format.decimal(sum / values.length),
                });
            } else {
                value = format.decimal(sum / values.length);
                detail = t("adminStatistics.history.dailyDetail", {
                    last: format.count(lastValue.value),
                    day: f.day(lastValue.day.day),
                });
            }
        }
        const sparkline = periods.map(
            (period) => adminHistoryPoint(period, entry.kind, entry.value).value,
        );
        return { entry, value, detail, sparkline };
    });

    const rangeDays = periods.reduce((total, period) => total + period.length, 0);
    const totalNow = [...entries].reverse().find((item) => item.point.value !== undefined)
        ?.point.value;
    const parts = figure.parts?.items.map((part) => {
        const kind = part.kind ?? figure.kind;
        const points = pointsOf(kind, part.value).map((item) => item.point.value);
        const known = points.filter((value): value is number => value !== undefined);
        const last = known.at(-1);
        let change = "";
        if (kind === "flow") {
            change = t("adminStatistics.history.inRange", {
                value: format.count(known.reduce((total, value) => total + value, 0)),
                // The days the history covers, which is the range unless the API says otherwise.
                count: rangeDays,
            });
        } else if (known.length > 1 && last !== undefined) {
            change = changeText(kind, known[0], last, format, t);
        }
        let share = "";
        if (figure.parts?.ofTotal && last !== undefined && totalNow) {
            share = format.percent(last / totalNow);
        } else if (kind === "flow") {
            share = t(`adminStatistics.history.lastPeriod.${group}`);
        }
        return {
            part,
            kind,
            points,
            value: f.value(kind, last),
            share,
            change,
        };
    });

    const metaKind = figure.kind === "share" ? "level" : figure.kind;
    const metaLabel = t(`adminStatistics.history.meta.${metaKind}.${group}`);
    const meta = `${metaLabel} · ${f.day(history.from)} – ${f.day(history.to)}`;
    const recordedInRange = days.length;
    const totalDays = periods.reduce((total, period) => total + period.length, 0);

    return (
        <section
            id="history"
            aria-labelledby={titleId}
            aria-busy={state.kind === "loading"}
            className="flex min-w-0 scroll-mt-28 flex-col gap-5"
        >
            {header}
            <output className="-mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
                <span>
                    {f.day(history.from)} – {f.day(history.to)}
                </span>
                <span>
                    {t("adminStatistics.history.recordedDays", {
                        count: totalDays,
                        recorded: recordedInRange,
                    })}
                </span>
                {state.kind === "loading" && (
                    <span className="inline-flex items-center gap-2 text-ink-secondary">
                        <LoaderCircle
                            aria-hidden="true"
                            className="size-3 animate-spin motion-reduce:animate-none"
                        />
                        {t("adminStatistics.history.loadingRange", { count: state.range })}
                    </span>
                )}
            </output>
            {state.kind === "failed" && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-sunken py-3 pr-3 pl-4"
                >
                    <span className="flex items-center gap-2.5 text-sm">
                        <StatusDot tone="brass" />
                        {t("adminStatistics.history.rangeFailed", {
                            count: state.range,
                            shown: range,
                        })}
                    </span>
                    <Button
                        variant="secondary"
                        size="sm"
                        className="pointer-coarse:h-11"
                        onClick={state.onRetry}
                    >
                        {t("adminCommon.retry")}
                    </Button>
                </div>
            )}
            {first.day !== history.from && (
                <p className="flex items-start gap-3 rounded-md bg-surface-sunken px-4 py-3 text-sm">
                    <StatusDot tone="dashed" className="mt-1.5" />
                    <span className="flex flex-col gap-1">
                        {t("adminStatistics.history.leadingGap", { day: f.day(first.day) })}
                        <span className="text-xs leading-normal text-ink-muted">
                            {t("adminStatistics.history.leadingGapNote")}
                        </span>
                    </span>
                </p>
            )}
            <div
                className={cn(
                    "flex flex-col gap-5",
                    state.kind === "loading" && "opacity-45 motion-safe:transition-opacity",
                )}
            >
                <ul
                    aria-label={t("adminStatistics.history.figures")}
                    className="grid grid-cols-2 border-t border-line md:grid-cols-3"
                >
                    {tiles.map(({ entry, value, detail, sparkline }, index) => {
                        const pressed = entry.id === figure.id;
                        return (
                            <li
                                key={entry.id}
                                className={cn(
                                    "min-w-0 border-b border-line",
                                    index % 2 !== 0 && "shadow-[inset_1px_0_0_var(--line)]",
                                    index % 3 === 0
                                        ? "md:shadow-none"
                                        : "md:shadow-[inset_1px_0_0_var(--line)]",
                                )}
                            >
                                <button
                                    type="button"
                                    aria-pressed={pressed}
                                    onClick={() => setFigureId(entry.id)}
                                    className={cn(
                                        "flex size-full cursor-pointer flex-col gap-2 px-3 py-3.5 text-left md:px-[18px] md:pt-[18px] md:pb-4",
                                        pressed
                                            ? "bg-surface-raised shadow-[inset_0_-2px_0_var(--ink)] forced-colors:outline-2 forced-colors:-outline-offset-2"
                                            : "hover:bg-surface-sunken",
                                        "focus-ring",
                                    )}
                                >
                                    <span
                                        className={cn(
                                            monoLabelVariants({ size: "legend" }),
                                            "flex items-center justify-between gap-2",
                                            pressed ? "text-ink" : "text-ink-muted",
                                        )}
                                    >
                                        {entry.label}
                                        {pressed && <StatusDot tone="oxblood" size="sm" />}
                                    </span>
                                    <span className="font-serif text-2xl leading-none tracking-[-0.02em] tabular-nums lining-nums md:text-[30px]">
                                        {value}
                                    </span>
                                    <AdminSparkline
                                        kind={entry.kind}
                                        values={sparkline}
                                        height={28}
                                        className={pressed ? "text-ink" : "text-ink-secondary"}
                                    />
                                    {detail && (
                                        <span className="text-meta leading-[1.45] text-ink-secondary">
                                            {detail}
                                        </span>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>

                <section
                    aria-labelledby="admin-statistics-history-figure"
                    className={cn(
                        ADMIN_PANEL_CLASS,
                        "flex min-w-0 flex-col gap-4 px-4 py-5 md:p-7",
                    )}
                >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <h3
                                id="admin-statistics-history-figure"
                                className="font-serif text-[22px] leading-[1.2] font-normal"
                            >
                                {figure.title}
                            </h3>
                            <span className="flex flex-wrap items-center gap-2">
                                <span
                                    className={monoLabelVariants({
                                        size: "legend",
                                        className: "text-ink-muted",
                                    })}
                                >
                                    {meta}
                                </span>
                                {figure.tag?.(days)}
                            </span>
                        </div>
                        <Button
                            variant="secondary"
                            size="sm"
                            aria-pressed={table}
                            onClick={() => setTable((value) => !value)}
                            className={cn(
                                "pointer-coarse:h-11",
                                table &&
                                    "bg-surface-sunken forced-colors:outline-2 forced-colors:-outline-offset-2",
                            )}
                        >
                            <Table2 aria-hidden="true" />
                            {t("adminStatistics.history.table.toggle")}
                        </Button>
                    </div>
                    {table ? (
                        <HistoryTable figure={figure} entries={entries} group={group} format={f} />
                    ) : (
                        <HistoryChart
                            figure={figure}
                            entries={entries}
                            group={group}
                            format={f}
                            history={history}
                        />
                    )}
                    {parts && figure.parts && (
                        <div className="flex flex-col gap-2">
                            <h4
                                className={monoLabelVariants({
                                    size: "legend",
                                    className: "font-normal text-ink-muted",
                                })}
                            >
                                {figure.parts.label}
                            </h4>
                            <dl className="border-t border-line">
                                {parts.map((row) => (
                                    <div
                                        key={row.part.id}
                                        className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 border-b border-line-subtle py-2.5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto]"
                                    >
                                        <dt className="min-w-0 text-sm">{row.part.label}</dt>
                                        <dd className="hidden text-ink md:block">
                                            <AdminSparkline
                                                kind={row.kind}
                                                values={row.points}
                                                height={24}
                                            />
                                        </dd>
                                        <dd className="text-right text-meta whitespace-nowrap text-ink-secondary">
                                            {row.change}
                                        </dd>
                                        <dd className="inline-flex items-baseline justify-end gap-2.5">
                                            {row.share && (
                                                <span className="font-mono text-[11px] text-ink-muted uppercase">
                                                    {row.share}
                                                </span>
                                            )}
                                            <span className="font-serif text-lg tabular-nums lining-nums">
                                                {row.value}
                                            </span>
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    )}
                    {figure.note && (
                        <p className="text-xs leading-normal text-ink-muted">{figure.note}</p>
                    )}
                </section>
            </div>
        </section>
    );
}

export type { HistoryState as AdminHistoryState };

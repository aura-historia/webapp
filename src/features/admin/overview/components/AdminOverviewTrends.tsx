import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { AdminHistory } from "@/data/internal/admin/AdminHistory.ts";
import { dayStart } from "@/data/internal/admin/AdminHistory.ts";
import type { AdminDailyTrends } from "@/data/internal/admin/AdminOverview.ts";
import { AdminSparkline } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import {
    AdminStatisticsNotice,
    AdminStatisticsTag,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import {
    type AdminHistoryKind,
    adminHistoryPeriods,
} from "@/features/admin/common/lib/adminHistory.ts";
import { ADMIN_PAGE_SECTION_TITLE_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { cn } from "@/lib/utils.ts";

/**
 * "Last 30 days" on the admin overview (board "Admin · Overview — Last 30 days"): the headline
 * figures of the last 30 recorded UTC days, each linking to its section's History. Totals above
 * hold today's live figures; these tiles lead with what changed.
 */

type TrendRoute =
    | "/$lng/admin/users/statistics"
    | "/$lng/admin/saved-searches/statistics"
    | "/$lng/admin/watchlist/statistics"
    | "/$lng/admin/product-listings/statistics";

type Trend = {
    readonly id: keyof AdminDailyTrends;
    readonly kind: AdminHistoryKind;
    readonly to: TrendRoute;
};

const TRENDS: readonly Trend[] = [
    { id: "users", kind: "level", to: "/$lng/admin/users/statistics" },
    { id: "signups", kind: "flow", to: "/$lng/admin/users/statistics" },
    { id: "activeUsers", kind: "daily", to: "/$lng/admin/users/statistics" },
    { id: "activeSearchFilters", kind: "level", to: "/$lng/admin/saved-searches/statistics" },
    { id: "activeWatchlistEntries", kind: "level", to: "/$lng/admin/watchlist/statistics" },
    { id: "activeProductListings", kind: "level", to: "/$lng/admin/product-listings/statistics" },
    { id: "productListingsCreated", kind: "flow", to: "/$lng/admin/product-listings/statistics" },
];

export function AdminOverviewTrends({
    trends,
    language,
}: {
    readonly trends: AdminHistory<AdminDailyTrends>;
    readonly language: string;
}) {
    const { t } = useTranslation();
    const format = useStatisticsFormat(language);
    const day = useMemo(() => {
        const formatter = new Intl.DateTimeFormat(language, {
            timeZone: "UTC",
            day: "numeric",
            month: "short",
        });
        return (value: string) => formatter.format(new Date(dayStart(value)));
    }, [language]);
    const periods = useMemo(() => adminHistoryPeriods(trends, "day"), [trends]);
    const days = trends.days;
    const first = days[0];
    const last = days.at(-1);
    const titleId = "admin-overview-trends-title";

    // Days without a record, merged into shaded gaps behind every sparkline.
    const gaps: { start: number; end: number }[] = [];
    periods.forEach((period, index) => {
        if (period.days.length) return;
        const previous = gaps.at(-1);
        if (previous?.end === index - 1) previous.end = index;
        else gaps.push({ start: index, end: index });
    });

    return (
        <section aria-labelledby={titleId} className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-3">
                <h2 id={titleId} className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                    {t("adminOverview.trends.title")}
                </h2>
                <AdminStatisticsTag tone="exact" title={t("adminStatistics.history.tagHint")}>
                    <CalendarDays
                        aria-hidden="true"
                        className="-ml-1 size-3 text-ink-muted"
                        strokeWidth={2}
                    />
                    {t("adminOverview.trends.tag", {
                        from: day(trends.from),
                        to: day(trends.to),
                    })}
                </AdminStatisticsTag>
            </div>
            {!first || !last ? (
                <AdminStatisticsNotice tone="dashed" title={t("adminStatistics.history.empty")}>
                    {t("adminOverview.trends.emptyNote")}
                </AdminStatisticsNotice>
            ) : (
                <>
                    <ul
                        aria-label={t("adminOverview.trends.title")}
                        className="grid grid-cols-2 border-t border-line md:grid-cols-4"
                    >
                        {TRENDS.map((trend, index) => {
                            const values = periods.map((period) => {
                                const entry = period.days[0];
                                return entry ? entry[trend.id] : undefined;
                            });
                            const known = days.map((entry) => entry[trend.id]);
                            const firstValue = known[0];
                            const lastValue = known.at(-1) ?? firstValue;
                            const sum = known.reduce((total, value) => total + value, 0);
                            let value: string;
                            let detail: string;
                            if (trend.kind === "level") {
                                const delta = lastValue - firstValue;
                                const sign = delta >= 0 ? "+" : "−";
                                value =
                                    known.length > 1
                                        ? `${sign}${format.count(Math.abs(delta))}`
                                        : format.count(lastValue);
                                detail =
                                    known.length > 1
                                        ? t("adminOverview.trends.levelDetail", {
                                              first: format.count(firstValue),
                                              from: day(first.day),
                                              last: format.count(lastValue),
                                              to: day(last.day),
                                          })
                                        : t("adminOverview.trends.levelSingle", {
                                              day: day(last.day),
                                          });
                            } else if (trend.kind === "flow") {
                                value = format.count(sum);
                                detail = t("adminStatistics.history.flowDetail", {
                                    count: known.length,
                                    days: format.count(known.length),
                                    average: format.decimal(sum / known.length),
                                });
                            } else {
                                value = format.decimal(sum / known.length);
                                detail = t("adminStatistics.history.dailyDetail", {
                                    last: format.count(lastValue),
                                    day: day(last.day),
                                });
                            }
                            const label = t(`adminOverview.trends.figures.${trend.id}`);
                            return (
                                <li
                                    key={trend.id}
                                    className={cn(
                                        "min-w-0 border-b border-line",
                                        index % 2 !== 0 && "shadow-[inset_1px_0_0_var(--line)]",
                                        index % 4 === 0
                                            ? "md:shadow-none"
                                            : "md:shadow-[inset_1px_0_0_var(--line)]",
                                    )}
                                >
                                    <Link
                                        to={trend.to}
                                        params={{ lng: language }}
                                        hash="history"
                                        className={cn(
                                            "group flex h-full flex-col gap-2.5 px-3.5 py-4 hover:bg-surface-sunken md:px-[22px] md:pt-[22px] md:pb-5",
                                            "focus-ring",
                                        )}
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
                                            {label}
                                            <ArrowRight
                                                aria-hidden="true"
                                                className="size-[13px] shrink-0 transition-transform group-hover:translate-x-[3px] motion-reduce:transition-none"
                                                strokeWidth={1.8}
                                            />
                                        </span>
                                        {/* Four narrow tiles beside the nav: a signed seven-digit change fits from phones up. */}
                                        <span className="font-serif text-question tabular-nums lining-nums xl:text-title-lg">
                                            {value}
                                        </span>
                                        <span aria-hidden="true" className="relative block">
                                            {gaps.map((gap) => (
                                                <span
                                                    key={gap.start}
                                                    className="absolute inset-y-0 bg-surface-sunken"
                                                    style={{
                                                        left: `${(gap.start / periods.length) * 100}%`,
                                                        width: `${((gap.end - gap.start + 1) / periods.length) * 100}%`,
                                                    }}
                                                />
                                            ))}
                                            <AdminSparkline
                                                kind={trend.kind}
                                                values={values}
                                                height={40}
                                                className="relative text-ink"
                                            />
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="-mt-1 flex justify-between font-mono text-tag text-ink-muted uppercase"
                                        >
                                            <span>{day(trends.from)}</span>
                                            <span>{day(trends.to)}</span>
                                        </span>
                                        <span className="text-meta text-ink-secondary">
                                            {detail}
                                        </span>
                                    </Link>
                                </li>
                            );
                        })}
                        <li className="col-span-2 flex min-w-0 flex-col justify-end gap-2.5 border-b border-line px-3.5 py-4 text-meta text-ink-secondary md:col-span-1 md:px-[22px] md:pt-[22px] md:pb-5 md:shadow-[inset_1px_0_0_var(--line)]">
                            <span className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="h-2.5 w-3.5 shrink-0 rounded-[2px] bg-surface-sunken"
                                />
                                {t("adminStatistics.history.gapKey")}
                            </span>
                            <span>{t("adminOverview.trends.key")}</span>
                        </li>
                    </ul>
                    {first.day !== trends.from && (
                        <p className="flex items-center gap-2.5 text-meta text-ink-secondary">
                            <StatusDot tone="dashed" />
                            {t("adminOverview.trends.leadingGap", { day: day(first.day) })}
                        </p>
                    )}
                </>
            )}
        </section>
    );
}

import { ClientOnly, Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import type { PublicOverview } from "@/data/internal/overview/PublicOverview.ts";
import { NEWEST_LISTINGS_SEARCH } from "@/features/landing/config/newestListingsSearch.ts";
import { usePublicOverview } from "@/features/landing/hooks/usePublicOverview.ts";
import { cn } from "@/lib/utils.ts";

/** Indexed sources by type first, then the catalogue's reach and how fast it grows. */
const STAT_KEYS = [
    "dealers",
    "auctionHouses",
    "auctionPlatforms",
    "marketplaces",
    "liveObjects",
    "newObjects",
    "countries",
] as const;

type StatKey = (typeof STAT_KEYS)[number];

/** From a million, live and weekly objects read as "1.8M"; below that every figure is exact. */
const COMPACT_FROM = 1_000_000;

// One mono line under the search, wrapping as it needs: left-aligned on phones like the copy,
// centred from 640px and no wider than the catalogue wall's dim middle columns, so no lit card
// shows through the figures. The list reserves three lines, so the skeleton and the loaded
// figures have the same height.
const LIST_CLASS =
    "flex min-h-[calc(3lh+0.75rem)] w-full flex-wrap content-start gap-y-1.5 font-mono text-legend text-ink-muted uppercase sm:max-w-[600px] sm:justify-center sm:text-label";
const SEPARATOR_CLASS = "px-2 text-line-strong sm:px-3";
const FIGURE_CLASS = "text-ink";

function statValue(overview: PublicOverview, key: StatKey): number {
    if (key === "liveObjects" || key === "countries") return overview[key];
    if (key === "newObjects") return overview.newObjectsLast7Days;
    return overview.sourcesIndexedByType[key];
}

function formatStat(key: StatKey, value: number, language: string): string {
    const compact = (key === "liveObjects" || key === "newObjects") && value >= COMPACT_FROM;
    return new Intl.NumberFormat(
        language,
        compact ? { notation: "compact", maximumFractionDigits: 1 } : undefined,
    ).format(value);
}

function HeroStatList({ overview }: { readonly overview: PublicOverview }) {
    const { t, i18n } = useTranslation();
    // A figure at zero says nothing yet (no auction houses indexed, say), so it is left out.
    const stats = STAT_KEYS.map((key) => ({ key, value: statValue(overview, key) })).filter(
        ({ value }) => value > 0,
    );

    if (stats.length === 0) return null;

    return (
        <ul className={LIST_CLASS}>
            {stats.map(({ key, value }, index) => {
                // Labels agree with their figure ("1 Country", "18 Countries").
                const content = (
                    <>
                        <span className={FIGURE_CLASS}>
                            {formatStat(key, value, i18n.language)}
                        </span>{" "}
                        {t(`landingPage.hero.stats.${key}`, { count: value })}
                    </>
                );
                return (
                    <Fragment key={key}>
                        {index > 0 ? (
                            <li aria-hidden="true" className={SEPARATOR_CLASS}>
                                ·
                            </li>
                        ) : null}
                        <li>
                            {key === "newObjects" ? (
                                <Link
                                    to="/$lng/search"
                                    search={NEWEST_LISTINGS_SEARCH}
                                    params={true}
                                    from="/$lng"
                                    className={cn(
                                        "underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-current",
                                        "focus-ring",
                                    )}
                                >
                                    {content}
                                </Link>
                            ) : (
                                content
                            )}
                        </li>
                    </Fragment>
                );
            })}
        </ul>
    );
}

/** Holds the line's height while the counts load after mount. */
export function HeroStatsSkeleton() {
    return (
        <div aria-hidden="true" className={LIST_CLASS}>
            {STAT_KEYS.slice(0, 4).map((key) => (
                <span
                    key={key}
                    className="my-[0.2lh] mr-4 h-[0.6lh] w-24 rounded-xs bg-line-subtle"
                />
            ))}
        </div>
    );
}

function HeroStatsContent() {
    const { data: overview, isPending } = usePublicOverview();

    if (isPending) return <HeroStatsSkeleton />;
    // No confirmed figures, no line: never show placeholders or zeros from a failed read.
    if (!overview) return null;

    return <HeroStatList overview={overview} />;
}

/**
 * The hero's scale line: indexed dealers, auction houses, auction platforms and marketplaces, live
 * objects, the objects added in the past seven days (a link to the newest listings in search) and
 * countries, from the public overview. Figures at zero are left out. Loaded after mount only, so
 * prerendered HTML never carries stale counts.
 */
export function HeroStats({ className }: { readonly className?: string }) {
    return (
        <div className={cn("w-full sm:flex sm:justify-center", className)}>
            <ClientOnly fallback={<HeroStatsSkeleton />}>
                <HeroStatsContent />
            </ClientOnly>
        </div>
    );
}

import type { ReactNode } from "react";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
    ADMIN_DAY_WINDOW_KEYS,
    ADMIN_TIER_KEYS,
    type AdminTierKey,
} from "@/data/internal/admin/AdminStatistics.ts";
import type {
    AdminIntegrationUsers,
    AdminUserOverview,
} from "@/data/internal/admin/AdminUserOverview.ts";
import { formatCountryName, parseCountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { AdminHistoryBlock } from "@/features/admin/common/components/AdminHistoryBlock.tsx";
import { useUserHistoryFigures } from "@/features/admin/common/components/AdminHistoryFigures.tsx";
import {
    type AdminHistoryPageProps,
    adminHistoryControls,
    useAdminHistoryView,
} from "@/features/admin/common/lib/useAdminHistoryView.ts";
import { AdminPageHeader } from "@/features/admin/common/components/AdminPageHeader.tsx";
import { AdminSectionViews } from "@/features/admin/common/components/AdminSectionViews.tsx";
import {
    AdminLiveTag,
    AdminSplitBar,
    AdminStatisticsBlock,
    AdminStatisticsError,
    AdminStatisticsNotice,
    AdminStatisticsOutOfDate,
    AdminStatPanel,
    type SplitSegment,
    type StatisticsFormat,
    shareOf,
    useStatisticsFormat,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import {
    AdminFigureGrid,
    AdminShareList,
    AdminStatCallout,
    AdminStatTiles,
    AdminWindowTable,
    hourWindowColumns,
    type ShareRow,
    STRONG_FIGURE,
    windowFigures,
} from "@/features/admin/common/components/AdminStatisticsFigures.tsx";
import { currencyName, languageName } from "@/features/admin/common/lib/adminDisplayNames.ts";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import { ADMIN_PANEL_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";
import { useAdminUserOverview } from "../api/useAdminUserOverview.ts";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

const TIER_TONES: Record<AdminTierKey, SplitSegment["tone"]> = {
    free: "line",
    pro: "brassFill",
    ultimate: "ink",
};

/** Apps a list shows before "Show all". */
const COLLAPSED_APPS = 8;

/**
 * The host in ASCII (punycode), so a look-alike host in another script cannot pass for a known
 * app; the host is what identifies an app.
 */
function asciiHost(host: string): string {
    try {
        return new URL(`https://${host}`).hostname;
    } catch {
        return host;
    }
}

// ─── Blocks ─────────────────────────────────────────────────────────────────

function AccountsBlock({
    accounts,
    format,
}: {
    readonly accounts: AdminUserOverview["accounts"];
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const total = accounts.total;
    return (
        <AdminStatisticsBlock
            id="accounts"
            title={t("adminStatistics.users.accounts")}
            tags={<AdminLiveTag />}
        >
            <AdminStatTiles
                label={t("adminStatistics.users.accounts")}
                desktopColumns={5}
                leadSpans
                tiles={[
                    {
                        id: "total",
                        label: t("adminStatistics.users.tiles.total"),
                        value: format.count(total),
                        detail: t("adminStatistics.users.tiles.totalDetail"),
                    },
                    {
                        id: "paying",
                        label: t("adminStatistics.users.tiles.paying"),
                        value: format.count(accounts.paying),
                        detail: t("adminStatistics.users.tiles.payingDetail", {
                            percent: format.percent(shareOf(accounts.paying, total)),
                        }),
                    },
                    {
                        id: "suspended",
                        label: t("adminStatistics.users.tiles.suspended"),
                        value: format.count(accounts.suspended),
                        detail: format.percent(shareOf(accounts.suspended, total)),
                    },
                    {
                        id: "stripe",
                        label: t("adminStatistics.users.tiles.stripeCustomersOnFree"),
                        value: format.count(accounts.stripeCustomersOnFree),
                        detail: t("adminStatistics.users.tiles.stripeCustomersOnFreeDetail"),
                    },
                    {
                        id: "admins",
                        label: t("adminStatistics.users.tiles.administrators"),
                        value: format.count(accounts.byRole.admin),
                    },
                ]}
            />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="tier"
                    title={t("adminStatistics.users.byTier")}
                    meta={t("adminStatistics.users.userCount", {
                        count: total,
                        value: format.count(total),
                    })}
                >
                    <AdminSplitBar
                        segments={ADMIN_TIER_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminOverview.users.tiers.${key}`),
                            value: format.count(accounts.byTier[key]),
                            percent: format.percent(shareOf(accounts.byTier[key], total)),
                            share: shareOf(accounts.byTier[key], total),
                            tone: TIER_TONES[key],
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="signups"
                    title={t("adminStatistics.users.signups")}
                    meta={t("adminStatistics.users.signupsMeta")}
                    note={t("adminStatistics.windowsNote")}
                >
                    <AdminFigureGrid
                        columns={{ phone: 3, desktop: 3 }}
                        figures={windowFigures(accounts.signups, format, (key) =>
                            t(`adminStatistics.windowsIn.${key}`),
                        )}
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

/**
 * Active users by UTC calendar day (today, 7 and 30 days, today included); every other block on
 * the page counts hours before the read, so these windows are labelled as UTC days throughout.
 */
function ActivityBlock({
    overview,
    format,
}: {
    readonly overview: AdminUserOverview;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const { active, activeByTier } = overview.activity;
    const total = overview.accounts.total;
    const byTier = overview.accounts.byTier;
    return (
        <AdminStatisticsBlock
            id="active"
            title={t("adminStatistics.users.active.title")}
            tags={<AdminLiveTag />}
        >
            <p className="-mt-1 text-meta text-ink-secondary">
                {t("adminStatistics.users.active.lead")}
            </p>
            <AdminStatTiles
                label={t("adminStatistics.users.active.title")}
                desktopColumns={3}
                leadSpans
                tiles={ADMIN_DAY_WINDOW_KEYS.map((key) => ({
                    id: key,
                    label: t(`adminStatistics.users.active.tiles.${key}`),
                    value: format.count(active[key]),
                    detail: t("adminStatistics.users.active.ofAllUsers", {
                        percent: format.percent(shareOf(active[key], total)),
                    }),
                }))}
            />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="active-tier"
                    title={t("adminStatistics.users.active.byTier")}
                    meta={t("adminStatistics.users.active.byTierMeta")}
                    note={t("adminStatistics.users.active.byTierNote")}
                >
                    <AdminWindowTable
                        label={t("adminStatistics.users.active.byTier")}
                        firstColumn={t("adminStatistics.users.active.tierColumn")}
                        format={format}
                        columns={ADMIN_DAY_WINDOW_KEYS.map((key) => ({
                            key,
                            label: t(`adminStatistics.users.active.windows.${key}`),
                        }))}
                        rows={ADMIN_TIER_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminOverview.users.tiers.${key}`),
                            windows: activeByTier[key],
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="active-tier-share"
                    title={t("adminStatistics.users.active.last30DaysByTier")}
                    meta={t("adminStatistics.users.shareOfTier")}
                >
                    <AdminShareList
                        label={t("adminStatistics.users.active.last30DaysByTier")}
                        rows={ADMIN_TIER_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminOverview.users.tiers.${key}`),
                            value: format.count(activeByTier[key].last30Days),
                            percent: format.percent(
                                shareOf(activeByTier[key].last30Days, byTier[key]),
                            ),
                            share: shareOf(activeByTier[key].last30Days, byTier[key]),
                        }))}
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

function ConsentBlock({
    overview,
    format,
}: {
    readonly overview: AdminUserOverview;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const consent = overview.marketingConsent;
    const total = consent.withConsent + consent.withoutConsent;
    const byTier = overview.accounts.byTier;
    return (
        <AdminStatisticsBlock
            id="consent"
            title={t("adminStatistics.users.consent")}
            tags={<AdminLiveTag />}
        >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="consent-split"
                    title={t("adminStatistics.users.consentSplit")}
                    meta={t("adminStatistics.users.userCount", {
                        count: total,
                        value: format.count(total),
                    })}
                    note={t("adminStatistics.users.consentNote")}
                >
                    <AdminSplitBar
                        segments={[
                            {
                                id: "with",
                                label: t("adminStatistics.users.withConsent"),
                                value: format.count(consent.withConsent),
                                percent: format.percent(shareOf(consent.withConsent, total)),
                                share: shareOf(consent.withConsent, total),
                                tone: "ink",
                            },
                            {
                                id: "without",
                                label: t("adminStatistics.users.withoutConsent"),
                                value: format.count(consent.withoutConsent),
                                percent: format.percent(shareOf(consent.withoutConsent, total)),
                                share: shareOf(consent.withoutConsent, total),
                                tone: "line",
                            },
                        ]}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="consent-tier"
                    title={t("adminStatistics.users.consentByTier")}
                    meta={t("adminStatistics.users.shareOfTier")}
                >
                    <AdminShareList
                        label={t("adminStatistics.users.consentByTier")}
                        rows={ADMIN_TIER_KEYS.map((key) => ({
                            id: key,
                            label: t(`adminOverview.users.tiers.${key}`),
                            value: format.count(consent.withConsentByTier[key]),
                            percent: format.percent(
                                shareOf(consent.withConsentByTier[key], byTier[key]),
                            ),
                            share: shareOf(consent.withConsentByTier[key], byTier[key]),
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="consent-changes"
                    title={t("adminStatistics.users.consentChanges")}
                    meta={t("adminStatistics.users.consentChangesMeta")}
                    note={t("adminStatistics.users.consentChangesNote")}
                    className="lg:col-span-2"
                >
                    <AdminWindowTable
                        label={t("adminStatistics.users.consentChanges")}
                        firstColumn={t("adminStatistics.users.consentColumn")}
                        columns={hourWindowColumns(t)}
                        format={format}
                        rows={[
                            {
                                id: "granted",
                                label: t("adminStatistics.users.granted"),
                                windows: consent.granted,
                            },
                            {
                                id: "withdrawn",
                                label: t("adminStatistics.users.withdrawn"),
                                windows: consent.withdrawn,
                            },
                        ]}
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

function EngagementBlock({
    overview,
    format,
}: {
    readonly overview: AdminUserOverview;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const engagement = overview.engagement;
    const parts = [
        ["both", engagement.withBoth, "ink"],
        ["watchlistOnly", engagement.watchlistOnly, "brassFill"],
        ["searchFilterOnly", engagement.searchFilterOnly, "muted"],
        ["neither", engagement.withNeither, "line"],
    ] as const;
    const total = parts.reduce((sum, part) => sum + part[1], 0);
    return (
        <AdminStatisticsBlock
            id="engagement"
            title={t("adminStatistics.users.engagement")}
            tags={<AdminLiveTag />}
        >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="features"
                    title={t("adminStatistics.users.features")}
                    meta={t("adminStatistics.users.userCount", {
                        count: total,
                        value: format.count(total),
                    })}
                    note={t("adminStatistics.users.featuresNote")}
                >
                    <AdminSplitBar
                        segments={parts.map(([id, value, tone]) => ({
                            id,
                            label: t(`adminStatistics.users.featureParts.${id}`),
                            value: format.count(value),
                            percent: format.percent(shareOf(value, total)),
                            share: shareOf(value, total),
                            tone,
                        }))}
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="feature-users"
                    title={t("adminStatistics.users.featureUsers")}
                    meta={t("adminStatistics.users.featureUsersMeta")}
                    note={t("adminStatistics.users.tokenNote")}
                >
                    <AdminFigureGrid
                        columns={{ phone: 1, desktop: 1 }}
                        figures={[
                            {
                                id: "watchlist",
                                value: format.count(engagement.withActiveWatchlist),
                                label: t("adminStatistics.users.withActiveWatchlist"),
                            },
                            {
                                id: "search-filter",
                                value: format.count(engagement.withActiveSearchFilter),
                                label: t("adminStatistics.users.withActiveSearchFilter"),
                            },
                            {
                                id: "token",
                                value: format.count(engagement.withPersonalAccessToken),
                                label: t("adminStatistics.users.withPersonalAccessToken"),
                            },
                        ]}
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

/** The apps, each by its verified host with its self-chosen name in quotes beneath. */
function IntegrationTable({
    apps,
    withIntegration,
    format,
}: {
    readonly apps: readonly AdminIntegrationUsers[];
    readonly withIntegration: number;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(false);
    const collapsible = apps.length > COLLAPSED_APPS;
    const shown = collapsible && !expanded ? apps.slice(0, COLLAPSED_APPS) : apps;
    const headClass = cn(
        monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
        "pb-2.5 font-normal",
    );
    const columns = [
        ["users", t("adminStatistics.users.apps.users"), "w-48"],
        ["used", t("adminStatistics.users.apps.usedLast7Days"), "w-36"],
        ["signedUp", t("adminStatistics.users.apps.signedUpThrough"), "w-44"],
    ] as const;
    const cells = (app: AdminIntegrationUsers) => ({
        users: format.count(app.users),
        used: format.count(app.usedLast7Days),
        signedUp: format.count(app.signedUpThrough),
    });
    const appName = (app: AdminIntegrationUsers) => (
        <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-mono text-meta break-all text-ink">{asciiHost(app.host)}</span>
            {app.name.trim() && (
                <span className="text-meta break-words text-ink-secondary">
                    {/* Isolated, so direction marks in a self-chosen name cannot reorder the quotes. */}
                    <bdi>{t("adminStatistics.users.apps.selfChosenName", { name: app.name })}</bdi>
                </span>
            )}
        </span>
    );
    return (
        <>
            <div className="hidden md:block">
                <table
                    aria-label={t("adminStatistics.users.apps.title")}
                    className="w-full border-collapse"
                >
                    <thead>
                        <tr className="border-b border-line">
                            <th scope="col" className={cn(headClass, "text-left")}>
                                {t("adminStatistics.users.apps.app")}
                            </th>
                            {columns.map(([id, label, width]) => (
                                <th
                                    key={id}
                                    scope="col"
                                    className={cn(headClass, width, "text-right")}
                                >
                                    {label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {shown.map((app) => {
                            const values = cells(app);
                            return (
                                <tr key={app.host} className="border-b border-line-subtle">
                                    <th scope="row" className="py-3 pr-4 text-left font-normal">
                                        {appName(app)}
                                    </th>
                                    <td className="py-3 text-right">
                                        <span className="inline-flex flex-col items-end gap-1.5">
                                            <span className="font-serif text-object-title tabular-nums lining-nums">
                                                {values.users}
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className="flex h-[3px] w-28 justify-end overflow-hidden rounded-pill bg-surface-sunken"
                                            >
                                                <span
                                                    className="block h-full bg-ink"
                                                    style={{
                                                        width: `${(shareOf(app.users, withIntegration) * 100).toFixed(1)}%`,
                                                    }}
                                                />
                                            </span>
                                        </span>
                                    </td>
                                    <td className="py-3 text-right font-serif text-object-title tabular-nums lining-nums">
                                        {values.used}
                                    </td>
                                    <td className="py-3 text-right font-serif text-object-title tabular-nums lining-nums">
                                        {values.signedUp}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <ul
                aria-label={t("adminStatistics.users.apps.title")}
                className="border-t border-line md:hidden"
            >
                {shown.map((app) => {
                    const values = cells(app);
                    return (
                        <li
                            key={app.host}
                            className="flex flex-col gap-2.5 border-b border-line-subtle py-3"
                        >
                            {appName(app)}
                            <dl className="grid grid-cols-3 gap-2">
                                {columns.map(([id, label]) => (
                                    <div key={id} className="flex flex-col-reverse gap-0.5">
                                        <dt className="font-mono text-legend text-ink-muted uppercase">
                                            {label}
                                        </dt>
                                        <dd className="font-serif text-object-title-sm tabular-nums lining-nums">
                                            {values[id]}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </li>
                    );
                })}
            </ul>
            {collapsible && (
                <Button
                    aria-expanded={expanded}
                    onClick={() => setExpanded((value) => !value)}
                    variant="secondary"
                    size="sm"
                    className="self-start"
                >
                    <span className="text-box-cap">
                        {expanded
                            ? t("adminStatistics.showFewer")
                            : t("adminStatistics.users.apps.showAll", {
                                  count: apps.length,
                                  value: format.count(apps.length),
                              })}
                    </span>
                </Button>
            )}
        </>
    );
}

function IntegrationsBlock({
    integrations,
    format,
}: {
    readonly integrations: AdminUserOverview["integrations"];
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const none = integrations.byIntegration.length === 0;
    return (
        <AdminStatisticsBlock
            id="apps"
            title={t("adminStatistics.users.apps.heading")}
            tags={<AdminLiveTag />}
        >
            <p className="-mt-1 text-meta text-ink-secondary">
                {t("adminStatistics.users.apps.lead")}
            </p>
            <AdminStatPanel id="apps-summary" title={t("adminStatistics.users.apps.summary")}>
                <AdminFigureGrid
                    columns={{ phone: 2, desktop: 4 }}
                    figures={[
                        {
                            id: "with",
                            value: format.count(integrations.withIntegration),
                            label: t("adminStatistics.users.apps.withIntegration"),
                        },
                        {
                            id: "used",
                            value: format.count(integrations.withIntegrationUsedLast7Days),
                            label: t("adminStatistics.users.apps.withIntegrationUsedLast7Days"),
                        },
                        {
                            id: "several",
                            value: format.count(integrations.withMultipleIntegrations),
                            label: t("adminStatistics.users.apps.withMultipleIntegrations"),
                        },
                        {
                            id: "without",
                            value: format.count(integrations.withoutIntegration),
                            label: t("adminStatistics.users.apps.withoutIntegration"),
                        },
                    ]}
                />
            </AdminStatPanel>
            {none ? (
                <AdminStatisticsNotice tone="hollow" title={t("adminStatistics.users.apps.none")}>
                    {t("adminStatistics.users.apps.noneNote")}
                </AdminStatisticsNotice>
            ) : (
                <AdminStatPanel
                    id="apps-list"
                    title={t("adminStatistics.users.apps.title")}
                    meta={t("adminStatistics.users.apps.top")}
                    note={t("adminStatistics.users.apps.note")}
                >
                    <IntegrationTable
                        apps={integrations.byIntegration}
                        withIntegration={integrations.withIntegration}
                        format={format}
                    />
                    {integrations.unlistedIntegrations > 0 && (
                        <p className="flex items-center gap-2.5 text-meta text-ink-secondary">
                            <StatusDot tone="dashed" />
                            {t("adminStatistics.users.apps.unlisted", {
                                count: integrations.unlistedIntegrations,
                                value: format.count(integrations.unlistedIntegrations),
                            })}
                        </p>
                    )}
                </AdminStatPanel>
            )}
        </AdminStatisticsBlock>
    );
}

function PreferencesBlock({
    overview,
    language,
    format,
}: {
    readonly overview: AdminUserOverview;
    readonly language: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const total = overview.accounts.total;
    const preferences = overview.preferences;
    const destination = preferences.browsingDestination;
    const usersMeta = t("adminStatistics.users.userCount", {
        count: total,
        value: format.count(total),
    });
    const row = (id: string, label: string, value: number, code?: string): ShareRow => ({
        id,
        label,
        code,
        value: format.count(value),
        percent: format.percent(shareOf(value, total)),
        share: shareOf(value, total),
    });
    const remainder = (id: string, value: number): ShareRow => ({
        ...row(id, t("adminStatistics.users.notSet"), value),
        remainder: true,
    });
    const units = preferences.byMeasurementUnit;
    const unitParts = [
        ["metric", units.metric, "ink"],
        ["imperial", units.imperial, "brassFill"],
        ["notSet", preferences.withoutMeasurementUnit, "line"],
    ] as const;
    const unitTotal = unitParts.reduce((sum, part) => sum + part[1], 0);
    return (
        <AdminStatisticsBlock
            id="preferences"
            title={t("adminStatistics.users.preferences")}
            tags={<AdminLiveTag />}
        >
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <AdminStatPanel
                    id="language"
                    title={t("adminStatistics.users.language")}
                    meta={usersMeta}
                >
                    <AdminShareList
                        label={t("adminStatistics.users.language")}
                        rows={preferences.byLanguage.map((entry) =>
                            row(
                                entry.language,
                                languageName(entry.language, language),
                                entry.users,
                                entry.language.toUpperCase(),
                            ),
                        )}
                        remainders={[remainder("without-language", preferences.withoutLanguage)]}
                        showAllLabel={(count) =>
                            t("adminStatistics.users.showAllLanguages", {
                                count,
                                value: format.count(count),
                            })
                        }
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="currency"
                    title={t("adminStatistics.users.currency")}
                    meta={usersMeta}
                >
                    <AdminShareList
                        label={t("adminStatistics.users.currency")}
                        rows={preferences.byCurrency.map((entry) =>
                            row(
                                entry.currency,
                                currencyName(entry.currency, language),
                                entry.users,
                                entry.currency,
                            ),
                        )}
                        remainders={[remainder("without-currency", preferences.withoutCurrency)]}
                        showAllLabel={(count) =>
                            t("adminStatistics.users.showAllCurrencies", {
                                count,
                                value: format.count(count),
                            })
                        }
                    />
                </AdminStatPanel>
                <AdminStatPanel
                    id="units"
                    title={t("adminStatistics.users.measurementUnit")}
                    meta={usersMeta}
                >
                    <AdminSplitBar
                        segments={unitParts.map(([id, value, tone]) => ({
                            id,
                            label: t(`adminStatistics.users.units.${id}`),
                            value: format.count(value),
                            percent: format.percent(shareOf(value, unitTotal)),
                            share: shareOf(value, unitTotal),
                            tone,
                        }))}
                    />
                    <AdminStatCallout
                        attention={false}
                        note={t("adminStatistics.users.sensitiveContentNote")}
                    >
                        <Trans
                            i18nKey="adminStatistics.users.sensitiveContent"
                            count={preferences.showingSensitiveContent}
                            values={{ value: format.count(preferences.showingSensitiveContent) }}
                            components={STRONG_FIGURE}
                        />
                    </AdminStatCallout>
                </AdminStatPanel>
                <AdminStatPanel
                    id="destination"
                    title={t("adminStatistics.users.destination")}
                    meta={usersMeta}
                    note={t("adminStatistics.users.destinationNote")}
                >
                    <AdminShareList
                        label={t("adminStatistics.users.destination")}
                        rows={[
                            row(
                                "address",
                                t("adminStatistics.users.savedAddress"),
                                destination.address,
                            ),
                            ...destination.byCountry.map((entry) => {
                                const code = parseCountryCode(entry.country);
                                // A code the vendored ISO list does not know is shown as the code.
                                const label = code
                                    ? formatCountryName(code, language)
                                    : entry.country;
                                return row(
                                    `country-${entry.country}`,
                                    label,
                                    entry.users,
                                    entry.country,
                                );
                            }),
                        ]}
                        remainders={[
                            {
                                ...row(
                                    "none",
                                    t("adminStatistics.users.noDestination"),
                                    destination.none,
                                ),
                                remainder: true,
                            },
                        ]}
                        showAllLabel={(count) =>
                            t("adminStatistics.users.showAllDestinations", {
                                count,
                                value: format.count(count),
                            })
                        }
                    />
                </AdminStatPanel>
            </div>
        </AdminStatisticsBlock>
    );
}

function DeletionsBlock({
    deletions,
    format,
}: {
    readonly deletions: AdminUserOverview["deletions"];
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const pending = deletions.providerDeletionPending;
    return (
        <AdminStatisticsBlock
            id="deletions"
            title={t("adminStatistics.users.deletions")}
            tags={<AdminLiveTag />}
        >
            <AdminStatPanel id="deleted" title={t("adminStatistics.users.deletedAccounts")}>
                <AdminFigureGrid
                    columns={{ phone: 3, desktop: 3 }}
                    figures={windowFigures(deletions.deleted, format, (key) =>
                        t(`adminStatistics.windowsIn.${key}`),
                    )}
                />
                <AdminStatCallout
                    attention={pending > 0}
                    note={t("adminStatistics.users.providerDeletionNote")}
                >
                    <Trans
                        i18nKey="adminStatistics.users.providerDeletionPending"
                        count={pending}
                        values={{ value: format.count(pending) }}
                        components={STRONG_FIGURE}
                    />
                </AdminStatCallout>
            </AdminStatPanel>
        </AdminStatisticsBlock>
    );
}

// ─── Page ───────────────────────────────────────────────────────────────────

function StatisticsSkeleton() {
    const { t } = useTranslation();
    const bar = (className: string) => <Skeleton className={className} />;
    return (
        <div aria-busy="true" className="flex flex-col gap-14 md:gap-[72px]">
            <output className="sr-only">{t("adminStatistics.users.loading")}</output>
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
                    <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-48 rounded-sm")}</span>
                    <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-48 rounded-sm")}</span>
                </div>
            </div>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-48")}
                {bar("h-52 rounded-panel")}
            </div>
        </div>
    );
}

/** Users · Statistics (board "Admin · Users — statistics"). */
export function AdminUserStatisticsPage({
    language,
    historySearch,
    onHistorySearchChange,
}: AdminHistoryPageProps) {
    const { t } = useTranslation();
    const controls = adminHistoryControls(historySearch, onHistorySearchChange);
    const query = useAdminUserOverview(controls.range);
    const format = useStatisticsFormat(language);
    const historyFigures = useUserHistoryFigures();

    let content: ReactNode;
    const state = useAdminHistoryView(query, controls.range);
    if (state.data) {
        content = (
            <div className="flex flex-col gap-14 md:gap-[72px]">
                <AccountsBlock accounts={state.data.accounts} format={format} />
                <ActivityBlock overview={state.data} format={format} />
                <ConsentBlock overview={state.data} format={format} />
                <EngagementBlock overview={state.data} format={format} />
                <IntegrationsBlock integrations={state.data.integrations} format={format} />
                <PreferencesBlock overview={state.data} language={language} format={format} />
                <DeletionsBlock deletions={state.data.deletions} format={format} />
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
                title={t("adminUsers.pageTitle")}
                views={
                    <AdminSectionViews section="users" current="statistics" language={language} />
                }
            />
            {state.outOfDate && <AdminStatisticsOutOfDate />}
            {content}
        </>
    );
}

import { useTranslation } from "react-i18next";
import {
    ADMIN_ACTIVATION_STATE_KEYS,
    type AdminActivationStateKey,
} from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import { ADMIN_TIER_KEYS, type AdminTierKey } from "@/data/internal/admin/AdminStatistics.ts";
import {
    AdminSplitBar,
    AdminStatPanel,
    type SplitSegment,
    type StatisticsFormat,
    shareOf,
} from "@/features/admin/common/components/AdminStatistics.tsx";
import { AdminFigureGrid } from "@/features/admin/common/components/AdminStatisticsFigures.tsx";
import {
    ADMIN_PANEL_CLASS,
    ADMIN_SKELETON_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";

/** Panels shared by the saved-search and watchlist statistics, which count the same states. */

const STATE_TONES: Record<AdminActivationStateKey, SplitSegment["tone"]> = {
    active: "ink",
    inactiveByUser: "muted",
    inactiveByRestrictedPlan: "brass",
};

/** Active, paused by the user, paused by the plan. */
export function ActivationStateSplit({
    byState,
    meta,
    format,
}: {
    readonly byState: Readonly<Record<AdminActivationStateKey, number>>;
    readonly meta: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    const total = ADMIN_ACTIVATION_STATE_KEYS.reduce((sum, key) => sum + byState[key], 0);
    return (
        <AdminStatPanel
            id="state"
            title={t("adminStatistics.activity.byState")}
            meta={meta}
            note={t("adminStatistics.activity.byStateNote")}
        >
            <AdminSplitBar
                segments={ADMIN_ACTIVATION_STATE_KEYS.map((key) => ({
                    id: key,
                    label: t(`adminStatistics.activity.states.${key}`),
                    value: format.count(byState[key]),
                    percent: format.percent(shareOf(byState[key], total)),
                    share: shareOf(byState[key], total),
                    tone: STATE_TONES[key],
                }))}
            />
        </AdminStatPanel>
    );
}

/** Users whose active entries or searches reach their tier's limit. */
export function QuotaFigures({
    usersAtQuota,
    note,
    format,
}: {
    readonly usersAtQuota: Readonly<Record<AdminTierKey, number>>;
    readonly note: string;
    readonly format: StatisticsFormat;
}) {
    const { t } = useTranslation();
    return (
        <AdminStatPanel
            id="quota"
            title={t("adminStatistics.activity.atQuota")}
            meta={t("adminStatistics.activity.atQuotaMeta")}
            note={note}
        >
            <AdminFigureGrid
                columns={{ phone: 3, desktop: 3 }}
                figures={ADMIN_TIER_KEYS.map((key) => ({
                    id: key,
                    value: format.count(usersAtQuota[key]),
                    label: t(`adminOverview.users.tiers.${key}`),
                }))}
            />
        </AdminStatPanel>
    );
}

export function ActivityStatisticsSkeleton({ label }: { readonly label: string }) {
    const bar = (className: string) => (
        <span aria-hidden="true" className={cn(ADMIN_SKELETON_CLASS, "block", className)} />
    );
    return (
        <div aria-busy="true" className="flex flex-col gap-14 md:gap-[72px]">
            <output className="sr-only">{label}</output>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-40")}
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                    {Array.from({ length: 4 }, (_, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed run of identical placeholders
                        <span key={index}>{bar("h-24 rounded-sm")}</span>
                    ))}
                </div>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-48 rounded-sm")}</span>
                    <span className={cn(ADMIN_PANEL_CLASS, "p-7")}>{bar("h-48 rounded-sm")}</span>
                </div>
            </div>
            <div className="flex flex-col gap-5">
                {bar("h-8 w-36")}
                {bar("h-52 rounded-panel")}
            </div>
        </div>
    );
}

import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import {
    type AdminOverview,
    applicationsAwaitingReview,
    noticesAwaitingReview,
} from "@/data/internal/admin/AdminOverview.ts";
import type { AdminSectionRoute } from "@/features/admin/common/components/AdminNav.tsx";
import { ADMIN_PAGE_SECTION_TITLE_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

/** One card per queue: two columns while each fits 380px, else one. */
const QUEUE_GRID_CLASS = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-5";

type Queue = {
    readonly id: string;
    readonly label: string;
    /** Items that are not yet approved or rejected. */
    readonly awaiting: number;
    /** What the figure is made of, and how many there are in all. */
    readonly detail: string;
    readonly review: string;
    readonly open: string;
    readonly to: AdminSectionRoute;
};

function joinParts(parts: readonly (string | false)[]): string {
    return parts.filter((part): part is string => part !== false).join(" · ");
}

function QueueCard({ queue, language }: { readonly queue: Queue; readonly language: string }) {
    const { t } = useTranslation();
    const waiting = queue.awaiting > 0;
    const titleId = `admin-overview-attention-${queue.id}`;
    const arrow = (
        <ArrowRight
            aria-hidden="true"
            strokeWidth={1.8}
            className="size-3.5 transition-transform group-hover:translate-x-[3px] motion-reduce:transition-none"
        />
    );

    return (
        <article
            aria-labelledby={titleId}
            className={cn(
                "flex min-w-0 flex-col gap-5 rounded-card bg-surface-raised px-5 py-[22px] md:p-7",
                waiting ? "shadow-[inset_0_0_0_1.5px_var(--brass)]" : "shadow-ring",
            )}
        >
            <h3
                id={titleId}
                className={cn(
                    monoLabelVariants({ size: "kicker" }),
                    "flex items-center gap-2.5 font-normal",
                    waiting ? "text-brass-ink" : "text-ink-muted",
                )}
            >
                {waiting && <StatusDot tone="brass" className="size-2.5" />}
                {queue.label}
            </h3>
            <p
                className={cn(
                    "flex flex-wrap items-baseline gap-x-4 gap-y-1 font-serif lining-nums",
                    waiting ? "text-ink" : "text-ink-muted",
                )}
            >
                <span className={waiting ? "text-display-figure" : "text-stat"}>
                    {formatNumber(queue.awaiting, language)}
                </span>
                <span className="text-question">
                    {t("adminOverview.attention.awaitingReview", { count: queue.awaiting })}
                </span>
            </p>
            <p className="text-body-sm text-ink-secondary">{queue.detail}</p>
            <div className="mt-auto flex flex-col items-stretch pt-1 sm:items-start">
                {waiting ? (
                    <Button asChild className="group w-full sm:w-auto">
                        <Link to={queue.to} params={{ lng: language }}>
                            {queue.review}
                            {arrow}
                        </Link>
                    </Button>
                ) : (
                    <Button asChild variant="link" className="group">
                        <Link to={queue.to} params={{ lng: language }}>
                            {queue.open}
                            {arrow}
                        </Link>
                    </Button>
                )}
            </div>
        </article>
    );
}

/**
 * The queues that wait for an admin's decision, first on the overview (board "Admin · Overview with
 * “Needs attention”"): partnership applications that are submitted or in review and content
 * notices that are submitted. Left out while nothing waits, so the section is never an empty box.
 */
export function AdminOverviewAttention({
    overview,
    language,
}: {
    readonly overview: AdminOverview;
    readonly language: string;
}) {
    const { t } = useTranslation();
    const applications = overview.partnershipApplications;
    const awaitingApplications = applicationsAwaitingReview(overview);
    const awaitingNotices = noticesAwaitingReview(overview);

    if (awaitingApplications === 0 && awaitingNotices === 0) {
        return null;
    }

    const format = (value: number) => formatNumber(value, language);
    const { submitted, inReview } = applications.byState;
    const queues: readonly Queue[] = [
        {
            id: "applications",
            label: t("adminOverview.applications.label"),
            awaiting: awaitingApplications,
            detail: joinParts([
                submitted > 0 &&
                    t("adminOverview.attention.submitted", {
                        count: submitted,
                        value: format(submitted),
                    }),
                inReview > 0 && t("adminOverview.attention.inReview", { value: format(inReview) }),
                t("adminOverview.attention.total", { value: format(applications.total) }),
            ]),
            review: t("adminOverview.attention.reviewApplications"),
            open: t("adminOverview.attention.openApplications"),
            to: "/$lng/admin/partnership-applications",
        },
        {
            id: "content-notices",
            label: t("adminOverview.contentNotices.title"),
            awaiting: awaitingNotices,
            detail: t("adminOverview.attention.total", {
                value: format(overview.contentNotices.total),
            }),
            review: t("adminOverview.attention.reviewNotices"),
            open: t("adminOverview.attention.openNotices"),
            to: "/$lng/admin/content-notices",
        },
    ];

    return (
        <section aria-labelledby="admin-overview-attention-title" className="flex flex-col gap-5">
            <h2 id="admin-overview-attention-title" className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                {t("adminOverview.attention.title")}
            </h2>
            <div className={QUEUE_GRID_CLASS}>
                {queues.map((queue) => (
                    <QueueCard key={queue.id} queue={queue} language={language} />
                ))}
            </div>
        </section>
    );
}

/**
 * The shape of the section while the counts load. The heading is a bar, not its words, because the
 * section is left out when nothing waits and the words would then flash and vanish.
 */
export function AdminOverviewAttentionSkeleton() {
    return (
        <div className="flex flex-col gap-5">
            <Skeleton className="h-8 w-40" />
            <div className={QUEUE_GRID_CLASS}>
                <Skeleton className="h-[246px] rounded-card md:h-[274px]" />
                <Skeleton className="h-[246px] rounded-card md:h-[274px]" />
            </div>
        </div>
    );
}

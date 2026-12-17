import { useTranslation } from "react-i18next";
import type { AdminListingSourceListingJob } from "@/data/internal/listing-source/AdminListingSource.ts";
import { formatAdminDateTime } from "@/features/admin/common/lib/adminDates.ts";
import { formatNumber } from "@/lib/utils.ts";

/** The share of listings visited, or undefined while the total is not counted yet. */
export function listingJobPercent(job: AdminListingSourceListingJob): number | undefined {
    if (job.state === "COMPLETED") return 100;
    if (job.total === undefined) return undefined;
    if (job.total === 0) return 100;
    return Math.min(100, Math.round((job.processed / job.total) * 100));
}

/**
 * The background job that withdraws or restores a source's listings (boards "Admin · Content
 * notices — decide" and "Admin · Listing sources & product listings — removals"): one line with
 * what it does, how far it got and its state, and a brass bar. The line carries the figures, so
 * the bar is decoration.
 */
export function AdminListingJobProgress({ job }: { readonly job: AdminListingSourceListingJob }) {
    const { t, i18n } = useTranslation();
    const language = i18n.language;
    const percent = listingJobPercent(job);
    const counts = {
        processed: formatNumber(job.processed, language),
        changed: formatNumber(job.changed, language),
        total: job.total === undefined ? undefined : formatNumber(job.total, language),
    };
    const action = t(`adminCommon.listingJob.actions.${job.action}`);
    let progress: string;
    if (job.state === "PENDING") {
        progress = t("adminCommon.listingJob.pending", { action });
    } else if (job.state === "COMPLETED") {
        progress = t("adminCommon.listingJob.completed", {
            action,
            changed: counts.changed,
            time: job.completedAt ? formatAdminDateTime(job.completedAt, language) : "—",
        });
    } else {
        progress = t("adminCommon.listingJob.running", {
            action,
            processed: counts.processed,
            total: counts.total ?? "…",
        });
    }
    return (
        <span className="flex min-w-0 flex-col gap-1.5">
            <span className="text-body-sm">{progress}</span>
            {job.failedAttempts > 0 && job.state !== "COMPLETED" && (
                <span className="text-meta text-oxblood">
                    {t("adminCommon.listingJob.failedAttempts", { count: job.failedAttempts })}
                </span>
            )}
            {percent !== undefined && (
                <span
                    aria-hidden="true"
                    className="block h-1.5 overflow-hidden rounded-pill bg-surface-sunken"
                >
                    <span className="block h-full bg-brass" style={{ width: `${percent}%` }} />
                </span>
            )}
        </span>
    );
}

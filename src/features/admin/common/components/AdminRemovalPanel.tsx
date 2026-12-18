import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatAdminDateTime } from "@/features/admin/common/lib/adminDates.ts";
import { TEXT_LINK_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";

export type AdminRemovalReason = "ADMIN" | "CONTENT_NOTICE";

/**
 * A link to a content notice's record. The list shows every state, so the notice's row is there
 * whatever its decision; the URL carries only the notice ID.
 */
export function AdminContentNoticeLink({
    contentNoticeId,
    className,
    children,
}: {
    readonly contentNoticeId: string;
    readonly className?: string;
    readonly children: ReactNode;
}) {
    return (
        <Link
            to="/$lng/admin/content-notices"
            from="/$lng"
            params={(previous) => ({ ...previous })}
            search={{ state: "ALL", notice: contentNoticeId }}
            className={cn(TEXT_LINK_CLASS, "inline-flex min-h-8 items-center", className)}
        >
            {children}
        </Link>
    );
}

/**
 * Why and when a source was withdrawn or a listing taken down (board "Admin · Listing sources &
 * product listings — removals"): a status line, the reason with a link to the notice when a
 * content notice caused it, the time and the deciding admin's user ID, then optional rows.
 */
export function AdminRemovalPanel({
    status,
    reason,
    contentNoticeId,
    at,
    by,
    tone,
    note,
    children,
}: {
    readonly status: ReactNode;
    readonly reason: AdminRemovalReason;
    readonly contentNoticeId?: string;
    readonly at: Date;
    readonly by: string;
    /** `danger` rings a takedown in oxblood; `sunken` sets a withdrawal on the sunken ground. */
    readonly tone: "danger" | "sunken";
    readonly note?: ReactNode;
    readonly children?: ReactNode;
}) {
    const { t, i18n } = useTranslation();
    const rows: { key: string; label: string; value: ReactNode }[] = [
        {
            key: "reason",
            label: t("adminCommon.removal.reason"),
            value: (
                <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span>{t(`adminCommon.removal.reasons.${reason}`)}</span>
                    {contentNoticeId && (
                        <AdminContentNoticeLink
                            contentNoticeId={contentNoticeId}
                            className="text-meta font-medium"
                        >
                            {t("adminCommon.removal.openNotice")}
                        </AdminContentNoticeLink>
                    )}
                </span>
            ),
        },
        {
            key: "at",
            label: t("adminCommon.removal.at"),
            value: (
                <time dateTime={at.toISOString()}>{formatAdminDateTime(at, i18n.language)}</time>
            ),
        },
        {
            key: "by",
            label: t("adminCommon.removal.by"),
            value: <code className="font-mono text-meta break-all">{by}</code>,
        },
    ];
    return (
        <div
            className={cn(
                "flex flex-col gap-3 rounded-md px-4 py-3.5",
                tone === "danger"
                    ? "shadow-[inset_0_0_0_1.5px_var(--oxblood)]"
                    : "bg-surface-sunken",
            )}
        >
            <p className="text-body-sm font-semibold">{status}</p>
            <dl>
                {rows.map((row) => (
                    <div
                        key={row.key}
                        className="grid grid-cols-1 items-baseline gap-0.5 border-t border-line-subtle py-2 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-4"
                    >
                        <dt className="text-meta text-ink-secondary">{row.label}</dt>
                        <dd className="min-w-0 text-body-sm break-words">{row.value}</dd>
                    </div>
                ))}
                {children}
            </dl>
            {note && <p className="text-meta text-ink-secondary">{note}</p>}
        </div>
    );
}

/** An extra row of an `AdminRemovalPanel`, such as the listing job. */
export function AdminRemovalRow({
    label,
    children,
}: {
    readonly label: string;
    readonly children: ReactNode;
}) {
    return (
        <div className="grid grid-cols-1 items-baseline gap-0.5 border-t border-line-subtle py-2 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-4">
            <dt className="text-meta text-ink-secondary">{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </div>
    );
}

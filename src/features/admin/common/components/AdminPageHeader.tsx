import type { ReactNode } from "react";
import { ADMIN_RECORD_TITLE_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { PageHeader } from "@/components/common/PageHeader.tsx";

/**
 * A directory page's header: the section name and, where there is one, its create action. A
 * section with several views (Directory, Statistics) passes its switch as `views`, under the title.
 */
export function AdminPageHeader({
    title,
    action,
    views,
}: {
    readonly title: string;
    readonly action?: ReactNode;
    readonly views?: ReactNode;
}) {
    return (
        <PageHeader title={title} action={action} views={views} align="center" className="mb-8" />
    );
}

/** A record page's header: back link, eyebrow, title, actions; facts and notes go below as children. */
export function AdminRecordHeader({
    back,
    eyebrow,
    title,
    titleClassName,
    actions,
    children,
}: {
    readonly back: ReactNode;
    readonly eyebrow?: ReactNode;
    readonly title: ReactNode;
    readonly titleClassName?: string;
    readonly actions?: ReactNode;
    readonly children?: ReactNode;
}) {
    return (
        <header className="mb-10 flex flex-col gap-5 sm:mb-14">
            {back}
            <div className="flex flex-wrap items-end justify-between gap-5">
                <div className="flex min-w-0 max-w-[720px] flex-col gap-3">
                    {eyebrow && (
                        <p
                            className={cn(
                                monoLabelVariants({ size: "legend", className: "text-brass-ink" }),
                                "flex items-center gap-2 text-[11px]",
                            )}
                        >
                            {eyebrow}
                        </p>
                    )}
                    <h1 className={cn(ADMIN_RECORD_TITLE_CLASS, titleClassName)}>{title}</h1>
                </div>
                {actions && (
                    <div className="flex w-full flex-wrap gap-2.5 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
                        {actions}
                    </div>
                )}
            </div>
            {children}
        </header>
    );
}

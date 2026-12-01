import {
    type AnyRouter,
    Link,
    type LinkComponentProps,
    type RegisteredRouter,
} from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils.ts";

/** The serif page title of an app page: 40px on phones, fluid up to 68px. */
export const PAGE_TITLE_CLASS =
    "font-serif text-[40px] leading-[1.04] font-normal tracking-[-0.02em] sm:text-[clamp(40px,4.6vw,68px)] sm:leading-[1.02] [&_em]:italic";

/** The quiet "back" link above a page's header (an arrow and where it goes). */
export const BACK_LINK_CLASS = cn(
    "inline-flex min-h-11 cursor-pointer items-center gap-2 self-start rounded-xs text-sm text-ink-secondary transition-colors hover:text-ink",
    "focus-ring",
);

/**
 * The header of an app page (admin sections, partner dashboard): the serif title, an optional lead,
 * the page's main action, and a view switch under it. `ruled` closes it with a hairline.
 */
export function PageHeader({
    title,
    lead,
    action,
    views,
    ruled = false,
    align = "end",
    className,
}: {
    readonly title: ReactNode;
    readonly lead?: ReactNode;
    readonly action?: ReactNode;
    /** A switch between the section's views (Directory, Statistics), under the title. */
    readonly views?: ReactNode;
    readonly ruled?: boolean;
    /**
     * Where the action sits beside the title: `end` on the title's last line under a lead (partner
     * dashboard), `center` on its middle in the admin directories, which have no lead.
     */
    readonly align?: "end" | "center";
    readonly className?: string;
}) {
    return (
        <header
            className={cn(
                "flex flex-col gap-6",
                ruled && "border-b border-line pb-7 sm:pb-9",
                className,
            )}
        >
            <div
                className={cn(
                    "flex flex-wrap justify-between gap-5 sm:gap-6",
                    align === "center" ? "items-center" : "items-end",
                )}
            >
                <div
                    className={cn(
                        "flex min-w-0 flex-col gap-4",
                        align === "end" && "max-w-[640px]",
                    )}
                >
                    <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
                    {lead && <p className="text-body-sm text-ink-secondary sm:text-body">{lead}</p>}
                </div>
                {action && (
                    <div className="flex w-full sm:w-auto [&>*]:w-full sm:[&>*]:w-auto">
                        {action}
                    </div>
                )}
            </div>
            {views}
        </header>
    );
}

/** A link back to where the page belongs ("Back to the directory"), above its header. */
export function BackLink<
    TRouter extends AnyRouter = RegisteredRouter,
    const TFrom extends string = string,
    const TTo extends string | undefined = undefined,
>({ className, children, ...props }: LinkComponentProps<"a", TRouter, TFrom, TTo>) {
    return (
        <Link {...(props as LinkComponentProps)} className={cn(BACK_LINK_CLASS, className)}>
            <ArrowLeft aria-hidden="true" className="size-[15px]" strokeWidth={1.8} />
            {children as ReactNode}
        </Link>
    );
}

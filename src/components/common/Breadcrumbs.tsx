import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils.ts";

/**
 * A breadcrumb trail: a `nav` landmark named "Breadcrumb" holding an ordered list, one
 * `BreadcrumbItem` per ancestor page and the current page last. The slashes between items come
 * from CSS with empty alt text, so they are not read out. Pass links as children; the current
 * page's link carries `aria-current="page"` (see `breadcrumbLinkClass`).
 */
export function Breadcrumbs({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const { t } = useTranslation();
    return (
        <nav aria-label={t("common.breadcrumb")} className={className}>
            <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0 text-body-sm text-ink-muted">
                {children}
            </ol>
        </nav>
    );
}

export function BreadcrumbItem({ children }: { readonly children: ReactNode }) {
    return (
        <li className="flex items-center gap-2 not-first:before:[content:'/'_/_'']">{children}</li>
    );
}

/**
 * A breadcrumb link: muted and underlined on hover, the current page (`aria-current="page"`) in
 * ink. At least 44px tall, so each is an easy target on touch screens.
 */
export function breadcrumbLinkClass(current = false): string {
    return cn(
        "focus-ring inline-flex min-h-11 items-center",
        current ? "text-ink" : "hover:text-ink hover:underline hover:underline-offset-3",
    );
}

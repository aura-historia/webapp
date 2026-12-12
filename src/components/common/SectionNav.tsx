import { Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentProps, ComponentType, ReactNode, SVGProps } from "react";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn } from "@/lib/utils.ts";

type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;
type NavLinkProps = Omit<ComponentProps<typeof Link>, "className" | "children">;

/**
 * The frame of a sectioned area (admin, partner dashboard): a sticky section rail beside the page
 * from 1024px, the section menu under the header below it.
 */
export function SectionNavLayout({
    menu,
    rail,
    className,
    contentClassName,
    children,
}: {
    readonly menu: ReactNode;
    readonly rail: ReactNode;
    /** The page column's padding. */
    readonly className?: string;
    readonly contentClassName?: string;
    readonly children: ReactNode;
}) {
    return (
        <div className="bg-surface text-ink">
            <div data-sticky-bar className="sticky top-15 z-40 sm:top-16 lg:hidden">
                {menu}
            </div>
            <div
                className={cn(
                    PAGE_COLUMN_CLASS,
                    "grid items-start gap-16 pb-24 sm:pt-14 sm:pb-36 lg:grid-cols-[240px_minmax(0,1fr)]",
                    className,
                )}
            >
                <div className="sticky top-28 hidden lg:block">{rail}</div>
                <div className={cn("flex min-w-0 flex-col", contentClassName)}>{children}</div>
            </div>
        </div>
    );
}

/** A section in the rail: icon and name, raised with an oxblood icon while it is the current one. */
export function SectionNavRailLink({
    icon: Icon,
    label,
    active,
    ...linkProps
}: NavLinkProps & {
    readonly icon: NavIcon;
    readonly label: ReactNode;
    readonly active: boolean;
}) {
    return (
        <Link
            {...linkProps}
            aria-current={active ? "page" : undefined}
            activeProps={{}}
            className={cn(
                "flex min-h-11 items-center gap-3 rounded-md px-3 text-body-sm",
                "focus-ring",
                active
                    ? "bg-surface-raised font-medium text-ink shadow-ring"
                    : "text-ink-secondary hover:bg-surface-sunken hover:text-ink",
            )}
        >
            <Icon
                aria-hidden="true"
                className={cn("size-[17px] shrink-0", active ? "text-oxblood" : "text-ink-muted")}
                strokeWidth={1.7}
            />
            {label}
        </Link>
    );
}

/**
 * The section menu under the header below 1024px: an eyebrow over the current section, opening the
 * list of sections (`SectionNavMenuLink`s, grouped or not).
 */
export function SectionNavMenu({
    label,
    eyebrow,
    activeIcon: ActiveIcon,
    activeLabel,
    contentClassName,
    children,
}: {
    /** The navigation's accessible name. */
    readonly label: string;
    readonly eyebrow: ReactNode;
    readonly activeIcon: NavIcon;
    readonly activeLabel: ReactNode;
    readonly contentClassName?: string;
    readonly children: ReactNode;
}) {
    return (
        <nav
            aria-label={label}
            className="bg-surface px-(--page-gutter) shadow-[inset_0_-1px_0_var(--line-subtle)]"
        >
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                    className={cn(
                        "group flex h-16 w-full cursor-pointer items-center gap-3 text-left",
                        "focus-ring",
                    )}
                >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="font-mono text-legend text-brass-ink uppercase">
                            {eyebrow}
                        </span>
                        <span className="flex min-w-0 items-center gap-2 text-body font-medium text-ink">
                            <ActiveIcon
                                aria-hidden="true"
                                className="size-[17px] shrink-0 text-oxblood"
                                strokeWidth={1.7}
                            />
                            <span className="truncate">{activeLabel}</span>
                        </span>
                    </span>
                    <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 text-ink-secondary transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                        strokeWidth={1.8}
                    />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="start"
                    sideOffset={0}
                    className={cn(
                        "w-[calc(var(--radix-dropdown-menu-trigger-width)+8px)] -translate-x-1 rounded-lg p-1.5",
                        contentClassName,
                    )}
                >
                    {children}
                </DropdownMenuContent>
            </DropdownMenu>
        </nav>
    );
}

/** A section in the menu: icon, name and, for the current one, a check. */
export function SectionNavMenuLink({
    icon: Icon,
    label,
    active,
    className,
    ...linkProps
}: NavLinkProps & {
    readonly icon: NavIcon;
    readonly label: ReactNode;
    readonly active: boolean;
    readonly className?: string;
}) {
    return (
        <DropdownMenuItem asChild>
            <Link
                {...linkProps}
                aria-current={active ? "page" : undefined}
                activeProps={{}}
                className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-3 text-body focus:bg-surface-sunken data-highlighted:bg-surface-sunken",
                    active ? "bg-surface-sunken font-medium text-ink" : "text-ink-secondary",
                    className,
                )}
            >
                <Icon
                    aria-hidden="true"
                    className={cn(
                        "size-[17px] shrink-0",
                        active ? "text-oxblood" : "text-ink-muted",
                    )}
                    strokeWidth={1.7}
                />
                <span className="flex-1">{label}</span>
                {active && (
                    <Check
                        aria-hidden="true"
                        className="size-[15px] text-oxblood"
                        strokeWidth={2.2}
                    />
                )}
            </Link>
        </DropdownMenuItem>
    );
}

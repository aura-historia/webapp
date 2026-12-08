import { Link } from "@tanstack/react-router";
import { ChartColumn, List, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils.ts";

export type AdminViewSection = "users" | "saved-searches" | "listing-sources" | "product-listings";
export type AdminSectionView = "directory" | "statistics";

type ViewRoute =
    | "/$lng/admin/users"
    | "/$lng/admin/users/statistics"
    | "/$lng/admin/saved-searches"
    | "/$lng/admin/saved-searches/statistics"
    | "/$lng/admin/listing-sources"
    | "/$lng/admin/listing-sources/statistics"
    | "/$lng/admin/product-listings"
    | "/$lng/admin/product-listings/statistics";

const SECTIONS: Record<
    AdminViewSection,
    { readonly labelKey: string; readonly routes: Record<AdminSectionView, ViewRoute> }
> = {
    users: {
        labelKey: "adminNavigation.items.users",
        routes: { directory: "/$lng/admin/users", statistics: "/$lng/admin/users/statistics" },
    },
    "saved-searches": {
        labelKey: "adminNavigation.items.savedSearches",
        routes: {
            directory: "/$lng/admin/saved-searches",
            statistics: "/$lng/admin/saved-searches/statistics",
        },
    },
    "listing-sources": {
        labelKey: "adminNavigation.items.listingSources",
        routes: {
            directory: "/$lng/admin/listing-sources",
            statistics: "/$lng/admin/listing-sources/statistics",
        },
    },
    "product-listings": {
        labelKey: "adminNavigation.items.productListings",
        routes: {
            directory: "/$lng/admin/product-listings",
            statistics: "/$lng/admin/product-listings/statistics",
        },
    },
};

const VIEWS: readonly { readonly view: AdminSectionView; readonly icon: LucideIcon }[] = [
    { view: "directory", icon: List },
    { view: "statistics", icon: ChartColumn },
];

/**
 * Switches a section between its directory and its statistics (board "Admin · Section views").
 * Each view is its own route; the current one is raised on a hairline ring like the rail's
 * active item. Full width with equal halves on phones.
 */
export function AdminSectionViews({
    section,
    current,
    language,
}: {
    readonly section: AdminViewSection;
    readonly current: AdminSectionView;
    readonly language: string;
}) {
    const { t } = useTranslation();
    const { labelKey, routes } = SECTIONS[section];
    return (
        <nav aria-label={t("adminStatistics.views.label", { section: t(labelKey) })}>
            <ul className="flex w-full gap-1 rounded-pill bg-surface-sunken p-1 sm:inline-flex sm:w-auto">
                {VIEWS.map(({ view, icon: Icon }) => {
                    const active = view === current;
                    return (
                        <li key={view} className="flex-1 sm:flex-none">
                            <Link
                                to={routes[view]}
                                params={{ lng: language }}
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                    "flex h-11 items-center justify-center gap-2 rounded-pill px-4 text-body-sm sm:h-10",
                                    active
                                        ? "bg-surface-raised font-medium text-ink shadow-ring"
                                        : "text-ink-secondary hover:text-ink",
                                    "focus-ring",
                                )}
                            >
                                <Icon
                                    aria-hidden="true"
                                    className={cn(
                                        "size-[15px] shrink-0",
                                        active ? "text-oxblood" : "text-ink-muted",
                                    )}
                                    strokeWidth={1.8}
                                />
                                {t(`adminStatistics.views.${view}`)}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

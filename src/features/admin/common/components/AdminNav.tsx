import { useRouterState } from "@tanstack/react-router";
import {
    BellRing,
    Bookmark,
    Building2,
    FileText,
    Flag,
    Gavel,
    Handshake,
    KeyRound,
    LayoutGrid,
    Package,
    Store,
    Users,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";
import { DropdownMenuGroup, DropdownMenuLabel } from "@/components/ui/dropdown-menu.tsx";
import {
    SectionNavMenu,
    SectionNavMenuLink,
    SectionNavRailLink,
} from "@/components/common/SectionNav.tsx";

export type AdminSectionRoute =
    | "/$lng/admin/overview"
    | "/$lng/admin/users"
    | "/$lng/admin/saved-searches"
    | "/$lng/admin/watchlist"
    | "/$lng/admin/partnership-applications"
    | "/$lng/admin/partnerships"
    | "/$lng/admin/parties"
    | "/$lng/admin/listing-sources"
    | "/$lng/admin/auctions"
    | "/$lng/admin/product-listings"
    | "/$lng/admin/content-notices"
    | "/$lng/admin/oauth-clients";

type AdminNavItem = {
    readonly to: AdminSectionRoute;
    readonly labelKey: string;
    readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
};

type AdminNavGroup = {
    readonly id: string;
    readonly labelKey: string;
    readonly items: readonly AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
    {
        id: "general",
        labelKey: "adminNavigation.groups.general",
        items: [
            {
                to: "/$lng/admin/overview",
                labelKey: "adminNavigation.items.overview",
                icon: LayoutGrid,
            },
            { to: "/$lng/admin/users", labelKey: "adminNavigation.items.users", icon: Users },
        ],
    },
    {
        id: "activity",
        labelKey: "adminNavigation.groups.activity",
        items: [
            {
                to: "/$lng/admin/saved-searches",
                labelKey: "adminNavigation.items.savedSearches",
                icon: BellRing,
            },
            {
                to: "/$lng/admin/watchlist",
                labelKey: "adminNavigation.items.watchlist",
                icon: Bookmark,
            },
        ],
    },
    {
        id: "partners",
        labelKey: "adminNavigation.groups.partners",
        items: [
            {
                to: "/$lng/admin/partnership-applications",
                labelKey: "adminNavigation.items.applications",
                icon: FileText,
            },
            {
                to: "/$lng/admin/partnerships",
                labelKey: "adminNavigation.items.partnerships",
                icon: Handshake,
            },
            {
                to: "/$lng/admin/parties",
                labelKey: "adminNavigation.items.organizations",
                icon: Building2,
            },
        ],
    },
    {
        id: "catalogue",
        labelKey: "adminNavigation.groups.catalogue",
        items: [
            {
                to: "/$lng/admin/listing-sources",
                labelKey: "adminNavigation.items.listingSources",
                icon: Store,
            },
            { to: "/$lng/admin/auctions", labelKey: "adminNavigation.items.auctions", icon: Gavel },
            {
                to: "/$lng/admin/product-listings",
                labelKey: "adminNavigation.items.productListings",
                icon: Package,
            },
        ],
    },
    {
        id: "moderation",
        labelKey: "adminNavigation.groups.moderation",
        items: [
            {
                to: "/$lng/admin/content-notices",
                labelKey: "adminNavigation.items.contentNotices",
                icon: Flag,
            },
        ],
    },
    {
        id: "integrations",
        labelKey: "adminNavigation.groups.integrations",
        items: [
            {
                to: "/$lng/admin/oauth-clients",
                labelKey: "adminNavigation.items.oauthClients",
                icon: KeyRound,
            },
        ],
    },
];

const ALL_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) => group.items.map((item) => ({ item, group })));

/** The section whose path is the current path or a parent of it (detail pages keep their section). */
function useActiveItem() {
    const pathname = useRouterState({ select: (state) => state.location.pathname });
    const lng = pathname.split("/")[1] ?? "";
    const normalized = pathname.replace(/\/$/, "");
    return (
        ALL_ITEMS.find(({ item }) => {
            const path = item.to.replace("$lng", lng);
            return normalized === path || normalized.startsWith(`${path}/`);
        }) ?? ALL_ITEMS[0]
    );
}

/** The sticky section rail beside the admin pages, from 1024px (board "Admin · Section navigation"). */
export function AdminNavRail() {
    const { t } = useTranslation();
    const active = useActiveItem();

    return (
        <nav aria-label={t("adminNavigation.label")} className="flex w-60 flex-col gap-6">
            <p className="px-3 font-mono text-legend text-brass-ink uppercase">
                {t("adminNavigation.title")}
            </p>
            {ADMIN_NAV_GROUPS.map((group) => (
                <div key={group.id} className="flex flex-col gap-1.5">
                    <p
                        id={`admin-nav-${group.id}`}
                        className="px-3 font-mono text-legend text-ink-muted uppercase"
                    >
                        {t(group.labelKey)}
                    </p>
                    <ul aria-labelledby={`admin-nav-${group.id}`} className="flex flex-col gap-0.5">
                        {group.items.map((item) => (
                            <li key={item.to}>
                                <SectionNavRailLink
                                    to={item.to}
                                    params={true}
                                    from="/$lng"
                                    icon={item.icon}
                                    label={t(item.labelKey)}
                                    active={item === active.item}
                                />
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

/** The section menu under the header below 1024px: names the group and the current section. */
export function AdminNavMenu() {
    const { t } = useTranslation();
    const active = useActiveItem();

    return (
        <SectionNavMenu
            label={t("adminNavigation.label")}
            eyebrow={`${t("adminNavigation.title")} · ${t(active.group.labelKey)}`}
            activeIcon={active.item.icon}
            activeLabel={t(active.item.labelKey)}
            contentClassName="max-h-[calc(100dvh-8rem)] overflow-y-auto"
        >
            {ADMIN_NAV_GROUPS.map((group) => (
                <DropdownMenuGroup key={group.id}>
                    <DropdownMenuLabel className="px-3 pt-2 pb-1 font-mono text-legend font-normal text-ink-muted uppercase">
                        {t(group.labelKey)}
                    </DropdownMenuLabel>
                    {group.items.map((item) => (
                        <SectionNavMenuLink
                            key={item.to}
                            to={item.to}
                            params={true}
                            from="/$lng"
                            icon={item.icon}
                            label={t(item.labelKey)}
                            active={item === active.item}
                            className="min-h-[46px]"
                        />
                    ))}
                </DropdownMenuGroup>
            ))}
        </SectionNavMenu>
    );
}

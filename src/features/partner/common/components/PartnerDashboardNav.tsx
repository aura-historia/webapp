import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowRight, FileText, KeyRound, LayoutGrid, MapPin, Store } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";
import {
    SectionNavMenu,
    SectionNavMenuLink,
    SectionNavRailLink,
} from "@/components/common/SectionNav.tsx";
import { cn } from "@/lib/utils.ts";

type SectionPath =
    | "/$lng/partners"
    | "/$lng/partners/applications"
    | "/$lng/partners/shop-access"
    | "/$lng/partners/locations"
    | "/$lng/partners/access-tokens";

type Section = {
    readonly to: SectionPath;
    readonly labelKey: string;
    readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
    /** The overview is active only on its own path; the others also on deeper paths. */
    readonly exact?: boolean;
};

const SECTIONS: readonly Section[] = [
    {
        to: "/$lng/partners",
        labelKey: "partnerDashboard.nav.overview",
        icon: LayoutGrid,
        exact: true,
    },
    {
        to: "/$lng/partners/applications",
        labelKey: "partnerDashboard.nav.applications",
        icon: FileText,
    },
    {
        to: "/$lng/partners/shop-access",
        labelKey: "partnerDashboard.nav.providers",
        icon: Store,
    },
    {
        to: "/$lng/partners/locations",
        labelKey: "partnerDashboard.nav.locations",
        icon: MapPin,
    },
    {
        to: "/$lng/partners/access-tokens",
        labelKey: "partnerDashboard.nav.accessTokens",
        icon: KeyRound,
    },
];

const GUIDES = [
    {
        to: "/$lng/partner-program/custom-integration",
        labelKey: "partnerDashboard.nav.customIntegration",
    },
    { to: "/$lng/partner-program", labelKey: "partnerDashboard.nav.partnerProgram" },
] as const;

function useActiveSection(): Section {
    const pathname = useRouterState({ select: (state) => state.location.pathname });
    const lng = pathname.split("/")[1] ?? "";
    const normalized = pathname.replace(/\/$/, "");
    const active = [...SECTIONS].reverse().find((section) => {
        const path = section.to.replace("$lng", lng);
        return section.exact
            ? normalized === path
            : normalized === path || normalized.startsWith(`${path}/`);
    });
    return active ?? SECTIONS[0];
}

/** The sticky section rail beside the dashboard pages, from 1024px (board "Section navigation"). */
export function PartnerDashboardRail() {
    const { t } = useTranslation();
    const active = useActiveSection();

    return (
        <nav aria-label={t("partnerDashboard.navLabel")} className="flex w-60 flex-col gap-7">
            <div className="flex flex-col gap-3">
                <p className="px-3 font-mono text-legend text-brass-ink uppercase">
                    {t("partnerDashboard.navLabel")}
                </p>
                <ul className="flex flex-col gap-1">
                    {SECTIONS.map((section) => (
                        <li key={section.to}>
                            <SectionNavRailLink
                                to={section.to}
                                params={true}
                                from="/$lng"
                                activeOptions={{ exact: section.exact ?? false }}
                                icon={section.icon}
                                label={t(section.labelKey)}
                                active={section === active}
                            />
                        </li>
                    ))}
                </ul>
            </div>
            <div className="flex flex-col gap-2 border-t border-line pt-5">
                <p className="px-3 font-mono text-legend text-ink-muted uppercase">
                    {t("partnerDashboard.nav.guides")}
                </p>
                <ul className="flex flex-col">
                    {GUIDES.map((guide) => (
                        <li key={guide.to}>
                            <Link
                                to={guide.to}
                                params={true}
                                from="/$lng"
                                className={cn(
                                    "flex min-h-10 items-center justify-between gap-2 px-3 text-meta text-ink-secondary hover:text-ink",
                                    "focus-ring",
                                )}
                            >
                                {t(guide.labelKey)}
                                <ArrowRight
                                    aria-hidden="true"
                                    className="size-[13px]"
                                    strokeWidth={1.8}
                                />
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </nav>
    );
}

/** The section menu under the header below 1024px: names the dashboard and the current section. */
export function PartnerDashboardMenu() {
    const { t } = useTranslation();
    const active = useActiveSection();

    return (
        <SectionNavMenu
            label={t("partnerDashboard.navLabel")}
            eyebrow={t("partnerDashboard.navLabel")}
            activeIcon={active.icon}
            activeLabel={t(active.labelKey)}
        >
            {SECTIONS.map((section) => (
                <SectionNavMenuLink
                    key={section.to}
                    to={section.to}
                    params={true}
                    from="/$lng"
                    activeOptions={{ exact: section.exact ?? false }}
                    icon={section.icon}
                    label={t(section.labelKey)}
                    active={section === active}
                />
            ))}
        </SectionNavMenu>
    );
}

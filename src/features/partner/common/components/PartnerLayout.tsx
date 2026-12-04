import type { ReactNode } from "react";
import { SectionNavLayout } from "@/components/common/SectionNav.tsx";
import {
    PartnerDashboardMenu,
    PartnerDashboardRail,
} from "@/features/partner/common/components/PartnerDashboardNav.tsx";

/** The dashboard frame: a section rail beside the page from 1024px, a section menu above it below. */
export function PartnerLayout({ children }: { readonly children: ReactNode }) {
    return (
        <SectionNavLayout
            menu={<PartnerDashboardMenu />}
            rail={<PartnerDashboardRail />}
            className="pt-8"
            contentClassName="gap-10 sm:gap-14"
        >
            {children}
        </SectionNavLayout>
    );
}

import type { ReactNode } from "react";
import { SectionNavLayout } from "@/components/common/SectionNav.tsx";
import { AdminNavMenu, AdminNavRail } from "@/features/admin/common/components/AdminNav.tsx";

/** The admin frame: a grouped section rail beside the page from 1024px, a section menu above it below. */
export function AdminLayout({ children }: { readonly children: ReactNode }) {
    return (
        <SectionNavLayout menu={<AdminNavMenu />} rail={<AdminNavRail />} className="pt-7">
            {children}
        </SectionNavLayout>
    );
}

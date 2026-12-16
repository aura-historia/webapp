import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import { AdminSectionViews } from "../AdminSectionViews.tsx";

vi.mock("@tanstack/react-router", () => ({
    Link: ({
        children,
        to,
        params,
        ...props
    }: {
        children: ReactNode;
        to: string;
        params?: { lng?: string };
        "aria-current"?: "page";
        className?: string;
    }) => (
        <a href={to.replace("$lng", params?.lng ?? "")} {...props}>
            {children}
        </a>
    ),
}));

const t = (key: string, options: Record<string, unknown> = {}) => testI18n.t(key, options);

describe("AdminSectionViews", () => {
    it.each([
        ["users", "/en/admin/users", "/en/admin/users/statistics"],
        ["saved-searches", "/en/admin/saved-searches", "/en/admin/saved-searches/statistics"],
        ["listing-sources", "/en/admin/listing-sources", "/en/admin/listing-sources/statistics"],
        ["product-listings", "/en/admin/product-listings", "/en/admin/product-listings/statistics"],
    ] as const)("links the %s directory and statistics", (section, directory, statistics) => {
        render(<AdminSectionViews section={section} current="statistics" language="en" />);

        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.directory") }),
        ).toHaveAttribute("href", directory);
        const current = screen.getByRole("link", { name: t("adminStatistics.views.statistics") });
        expect(current).toHaveAttribute("href", statistics);
        expect(current).toHaveAttribute("aria-current", "page");
    });
});

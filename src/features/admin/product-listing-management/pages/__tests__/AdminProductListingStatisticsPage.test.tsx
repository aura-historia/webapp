import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import { mapToAdminProductListingOverview } from "@/data/internal/admin/AdminProductListingOverview.ts";
import {
    contentFixture,
    productListingOverviewFixture,
} from "@/data/internal/admin/__tests__/adminStatisticsFixtures.ts";
import { AdminStatisticsRequestError } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { AdminProductListingStatisticsPage } from "../AdminProductListingStatisticsPage.tsx";

const api = vi.hoisted(() => ({ useAdminProductListingOverview: vi.fn() }));
vi.mock("../../api/useAdminProductListingOverview.ts", () => ({
    useAdminProductListingOverview: api.useAdminProductListingOverview,
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({
        children,
        to,
        params,
        className,
        "aria-current": ariaCurrent,
    }: {
        readonly children: ReactNode;
        readonly to: string;
        readonly params: { lng: string };
        readonly className?: string;
        readonly "aria-current"?: "page";
    }) => (
        <a href={to.replace("$lng", params.lng)} className={className} aria-current={ariaCurrent}>
            {children}
        </a>
    ),
}));

const t = testI18n.t.bind(testI18n);

function renderWith(state: { data?: unknown; error?: unknown; refetch?: () => void }) {
    api.useAdminProductListingOverview.mockReturnValue({
        data: undefined,
        error: null,
        refetch: vi.fn(),
        ...state,
    });
    return render(
        <AdminProductListingStatisticsPage
            language="en"
            historySearch={{}}
            onHistorySearchChange={vi.fn()}
        />,
    );
}

function region(titleKey: string) {
    return screen.getByRole("region", { name: t(titleKey) });
}

function rowText(container: HTMLElement, label: string) {
    return within(container).getByText(label).closest("li, div")?.textContent;
}

describe("AdminProductListingStatisticsPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("labels live, exact content figures and links back to the directory", () => {
        renderWith({ data: mapToAdminProductListingOverview(productListingOverviewFixture) });
        const content = region("adminStatistics.productListings.content");

        expect(within(content).getByText(t("adminStatistics.live"))).toBeTruthy();
        expect(
            within(content).getByText(
                t("adminStatistics.productListings.exact", { count: 2051770, value: "2,051,770" }),
            ),
        ).toBeTruthy();
        expect(screen.queryByText(t("adminStatistics.productListings.sampleNote"))).toBeNull();
        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.directory") }),
        ).toHaveAttribute("href", "/en/admin/product-listings");
        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.statistics") }),
        ).toHaveAttribute("aria-current", "page");
    });

    it("shows coverage, asking-price kinds and the length distribution", () => {
        renderWith({ data: mapToAdminProductListingOverview(productListingOverviewFixture) });

        const coverage = region("adminStatistics.productListings.coverage");
        expect(
            rowText(coverage, t("adminStatistics.productListings.coverageKeys.description")),
        ).toContain("87.4%");
        const price = region("adminStatistics.productListings.price");
        expect(rowText(price, t("adminStatistics.productListings.priceKinds.onRequest"))).toContain(
            "18.4%",
        );

        const table = screen.getByRole("table", {
            name: t("adminStatistics.productListings.lengths"),
        });
        const description = within(table).getByRole("row", {
            name: new RegExp(
                t("adminStatistics.productListings.distributionRows.descriptionLength"),
            ),
        });
        expect(
            within(description)
                .getAllByRole("cell")
                .map((cell) => cell.textContent),
        ).toEqual(["842.7", "96", "512", "2,140"]); // the glyph column is hidden like its header
    });

    it("labels the catalogue counts exact or estimated by the measurement", () => {
        const exact = renderWith({
            data: mapToAdminProductListingOverview(productListingOverviewFixture),
        });
        const catalogue = region("adminStatistics.productListings.catalogue");
        expect(within(catalogue).getByText(t("adminStatistics.live"))).toBeTruthy();
        expect(
            within(catalogue).getByText(t("adminStatistics.productListings.exactCounts")),
        ).toBeTruthy();
        expect(screen.queryByText(t("adminStatistics.productListings.estimatedNote"))).toBeNull();
        exact.unmount();

        // Counts turn into estimates at the size where the content switches to a sample.
        renderWith({
            data: mapToAdminProductListingOverview({
                ...productListingOverviewFixture,
                measurement: "SAMPLE",
            }),
        });
        expect(
            within(region("adminStatistics.productListings.catalogue")).getByText(
                t("adminStatistics.productListings.estimated"),
            ),
        ).toBeTruthy();
        expect(screen.getByText(t("adminStatistics.productListings.estimatedNote"))).toBeTruthy();
    });

    it("shows the catalogue counts and availability shares by scope", () => {
        renderWith({ data: mapToAdminProductListingOverview(productListingOverviewFixture) });
        const catalogue = region("adminStatistics.productListings.catalogue");
        expect(within(catalogue).getByText("2,184,305")).toBeTruthy();
        const active = screen.getByRole("list", {
            name: t("adminStatistics.productListings.activeAvailability"),
        });
        expect(within(active).getAllByRole("listitem").at(-1)).toHaveTextContent(
            t("adminOverview.productListings.activeWithoutAvailability"),
        );
        expect(rowText(active, t("adminOverview.productListings.availability.soldOut"))).toContain(
            "231,877",
        );

        const shares = region("adminStatistics.productListings.byAvailability");
        expect(
            rowText(shares, t("adminOverview.productListings.availability.available")),
        ).toContain("53.9%");
    });

    it("says when the figures come from a sample", () => {
        renderWith({
            data: mapToAdminProductListingOverview({
                ...productListingOverviewFixture,
                measurement: "SAMPLE",
                all: contentFixture(10012),
            }),
        });

        expect(
            screen.getByText(
                t("adminStatistics.productListings.sample", { count: 10012, value: "10,012" }),
            ),
        ).toBeTruthy();
        expect(screen.getByText(t("adminStatistics.productListings.sampleNote"))).toBeTruthy();
    });

    it("switches by source type and says when a type measured no listings", async () => {
        const user = userEvent.setup();
        renderWith({ data: mapToAdminProductListingOverview(productListingOverviewFixture) });
        const group = screen.getByRole("group", { name: t("adminStatistics.sourceType") });

        await user.click(
            within(group).getByRole("button", { name: t("adminStatistics.scopes.marketplace") }),
        );
        expect(
            rowText(
                region("adminStatistics.productListings.coverage"),
                t("adminStatistics.productListings.coverageKeys.description"),
            ),
        ).toContain("78.6%");

        await user.click(
            within(group).getByRole("button", {
                name: t("adminStatistics.scopes.auctionPlatform"),
            }),
        );
        expect(
            screen.getByText(t("adminStatistics.productListings.empty.auctionPlatform")),
        ).toBeTruthy();
        expect(
            screen.queryByRole("region", { name: t("adminStatistics.productListings.coverage") }),
        ).toBeNull();
    });

    it("keeps earlier figures with an out-of-date line when a refresh fails", () => {
        renderWith({
            data: mapToAdminProductListingOverview(productListingOverviewFixture),
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.unavailable"), 503),
        });

        expect(screen.getByRole("alert")).toHaveTextContent(t("adminStatistics.errors.outOfDate"));
        expect(region("adminStatistics.productListings.coverage")).toBeTruthy();
    });

    it("drops earlier figures once access is gone", () => {
        renderWith({
            data: mapToAdminProductListingOverview(productListingOverviewFixture),
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.forbidden"), 403),
        });

        expect(screen.getByRole("alert")).toHaveTextContent(t("adminStatistics.errors.forbidden"));
        expect(
            screen.queryByRole("region", { name: t("adminStatistics.productListings.coverage") }),
        ).toBeNull();
    });

    it("shows a loading state and a retryable error", async () => {
        const user = userEvent.setup();
        const loading = renderWith({});
        expect(screen.getByText(t("adminStatistics.productListings.loading"))).toBeTruthy();
        loading.unmount();

        const refetch = vi.fn();
        renderWith({
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.requestFailed"), 500),
            refetch,
        });
        expect(screen.getByRole("alert")).toHaveTextContent(
            t("adminStatistics.errors.requestFailed"),
        );
        await user.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalled();
    });
});

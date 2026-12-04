import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import { mapToAdminListingSourceOverview } from "@/data/internal/admin/AdminListingSourceOverview.ts";
import { listingSourceOverviewFixture } from "@/data/internal/admin/__tests__/adminStatisticsFixtures.ts";
import { AdminStatisticsRequestError } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { AdminListingSourceStatisticsPage } from "../AdminListingSourceStatisticsPage.tsx";

const api = vi.hoisted(() => ({ useAdminListingSourceOverview: vi.fn() }));
vi.mock("../../api/useAdminListingSourceOverview.ts", () => ({
    useAdminListingSourceOverview: api.useAdminListingSourceOverview,
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({
        children,
        to,
        params,
        search,
        className,
        "aria-current": ariaCurrent,
    }: {
        readonly children: ReactNode;
        readonly to: string;
        readonly params: { lng: string };
        readonly search?: Record<string, string>;
        readonly className?: string;
        readonly "aria-current"?: "page";
    }) => {
        const query = search ? `?${new URLSearchParams(search).toString()}` : "";
        return (
            <a
                href={`${to.replace("$lng", params.lng)}${query}`}
                className={className}
                aria-current={ariaCurrent}
            >
                {children}
            </a>
        );
    },
}));

const t = testI18n.t.bind(testI18n);
const overview = mapToAdminListingSourceOverview(listingSourceOverviewFixture);
const asOf = Date.parse("2026-11-29T08:14:00Z");

function renderWith(state: { data?: unknown; error?: unknown; refetch?: () => void }) {
    api.useAdminListingSourceOverview.mockReturnValue({
        data: undefined,
        error: null,
        refetch: vi.fn(),
        ...state,
    });
    return render(
        <AdminListingSourceStatisticsPage
            language="en"
            historySearch={{}}
            onHistorySearchChange={vi.fn()}
        />,
    );
}

function block(titleKey: string) {
    return screen.getByRole("region", { name: t(titleKey) });
}

function panel(titleKey: string) {
    return screen.getByRole("region", { name: t(titleKey) });
}

describe("AdminListingSourceStatisticsPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(Date, "now").mockReturnValue(asOf + 2 * 60 * 60 * 1000);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("keeps the section title and switches back to the directory", () => {
        renderWith({ data: overview });

        expect(
            screen.getByRole("heading", { level: 1, name: t("adminListingSources.heading") }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.statistics") }),
        ).toHaveAttribute("aria-current", "page");
        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.directory") }),
        ).toHaveAttribute("href", "/en/admin/listing-sources");
    });

    it("shows the live source counts with links into the filtered directory", () => {
        renderWith({ data: overview });
        const sources = block("adminStatistics.listingSources.sources");

        expect(within(sources).getByText(t("adminStatistics.live"))).toBeTruthy();
        const dealers = within(sources).getByRole("link", {
            name: new RegExp(t("adminStatistics.scopes.dealer")),
        });
        expect(dealers).toHaveAttribute(
            "href",
            expect.stringContaining("listingSourceType=DEALER"),
        );
        expect(within(dealers).getByText("1,412")).toBeTruthy();
        expect(within(dealers).getByText("73.3%")).toBeTruthy();

        const germany = within(sources).getByRole("link", { name: /Germany/ });
        expect(germany).toHaveAttribute("href", expect.stringContaining("country=DE"));
        expect(within(sources).getByRole("link", { name: /SHOPIFY/ })).toHaveAttribute(
            "href",
            expect.stringContaining("platformTechnology=SHOPIFY"),
        );
        // A "Without …" row has no directory filter, so it is not a link.
        expect(
            within(sources).queryByRole("link", {
                name: new RegExp(t("adminStatistics.listingSources.withoutCountry")),
            }),
        ).toBeNull();
        expect(
            within(sources).getByText(t("adminStatistics.listingSources.withoutCountry")),
        ).toBeTruthy();
    });

    it("counts sources per ingestion method, with links into the filtered directory", () => {
        renderWith({ data: overview });
        const methods = panel("adminStatistics.listingSources.byMethod");

        const shopify = within(methods).getByRole("link", {
            name: new RegExp(t("adminStatistics.listingSources.methods.shopify")),
        });
        expect(shopify).toHaveAttribute("href", expect.stringContaining("ingestionMethod=SHOPIFY"));
        expect(within(shopify).getByText("142")).toBeTruthy();
        // A source can have several methods; the note says the rows overlap.
        expect(
            within(methods).getByText(t("adminStatistics.listingSources.methodNote")),
        ).toBeTruthy();
        expect(
            within(methods).queryByRole("link", {
                name: new RegExp(t("adminStatistics.listingSources.withoutMethod")),
            }),
        ).toBeNull();
        expect(
            within(methods).getByText(t("adminStatistics.listingSources.withoutMethod")),
        ).toBeTruthy();
    });

    it("shows eight countries until all are asked for", async () => {
        const user = userEvent.setup();
        renderWith({ data: overview });
        const countries = panel("adminStatistics.listingSources.byCountry");

        expect(within(countries).queryByText("Belgium")).toBeNull();
        const toggle = within(countries).getByRole("button", {
            name: t("adminStatistics.listingSources.showAllCountries", { count: 9 }),
        });
        expect(toggle).toHaveAttribute("aria-expanded", "false");

        await user.click(toggle);

        expect(within(countries).getByText("Belgium")).toBeTruthy();
        expect(toggle).toHaveAttribute("aria-expanded", "true");
        expect(toggle).toHaveTextContent(t("adminStatistics.listingSources.showFewer"));
    });

    it("labels the stored calculation with its time and age", () => {
        renderWith({ data: overview });
        const listings = block("adminStatistics.listingSources.listings");

        const tag = within(listings).getByTitle(t("adminStatistics.calculatedHint"));
        expect(tag).toHaveTextContent(/Nov 29, 2026/);
        expect(tag).toHaveTextContent(/2 hr\. ago/);
        expect(within(listings).queryByText(t("adminStatistics.stale"))).toBeNull();

        const presence = panel("adminStatistics.listingSources.presence");
        expect(within(presence).getByText("1,688")).toBeTruthy();
        expect(
            within(presence).getByText(
                t("adminStatistics.listingSources.sourceCount", {
                    count: 1927,
                    value: "1,927",
                }),
            ),
        ).toBeTruthy();
        const table = within(listings).getByRole("table", {
            name: t("adminStatistics.listingSources.perSource"),
        });
        const total = within(table).getByRole("row", {
            name: new RegExp(t("adminStatistics.listingSources.perSourceRows.total")),
        });
        expect(
            within(total)
                .getAllByRole("cell")
                .map((cell) => cell.textContent),
        ).toEqual(["130.5", "31.5", "288", "9,640"]);
    });

    it("flags a calculation only once it is older than twelve hours", () => {
        vi.spyOn(Date, "now").mockReturnValue(asOf + 12 * 60 * 60 * 1000);
        const atLimit = renderWith({ data: overview });
        expect(screen.queryByText(t("adminStatistics.stale"))).toBeNull();
        atLimit.unmount();

        vi.spyOn(Date, "now").mockReturnValue(asOf + 14 * 60 * 60 * 1000);
        renderWith({ data: overview });

        expect(screen.getByText(t("adminStatistics.stale"))).toBeTruthy();
        expect(screen.getByTitle(t("adminStatistics.calculatedHint"))).toHaveTextContent(
            /14 hr\. ago/,
        );
    });

    it("keeps earlier figures with an out-of-date line when a refresh fails", () => {
        renderWith({
            data: overview,
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.requestFailed"), 500),
        });

        expect(screen.getByRole("alert")).toHaveTextContent(t("adminStatistics.errors.outOfDate"));
        expect(block("adminStatistics.listingSources.sources")).toBeTruthy();
    });

    it("switches the stored figures by source type and says when a type has no sources", async () => {
        const user = userEvent.setup();
        renderWith({ data: overview });
        const listings = block("adminStatistics.listingSources.listings");
        const group = within(listings).getByRole("group", {
            name: t("adminStatistics.sourceType"),
        });

        await user.click(
            within(group).getByRole("button", {
                name: new RegExp(t("adminStatistics.scopes.dealer")),
            }),
        );

        expect(
            within(group).getByRole("button", {
                name: new RegExp(t("adminStatistics.scopes.dealer")),
            }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            within(panel("adminStatistics.listingSources.presence")).getByText("1,248"),
        ).toBeTruthy();

        await user.click(
            within(group).getByRole("button", {
                name: new RegExp(t("adminStatistics.scopes.auctionPlatform")),
            }),
        );

        expect(
            within(listings).getByText(t("adminStatistics.listingSources.empty.auctionPlatform")),
        ).toBeTruthy();
        expect(
            screen.queryByRole("region", { name: t("adminStatistics.listingSources.presence") }),
        ).toBeNull();
    });

    it("says the calculation is not stored yet and still shows the live counts", () => {
        const { listingStatistics: _absent, ...withoutCalculation } = listingSourceOverviewFixture;
        renderWith({ data: mapToAdminListingSourceOverview(withoutCalculation) });

        expect(screen.getByText(t("adminStatistics.listingSources.notCalculated"))).toBeTruthy();
        expect(screen.queryByTitle(t("adminStatistics.calculatedHint"))).toBeNull();
        expect(block("adminStatistics.listingSources.sources")).toBeTruthy();
    });

    it("shows a loading state, then errors with Try again unless access is gone", async () => {
        const user = userEvent.setup();
        const loading = renderWith({});
        expect(screen.getByText(t("adminStatistics.listingSources.loading"))).toBeTruthy();
        loading.unmount();

        const refetch = vi.fn();
        const failed = renderWith({
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.unavailable"), 503),
            refetch,
        });
        expect(screen.getByRole("alert")).toHaveTextContent(
            t("adminStatistics.errors.unavailable"),
        );
        await user.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalled();
        failed.unmount();

        renderWith({
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.forbidden"), 403),
        });
        expect(screen.getByRole("alert")).toHaveTextContent(t("adminStatistics.errors.forbidden"));
        expect(screen.queryByRole("button", { name: t("adminCommon.retry") })).toBeNull();
    });
});

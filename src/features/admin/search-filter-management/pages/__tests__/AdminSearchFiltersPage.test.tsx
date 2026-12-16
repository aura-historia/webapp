import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";
import testI18n from "@/i18n/i18nForTests";
import { chooseSelectOption } from "@/test/utils.tsx";
import { AdminSearchFilterRequestError } from "../../api/useAdminSearchFilters.ts";
import { AdminSearchFiltersPage } from "../AdminSearchFiltersPage.tsx";

const mocks = vi.hoisted(() => ({ list: vi.fn(), dialog: vi.fn() }));
vi.mock("../../api/useAdminSearchFilters.ts", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../api/useAdminSearchFilters.ts")>()),
    useAdminSearchFilters: mocks.list,
}));
vi.mock("../../components/AdminSearchFilterDialog.tsx", () => ({
    AdminSearchFilterDialog: (props: { searchFilterId?: string; summary?: unknown }) => {
        mocks.dialog(props);
        return null;
    },
}));
// The switch needs a router; AdminSectionViews.test.tsx covers its links.
vi.mock("@/features/admin/common/components/AdminSectionViews.tsx", () => ({
    AdminSectionViews: ({ section, current }: { section: string; current: string }) => (
        <nav aria-label="section views" data-section={section} data-current={current} />
    ),
}));

const t = (key: string, options: Record<string, unknown> = {}) => testI18n.t(key, options);

const secretaries: UserSearchFilter = {
    userId: "usr_owner_1",
    id: "sf_1",
    name: "Biedermeier secretaries",
    notifications: true,
    state: "ACTIVE",
    search: { q: "Biedermeier secretary", queryTerms: ["Biedermeier secretary", "Sekretär"] },
    created: new Date("2026-10-14T09:21:00Z"),
    updated: new Date("2026-12-06T14:02:00Z"),
};
const auctions: UserSearchFilter = {
    userId: "usr_owner_2",
    id: "sf_2",
    name: "Auctions in December",
    notifications: false,
    state: "INACTIVE_BY_RESTRICTED_PLAN",
    search: { q: "" },
    created: new Date("2026-11-01T08:00:00Z"),
    updated: new Date("2026-12-03T17:55:00Z"),
};

function listResult(overrides: Record<string, unknown> = {}) {
    return {
        data: { pages: [{ items: [secretaries, auctions] }] },
        isPending: false,
        error: null,
        refetch: vi.fn(),
        hasNextPage: false,
        fetchNextPage: vi.fn(),
        isFetchingNextPage: false,
        isFetchNextPageError: false,
        ...overrides,
    };
}

function renderPage(search = {}, onSearchChange = vi.fn()) {
    render(
        <AdminSearchFiltersPage search={search} language="en" onSearchChange={onSearchChange} />,
    );
    return onSearchChange;
}

describe("AdminSearchFiltersPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.list.mockReturnValue(listResult());
    });

    it("lists saved searches with their terms, state, owner and the loaded count", () => {
        renderPage();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: t("adminNavigation.items.savedSearches"),
            }),
        ).toBeInTheDocument();
        expect(screen.getByRole("navigation", { name: "section views" })).toHaveAttribute(
            "data-section",
            "saved-searches",
        );
        expect(
            screen.getByText(t("adminCommon.result.loaded", { loaded: "2" })),
        ).toBeInTheDocument();
        expect(screen.getByText("Biedermeier secretaries")).toBeInTheDocument();
        expect(screen.getByText("“Biedermeier secretary” · “Sekretär”")).toBeInTheDocument();
        expect(screen.getByText(t("adminSearchFilters.list.noTerms"))).toBeInTheDocument();
        expect(screen.getByText(t("adminSearchFilters.states.active"))).toBeInTheDocument();
        expect(screen.getByText(t("adminSearchFilters.states.lockedByPlan"))).toBeInTheDocument();
        expect(screen.getByText("usr_owner_1")).toBeInTheDocument();
        expect(screen.getByText(t("adminSearchFilters.list.end"))).toBeInTheDocument();
        expect(mocks.list).toHaveBeenCalledWith({});
    });

    it("opens a saved search through the URL without changing the list filters", async () => {
        const onSearchChange = renderPage({ state: "ACTIVE" });

        await userEvent.click(
            screen.getByRole("button", {
                name: t("adminSearchFilters.list.open", { name: "Biedermeier secretaries" }),
            }),
        );

        expect(onSearchChange).toHaveBeenCalledWith({ state: "ACTIVE", searchFilter: "sf_1" });
        expect(mocks.list).toHaveBeenCalledWith({ state: "ACTIVE" });
    });

    it("passes the open saved search and its row to the dialog", () => {
        renderPage({ searchFilter: "sf_2" });
        expect(mocks.dialog).toHaveBeenLastCalledWith(
            expect.objectContaining({ searchFilterId: "sf_2", summary: auctions }),
        );
    });

    it("filters by state from the quick pill", async () => {
        const user = userEvent.setup();
        const onSearchChange = renderPage({ searchFilter: "sf_1" });

        await user.click(
            screen.getByRole("button", {
                name: new RegExp(`^${t("adminSearchFilters.filters.state")}`),
            }),
        );
        await user.click(
            await screen.findByRole("menuitemradio", {
                name: t("adminSearchFilters.states.pausedByUser"),
            }),
        );
        expect(onSearchChange).toHaveBeenLastCalledWith({
            state: "INACTIVE_BY_USER",
            searchFilter: "sf_1",
        });
    });

    it("filters by owner from the panel and resets it", async () => {
        const user = userEvent.setup();
        const onSearchChange = renderPage();

        await user.click(
            screen.getByRole("button", { name: t("adminSearchFilters.filters.byOwner") }),
        );
        await user.type(
            screen.getByLabelText(t("adminSearchFilters.filters.ownerUserId")),
            " usr_owner_1 ",
        );
        await user.click(screen.getByRole("button", { name: t("adminCommon.filters.apply") }));
        expect(onSearchChange).toHaveBeenLastCalledWith({ userId: "usr_owner_1" });

        await user.click(
            screen.getByRole("button", { name: t("adminSearchFilters.filters.byOwner") }),
        );
        await user.click(screen.getByRole("button", { name: t("adminCommon.filters.reset") }));
        expect(onSearchChange).toHaveBeenLastCalledWith({});
    });

    it("shows a chip per active filter and clears them, keeping the sort", async () => {
        const onSearchChange = renderPage({
            userId: "usr_owner_1",
            state: "INACTIVE_BY_USER",
            sort: "created",
        });
        const ownerChip = `${t("adminSearchFilters.filters.owner")}: usr_owner_1`;
        await userEvent.click(
            screen.getByRole("button", {
                name: t("adminCommon.filters.remove", { filter: ownerChip }),
            }),
        );
        expect(onSearchChange).toHaveBeenLastCalledWith({
            state: "INACTIVE_BY_USER",
            sort: "created",
        });

        await userEvent.click(
            screen.getByRole("button", { name: t("adminCommon.filters.clearAll") }),
        );
        expect(onSearchChange).toHaveBeenLastCalledWith({ sort: "created" });
    });

    it("sorts by creation", async () => {
        const user = userEvent.setup();
        const onSearchChange = renderPage();
        await chooseSelectOption(
            user,
            screen.getByRole("combobox", { name: t("adminCommon.sort") }),
            t("adminSearchFilters.sort.createdOldest"),
        );
        expect(onSearchChange).toHaveBeenLastCalledWith({ sort: "created", order: "asc" });
    });

    it("drops the default sort from the URL", async () => {
        const user = userEvent.setup();
        const onSearchChange = renderPage({ sort: "created", order: "asc" });
        await chooseSelectOption(
            user,
            screen.getByRole("combobox", { name: t("adminCommon.sort") }),
            t("adminSearchFilters.sort.updatedNewest"),
        );
        expect(onSearchChange).toHaveBeenLastCalledWith({});
    });

    it("loads more while a cursor remains", async () => {
        const fetchNextPage = vi.fn();
        mocks.list.mockReturnValue(listResult({ hasNextPage: true, fetchNextPage }));
        renderPage();
        await userEvent.click(
            screen.getByRole("button", { name: t("adminSearchFilters.list.loadMore") }),
        );
        expect(fetchNextPage).toHaveBeenCalled();
    });

    it("shows the loading skeleton while the first page loads", () => {
        mocks.list.mockReturnValue(listResult({ data: undefined, isPending: true }));
        renderPage();
        expect(screen.getByText(t("adminSearchFilters.loading"))).toBeInTheDocument();
    });

    it("says when there are no saved searches yet", () => {
        mocks.list.mockReturnValue(listResult({ data: { pages: [{ items: [] }] } }));
        renderPage();
        expect(
            screen.getByRole("heading", { name: t("adminSearchFilters.empty") }),
        ).toBeInTheDocument();
    });

    it("offers to reset filters when none match", async () => {
        mocks.list.mockReturnValue(listResult({ data: { pages: [{ items: [] }] } }));
        const onSearchChange = renderPage({ userId: "usr_owner_1", order: "asc" });
        expect(
            screen.getByRole("heading", { name: t("adminSearchFilters.noMatches") }),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getAllByRole("button", { name: t("adminCommon.filters.clearSearch") })[0],
        );
        expect(onSearchChange).toHaveBeenCalledWith({ order: "asc" });
    });

    it("offers Try again when the list fails", async () => {
        const refetch = vi.fn();
        mocks.list.mockReturnValue(
            listResult({
                data: undefined,
                error: new AdminSearchFilterRequestError(
                    t("adminSearchFilters.errors.requestFailed"),
                    503,
                ),
                refetch,
            }),
        );
        renderPage();
        expect(screen.getByRole("alert")).toHaveTextContent(
            t("adminSearchFilters.errors.requestFailed"),
        );
        await userEvent.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalled();
    });

    it("keeps the loaded rows when the next page fails", async () => {
        const fetchNextPage = vi.fn();
        mocks.list.mockReturnValue(
            listResult({
                hasNextPage: true,
                fetchNextPage,
                error: new AdminSearchFilterRequestError("Bad", 400),
                isFetchNextPageError: true,
            }),
        );
        renderPage();
        expect(screen.getByText("Biedermeier secretaries")).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent(t("adminCommon.loadMoreFailed"));
        await userEvent.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(fetchNextPage).toHaveBeenCalled();
    });

    it("does not blame a user ID that was not sent", () => {
        mocks.list.mockReturnValue(
            listResult({
                data: undefined,
                error: new AdminSearchFilterRequestError(
                    t("adminSearchFilters.errors.filterRejected"),
                    400,
                ),
            }),
        );
        renderPage({ state: "ACTIVE" });
        expect(screen.getByRole("alert")).toHaveTextContent(
            t("adminSearchFilters.errors.requestFailed"),
        );
        expect(screen.getByRole("button", { name: t("adminCommon.retry") })).toBeInTheDocument();
    });

    it("explains a rejected user ID and resets the filters", async () => {
        mocks.list.mockReturnValue(
            listResult({ data: undefined, error: new AdminSearchFilterRequestError("Bad", 400) }),
        );
        const onSearchChange = renderPage({ userId: "not-an-id" });
        expect(screen.getByRole("alert")).toHaveTextContent(
            t("adminSearchFilters.errors.filterRejected"),
        );
        await userEvent.click(
            screen.getAllByRole("button", { name: t("adminCommon.filters.clearSearch") })[0],
        );
        expect(onSearchChange).toHaveBeenCalledWith({});
    });
});

import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";
import testI18n from "@/i18n/i18nForTests";
import { AdminSearchFilterRequestError } from "../../api/useAdminSearchFilters.ts";
import { AdminSearchFilterDialog } from "../AdminSearchFilterDialog.tsx";

const mocks = vi.hoisted(() => ({ detail: vi.fn(), owner: vi.fn() }));
vi.mock("../../api/useAdminSearchFilters.ts", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../api/useAdminSearchFilters.ts")>()),
    useAdminSearchFilter: mocks.detail,
}));
vi.mock("@/features/admin/user-management/api/useAdminUsers.ts", () => ({
    useAdminUser: mocks.owner,
}));
// The criteria grid reads geography names and formatters; its own tests cover it.
vi.mock("@/features/saved-searches/components/SearchFilterConfigurationGrid.tsx", () => ({
    SearchFilterConfigurationGrid: ({ search }: { search: { queryTerms?: string[] } }) => (
        <div data-testid="criteria">{search.queryTerms?.join(", ")}</div>
    ),
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({
        children,
        className,
        to,
        params,
        search,
    }: {
        children: ReactNode;
        className?: string;
        to: string;
        params?: Record<string, string>;
        search?: Record<string, string>;
    }) => {
        const path = Object.entries(params ?? {}).reduce(
            (href, [key, value]) => href.replace(`$${key}`, value),
            to,
        );
        const query = new URLSearchParams(search).toString();
        return (
            <a href={query ? `${path}?${query}` : path} className={className}>
                {children}
            </a>
        );
    },
}));

const t = (key: string, options: Record<string, unknown> = {}) => testI18n.t(key, options);

const filter: UserSearchFilter = {
    userId: "usr_owner_1",
    id: "sf_1",
    name: "Biedermeier secretaries",
    notifications: true,
    state: "INACTIVE_BY_USER",
    search: { q: "Biedermeier secretary", queryTerms: ["Biedermeier secretary", "Sekretär"] },
    created: new Date("2026-10-14T09:21:00Z"),
    updated: new Date("2026-12-06T14:02:00Z"),
};

function detail(overrides: Record<string, unknown> = {}) {
    return { data: filter, isPending: false, error: null, refetch: vi.fn(), ...overrides };
}

function renderDialog(props: Partial<Parameters<typeof AdminSearchFilterDialog>[0]> = {}) {
    const onClose = vi.fn();
    render(
        <AdminSearchFilterDialog
            searchFilterId="sf_1"
            language="en"
            onClose={onClose}
            {...props}
        />,
    );
    return onClose;
}

describe("AdminSearchFilterDialog", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.detail.mockReturnValue(detail());
        mocks.owner.mockReturnValue({
            data: { userId: "usr_owner_1", email: "clara@example.test", firstName: "Clara" },
            isError: false,
        });
    });

    it("shows the record read-only with state, notifications, owner and criteria", () => {
        renderDialog();
        const dialog = screen.getByRole("dialog", { name: "Biedermeier secretaries" });

        expect(within(dialog).getByText(t("adminSearchFilters.detail.eyebrow"))).toBeVisible();
        expect(
            within(dialog).getByText(t("adminSearchFilters.states.pausedByUser")),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByText(t("adminSearchFilters.detail.notificationsOn")),
        ).toBeInTheDocument();
        expect(within(dialog).getByText("sf_1")).toBeInTheDocument();
        expect(within(dialog).getByText("Clara")).toBeInTheDocument();
        expect(within(dialog).getByText("clara@example.test")).toBeInTheDocument();
        expect(within(dialog).getByText("usr_owner_1")).toBeInTheDocument();
        expect(within(dialog).getByTestId("criteria")).toHaveTextContent(
            "Biedermeier secretary, Sekretär",
        );
        expect(within(dialog).getByText(t("adminSearchFilters.detail.readOnly"))).toBeVisible();
        // Nothing here changes another user's saved search: the only button closes the dialog.
        expect(within(dialog).getAllByRole("button")).toHaveLength(1);
        expect(
            within(dialog).getByRole("button", { name: t("adminCommon.close") }),
        ).toBeInTheDocument();
        expect(mocks.detail).toHaveBeenCalledWith("sf_1", true);
        expect(mocks.owner).toHaveBeenCalledWith("usr_owner_1");
    });

    it("links to the owner's account and their other saved searches", () => {
        renderDialog();
        expect(
            screen.getByRole("link", { name: t("adminSearchFilters.owner.openAccount") }),
        ).toHaveAttribute(
            "href",
            expect.stringMatching(/^\/en\/admin\/users\?.*userId=usr_owner_1/),
        );
        expect(
            screen.getByRole("link", { name: t("adminSearchFilters.owner.allOfUser") }),
        ).toHaveAttribute("href", "/en/admin/saved-searches?userId=usr_owner_1");
    });

    it("keeps the owner ID when the account cannot be read", () => {
        mocks.owner.mockReturnValue({ data: undefined, isError: true });
        renderDialog();
        expect(screen.getByText(t("adminSearchFilters.owner.unavailable"))).toBeInTheDocument();
        expect(screen.getByText("usr_owner_1")).toBeInTheDocument();
    });

    it("fills the header from the row while the record loads", () => {
        mocks.detail.mockReturnValue(detail({ data: undefined, isPending: true }));
        renderDialog({ summary: filter });
        expect(screen.getByRole("dialog", { name: "Biedermeier secretaries" })).toBeInTheDocument();
        expect(screen.getByText(t("adminSearchFilters.loadingDetail"))).toBeInTheDocument();
        expect(mocks.owner).not.toHaveBeenCalled();
    });

    it("says when the saved search no longer exists and closes", async () => {
        mocks.detail.mockReturnValue(
            detail({
                data: undefined,
                error: new AdminSearchFilterRequestError(
                    t("adminSearchFilters.errors.missing"),
                    404,
                ),
            }),
        );
        const onClose = renderDialog();
        expect(
            screen.getByRole("heading", { name: t("adminSearchFilters.errors.missing") }),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole("button", { name: t("adminSearchFilters.detail.back") }),
        );
        expect(onClose).toHaveBeenCalled();
    });

    it("offers Try again when the record fails", async () => {
        const refetch = vi.fn();
        mocks.detail.mockReturnValue(
            detail({
                data: undefined,
                error: new AdminSearchFilterRequestError("Failed", 503),
                refetch,
            }),
        );
        renderDialog();
        expect(screen.getByText(t("adminSearchFilters.errors.detailFailed"))).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalled();
    });

    it("offers no Try again when access is missing", () => {
        mocks.detail.mockReturnValue(
            detail({
                data: undefined,
                error: new AdminSearchFilterRequestError(
                    t("adminSearchFilters.errors.forbidden"),
                    403,
                ),
            }),
        );
        renderDialog();
        expect(screen.getByText(t("adminSearchFilters.errors.forbidden"))).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: t("adminCommon.retry") })).toBeNull();
    });

    it("stays closed without an ID", () => {
        renderDialog({ searchFilterId: undefined });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(mocks.detail).toHaveBeenCalledWith(undefined, false);
    });
});

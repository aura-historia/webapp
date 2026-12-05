import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import { mapToAdminUserOverview } from "@/data/internal/admin/AdminUserOverview.ts";
import { userOverviewFixture } from "@/data/internal/admin/__tests__/adminActivityFixtures.ts";
import { AdminStatisticsRequestError } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { AdminUserStatisticsPage } from "../AdminUserStatisticsPage.tsx";

const api = vi.hoisted(() => ({ useAdminUserOverview: vi.fn() }));
vi.mock("../../api/useAdminUserOverview.ts", () => ({
    useAdminUserOverview: api.useAdminUserOverview,
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({
        children,
        to,
        params,
        "aria-current": ariaCurrent,
    }: {
        readonly children: ReactNode;
        readonly to: string;
        readonly params: { lng: string };
        readonly "aria-current"?: "page";
    }) => (
        <a href={to.replace("$lng", params.lng)} aria-current={ariaCurrent}>
            {children}
        </a>
    ),
}));

const t = testI18n.t.bind(testI18n);
const overview = mapToAdminUserOverview(userOverviewFixture);

function renderWith(state: { data?: unknown; error?: unknown; refetch?: () => void }) {
    api.useAdminUserOverview.mockReturnValue({
        data: undefined,
        error: null,
        refetch: vi.fn(),
        ...state,
    });
    return render(
        <AdminUserStatisticsPage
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

describe("AdminUserStatisticsPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("keeps the Users title and switches back to the directory", () => {
        renderWith({ data: overview });

        expect(
            screen.getByRole("heading", { level: 1, name: t("adminUsers.pageTitle") }),
        ).toBeTruthy();
        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.directory") }),
        ).toHaveAttribute("href", "/en/admin/users");
        expect(
            screen.getByRole("link", { name: t("adminStatistics.views.statistics") }),
        ).toHaveAttribute("aria-current", "page");
    });

    it("labels every block live and shows accounts, tiers and sign-ups", () => {
        renderWith({ data: overview });
        const accounts = region("adminStatistics.users.accounts");

        expect(within(accounts).getByText(t("adminStatistics.live"))).toBeTruthy();
        expect(within(accounts).getByText("12,480")).toBeTruthy();
        expect(
            within(accounts).getByText(
                t("adminStatistics.users.tiles.payingDetail", { percent: "4.6%" }),
            ),
        ).toBeTruthy();
        expect(rowText(region("adminStatistics.users.byTier"), "Pro")).toContain("486");
        expect(region("adminStatistics.users.signups")).toHaveTextContent("268");
        expect(screen.getAllByText(t("adminStatistics.live"))).toHaveLength(7);
    });

    it("shows active users by UTC day with their share of all users", () => {
        renderWith({ data: overview });
        const active = region("adminStatistics.users.active.title");
        const tiles = within(active).getByRole("list", {
            name: t("adminStatistics.users.active.title"),
        });

        expect(within(active).getByText(t("adminStatistics.live"))).toBeTruthy();
        expect(rowText(tiles, t("adminStatistics.users.active.tiles.today"))).toContain("412");
        expect(rowText(tiles, t("adminStatistics.users.active.tiles.last7Days"))).toContain(
            "1,986",
        );
        expect(rowText(tiles, t("adminStatistics.users.active.tiles.last30Days"))).toContain(
            t("adminStatistics.users.active.ofAllUsers", { percent: "39.0%" }),
        );
        // The windows are UTC days, labelled apart from the hour windows of the other blocks.
        for (const tile of within(tiles).getAllByRole("listitem")) {
            expect(tile).toHaveTextContent("UTC");
        }
        expect(within(active).getByText(t("adminStatistics.users.active.lead"))).toBeTruthy();
    });

    it("shows active users per tier in each UTC window and as a share of the tier", () => {
        renderWith({ data: overview });
        const panel = region("adminStatistics.users.active.byTier");
        const table = within(panel).getByRole("table", {
            name: t("adminStatistics.users.active.byTier"),
        });
        expect(panel).toHaveTextContent(t("adminStatistics.users.active.byTierMeta"));
        const [, , week, month] = within(table).getAllByRole("columnheader");
        expect(week).toHaveTextContent("UTC");
        expect(month).toHaveTextContent("UTC");

        expect(
            within(table)
                .getAllByRole("columnheader")
                .map((cell) => cell.textContent),
        ).toEqual([
            t("adminStatistics.users.active.tierColumn"),
            t("adminStatistics.users.active.windows.today"),
            t("adminStatistics.users.active.windows.last7Days"),
            t("adminStatistics.users.active.windows.last30Days"),
        ]);
        const pro = within(table).getByRole("row", { name: /Pro/ });
        expect(
            within(pro)
                .getAllByRole("cell")
                .map((cell) => cell.textContent),
        ).toEqual(["41", "198", "402"]);

        const share = region("adminStatistics.users.active.last30DaysByTier");
        // 402 of 486 Pro users, 81 of 92 Ultimate users.
        expect(rowText(share, "Pro")).toContain("82.7%");
        expect(rowText(share, "Ultimate")).toContain("88.0%");
    });

    it("splits the users by the features they use, so the parts add up", () => {
        renderWith({ data: overview });
        const features = region("adminStatistics.users.features");

        expect(rowText(features, t("adminStatistics.users.featureParts.watchlistOnly"))).toContain(
            "2,218",
        );
        expect(
            rowText(features, t("adminStatistics.users.featureParts.searchFilterOnly")),
        ).toContain("867");
        expect(rowText(features, t("adminStatistics.users.featureParts.both"))).toContain("1,184");
    });

    it("identifies apps by their verified host and quotes the name they give themselves", () => {
        renderWith({ data: overview });
        const table = screen.getByRole("table", { name: t("adminStatistics.users.apps.title") });
        const row = within(table).getByRole("row", { name: /assist\.gallery-tools\.io/ });

        expect(row).toHaveTextContent(
            t("adminStatistics.users.apps.selfChosenName", { name: "Aura Historia Assistant" }),
        );
        expect(
            within(table)
                .getAllByRole("row")
                .slice(1)
                .map((entry) => within(entry).getByRole("rowheader").textContent),
        ).toEqual([
            expect.stringContaining("claude.ai"),
            expect.stringContaining("chatgpt.com"),
            expect.stringContaining("assist.gallery-tools.io"),
        ]);
        expect(screen.queryByText(/beyond the 25 listed/)).toBeNull();
    });

    it("shows a look-alike host in ASCII and leaves a blank name out", () => {
        renderWith({
            data: mapToAdminUserOverview({
                ...userOverviewFixture,
                integrations: {
                    ...userOverviewFixture.integrations,
                    byIntegration: [
                        {
                            host: "сlaude.ai", // a Cyrillic "с"
                            name: "Claude",
                            users: 5,
                            usedLast7Days: 1,
                            signedUpThrough: 0,
                        },
                        {
                            host: "agents.example.org",
                            name: " ",
                            users: 2,
                            usedLast7Days: 0,
                            signedUpThrough: 0,
                        },
                    ],
                },
            }),
        });
        const table = screen.getByRole("table", { name: t("adminStatistics.users.apps.title") });

        expect(within(table).getByText("xn--laude-0ye.ai")).toBeTruthy();
        expect(within(table).queryByText("сlaude.ai")).toBeNull();
        const blank = within(table).getByRole("row", { name: /agents\.example\.org/ });
        expect(blank.textContent).not.toContain("“");
    });

    it("says when apps have users beyond the listed 25, and when there are none", () => {
        const beyond = renderWith({
            data: mapToAdminUserOverview({
                ...userOverviewFixture,
                integrations: { ...userOverviewFixture.integrations, unlistedIntegrations: 4 },
            }),
        });
        expect(
            screen.getByText(t("adminStatistics.users.apps.unlisted", { count: 4, value: "4" })),
        ).toBeTruthy();
        beyond.unmount();

        renderWith({
            data: mapToAdminUserOverview({
                ...userOverviewFixture,
                integrations: {
                    ...userOverviewFixture.integrations,
                    byIntegration: [],
                    withIntegration: 0,
                },
            }),
        });
        expect(screen.getByText(t("adminStatistics.users.apps.none"))).toBeTruthy();
        expect(
            screen.queryByRole("table", { name: t("adminStatistics.users.apps.title") }),
        ).toBeNull();
    });

    it("names languages, currencies and countries, with not set and none last", () => {
        renderWith({ data: overview });

        const languages = screen.getByRole("list", { name: t("adminStatistics.users.language") });
        expect(within(languages).getAllByRole("listitem").at(-1)).toHaveTextContent(
            t("adminStatistics.users.notSet"),
        );
        expect(within(languages).getByText("German")).toBeTruthy();
        const currencies = screen.getByRole("list", { name: t("adminStatistics.users.currency") });
        expect(within(currencies).getByText("Euro")).toBeTruthy();
        const destinations = screen.getByRole("list", {
            name: t("adminStatistics.users.destination"),
        });
        const rows = within(destinations).getAllByRole("listitem");
        expect(rows[0]).toHaveTextContent(t("adminStatistics.users.savedAddress"));
        expect(rows[1]).toHaveTextContent("Germany");
        expect(rows.at(-1)).toHaveTextContent(t("adminStatistics.users.noDestination"));
    });

    it("shows eight destinations until all are asked for", async () => {
        const user = userEvent.setup();
        const countries = ["DE", "FR", "GB", "IT", "AT", "NL", "CH", "US", "BE"];
        renderWith({
            data: mapToAdminUserOverview({
                ...userOverviewFixture,
                preferences: {
                    ...userOverviewFixture.preferences,
                    browsingDestination: {
                        address: 1,
                        byCountry: countries.map((country) => ({ country, users: 1 })),
                        none: 12470,
                    },
                },
            }),
        });
        const list = () =>
            screen.getByRole("list", { name: t("adminStatistics.users.destination") });

        // The saved address and seven countries, then "None".
        expect(within(list()).getAllByRole("listitem")).toHaveLength(9);
        await user.click(
            screen.getByRole("button", {
                name: t("adminStatistics.users.showAllDestinations", { count: 10, value: "10" }),
            }),
        );
        expect(within(list()).getAllByRole("listitem")).toHaveLength(11);
    });

    it("rings pending identity-provider deletions", () => {
        renderWith({ data: overview });
        const deleted = region("adminStatistics.users.deletedAccounts");

        expect(deleted).toHaveTextContent(
            t("adminStatistics.users.providerDeletionPending", { count: 3, value: "3" }).replace(
                /<\/?strong>/g,
                "",
            ),
        );
        expect(deleted).toHaveTextContent("37");
    });

    it("keeps earlier figures with an out-of-date line, and drops them once access is gone", () => {
        const stale = renderWith({
            data: overview,
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.requestFailed"), 500),
        });
        expect(screen.getByRole("alert")).toHaveTextContent(t("adminStatistics.errors.outOfDate"));
        expect(screen.getByText("12,480")).toBeTruthy();
        stale.unmount();

        renderWith({
            data: overview,
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.forbidden"), 403),
        });
        expect(screen.queryByText("12,480")).toBeNull();
        expect(screen.getByText(t("adminStatistics.errors.forbidden"))).toBeTruthy();
        expect(screen.queryByRole("button", { name: t("adminCommon.retry") })).toBeNull();
    });

    it("shows a loading state, then a retryable error", async () => {
        const user = userEvent.setup();
        const loading = renderWith({});
        expect(screen.getByText(t("adminStatistics.users.loading"))).toBeTruthy();
        loading.unmount();

        const refetch = vi.fn();
        renderWith({
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.requestFailed"), 500),
            refetch,
        });
        await user.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalledTimes(1);
    });

    it("ends with the daily history, after the live blocks", () => {
        renderWith({ data: overview });
        const history = region("adminStatistics.history.title");
        const deletions = region("adminStatistics.users.deletions");

        expect(history.id).toBe("history");
        expect(deletions.compareDocumentPosition(history)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });
});

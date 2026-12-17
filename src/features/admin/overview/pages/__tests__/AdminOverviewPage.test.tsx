import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import es from "@/i18n/locales/es/translation.json";
import { mapToAdminOverview } from "@/data/internal/admin/AdminOverview.ts";
import { adminOverviewFixture } from "@/data/internal/admin/__tests__/adminOverviewFixture.ts";
import { AdminOverviewPage } from "../AdminOverviewPage.tsx";

const api = vi.hoisted(() => ({ useAdminOverview: vi.fn() }));
vi.mock("../../api/useAdminOverview.ts", () => ({ useAdminOverview: api.useAdminOverview }));
vi.mock("../../components/AdminServiceStatusPanel.tsx", () => ({
    AdminServiceStatusPanel: () => <div data-testid="service-status-panel" />,
}));

vi.mock("@tanstack/react-router", () => ({
    Link: ({
        children,
        to,
        params,
        hash,
    }: {
        children: ReactNode;
        to: string;
        params: { lng: string };
        hash?: string;
    }) => <a href={`${to.replace("$lng", params.lng)}${hash ? `#${hash}` : ""}`}>{children}</a>,
}));

const t = testI18n.t.bind(testI18n);
const overview = mapToAdminOverview(adminOverviewFixture);

function card(titleKey: string) {
    return screen.getByRole("region", { name: t(titleKey) });
}

function summaryTile(labelKey: string) {
    const totals = screen.getByRole("list", { name: t("adminOverview.summary.label") });
    const label = within(totals).getByText(t(labelKey));
    return label.closest("li") as HTMLElement;
}

function attentionSection() {
    return screen.queryByRole("region", { name: t("adminOverview.attention.title") });
}

function queueCard(labelKey: string) {
    const section = attentionSection() as HTMLElement;
    return within(section).getByRole("article", { name: t(labelKey) });
}

/** Placeholder blocks outside the page's own busy region: the attention section's skeleton. */
function attentionSkeletons(container: HTMLElement) {
    return [...container.querySelectorAll('[data-slot="skeleton"]')].filter(
        (block) => !block.closest("[aria-busy]"),
    );
}

/** The brass dot is the only decorative span in a queue card. */
function brassDots(queue: HTMLElement) {
    return queue.querySelectorAll('span[aria-hidden="true"]');
}

function countFor(region: HTMLElement, labelKey: string) {
    const term = within(region).getByText(t(labelKey), { selector: "dt" });
    return term.nextElementSibling?.textContent;
}

describe("AdminOverviewPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    function renderLoaded() {
        api.useAdminOverview.mockReturnValue({ data: overview, error: null, isPending: false });
        render(<AdminOverviewPage language="de" />);
    }

    function renderWithQueues(
        applications: { submitted: number; inReview: number },
        submittedNotices: number,
        options: { total?: number; language?: string } = {},
    ) {
        api.useAdminOverview.mockReturnValue({
            data: mapToAdminOverview({
                ...adminOverviewFixture,
                partnershipApplications: {
                    total: options.total ?? 5,
                    byState: {
                        ...adminOverviewFixture.partnershipApplications.byState,
                        ...applications,
                    },
                },
                contentNotices: {
                    total: 12,
                    byState: {
                        submitted: submittedNotices,
                        approved: 0,
                        rejected: 12 - submittedNotices,
                    },
                },
            }),
            error: null,
            isPending: false,
        });
        render(<AdminOverviewPage language={options.language ?? "de"} />);
    }

    function renderWithNotices(total: number, submitted: number) {
        api.useAdminOverview.mockReturnValue({
            data: mapToAdminOverview({
                ...adminOverviewFixture,
                contentNotices: {
                    total,
                    byState: { submitted, approved: 0, rejected: total - submitted },
                },
            }),
            error: null,
            isPending: false,
        });
        render(<AdminOverviewPage language="de" />);
    }

    it("summarises each aggregate total, including zero", () => {
        renderLoaded();

        expect(within(summaryTile("adminOverview.users.title")).getByText("12")).toBeTruthy();
        expect(
            within(summaryTile("adminOverview.users.title")).getByText(
                t("adminOverview.totals.usersDetail", { count: 3, signups: "3", consent: "4" }),
            ),
        ).toBeTruthy();
        expect(
            within(summaryTile("adminOverview.savedSearches.title")).getByText("7"),
        ).toBeTruthy();
        expect(within(summaryTile("adminOverview.watchlist.title")).getByText("19")).toBeTruthy();
        expect(
            within(summaryTile("adminOverview.applications.label")).getByText(
                t("adminOverview.totals.awaitingReview", { count: 3, value: "3" }),
            ),
        ).toBeTruthy();
        expect(within(summaryTile("adminOverview.parties.title")).getByText("0")).toBeTruthy();
        expect(within(summaryTile("adminOverview.partnerships.title")).getByText("2")).toBeTruthy();
        // A zero count is a figure, not a missing one.
        expect(
            within(summaryTile("adminOverview.contentNotices.title")).getByText(
                t("adminOverview.totals.noticesSubmitted", { count: 0, value: "0" }),
            ),
        ).toBeTruthy();
        expect(
            within(summaryTile("adminOverview.productListings.title")).getByText("40"),
        ).toBeTruthy();
        expect(
            within(summaryTile("adminOverview.productListings.title")).getByText(
                t("adminOverview.totals.active", { count: 30, value: "30" }),
            ),
        ).toBeTruthy();
    });

    it("renders breakdowns with explicit zero counts", () => {
        renderLoaded();

        const users = card("adminOverview.users.title");
        expect(countFor(users, "adminOverview.users.tiers.free")).toBe("9");
        // The role split is not shown; administrators appear only on the Users tile.
        expect(within(users).queryByText("Administrator")).toBeNull();

        const applications = card("adminOverview.applications.label");
        expect(countFor(applications, "adminOverview.applications.states.inReview")).toBe("1");
        expect(countFor(applications, "adminOverview.applications.states.rejected")).toBe("0");

        const listings = card("adminOverview.productListings.title");
        expect(countFor(listings, "adminOverview.productListings.lifecycle.withdrawn")).toBe("10");
        expect(countFor(listings, "adminOverview.productListings.availability.soldOut")).toBe("4");
        expect(countFor(listings, "adminOverview.productListings.activeWithoutAvailability")).toBe(
            "2",
        );
    });

    it("counts content notices in their breakdown, without a link", () => {
        renderLoaded();
        const empty = card("adminOverview.contentNotices.title");
        expect(countFor(empty, "adminOverview.contentNotices.states.submitted")).toBe("0");
        expect(within(empty).queryByRole("link")).toBeNull();
    });

    it("totals the content notices and counts those still submitted", () => {
        renderWithNotices(12, 7);

        const tile = within(summaryTile("adminOverview.contentNotices.title"));
        // The figure is every notice; the detail is the ones in the submitted state.
        expect(tile.getByText("12")).toBeTruthy();
        expect(
            tile.getByText(t("adminOverview.totals.noticesSubmitted", { count: 7, value: "7" })),
        ).toBeTruthy();
    });

    // The attention mark is the only decorative span inside a tile.
    const marks = (tile: HTMLElement) => tile.querySelectorAll('span[aria-hidden="true"]');

    it("marks the content notices tile while notices are submitted", () => {
        renderWithNotices(7, 7);

        expect(marks(summaryTile("adminOverview.contentNotices.title"))).toHaveLength(1);
    });

    it("leaves the content notices tile unmarked when none are submitted", () => {
        renderWithNotices(7, 0);

        expect(marks(summaryTile("adminOverview.contentNotices.title"))).toHaveLength(0);
    });

    it("lets the last tile take its row, so no empty cell is left beside it", () => {
        renderLoaded();

        const totals = screen.getByRole("list", { name: t("adminOverview.summary.label") });
        const tiles = within(totals).getAllByRole("listitem");
        expect(tiles).toHaveLength(9);
        // Nine tiles: the last sits alone on phones (two columns), but fills the third row on desktop.
        expect(tiles[8]).toHaveClass("col-span-2", "md:col-span-1");
        for (const tile of tiles.slice(0, 8)) {
            expect(tile.className).not.toMatch(/col-span/);
        }
    });

    it("shows what awaits review first, above the service status", () => {
        renderLoaded();

        // Loaded counts replace the skeleton.
        expect(attentionSkeletons(document.body)).toHaveLength(0);
        const section = attentionSection() as HTMLElement;
        expect(section).toBeTruthy();
        const status = screen.getByTestId("service-status-panel");
        expect(section.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
        );
    });

    it("counts applications that are submitted or in review and links to review them", () => {
        renderLoaded();

        const applications = queueCard("adminOverview.applications.label");
        // The fixture has 2 submitted and 1 in review, of 5 applications.
        expect(within(applications).getByText("3")).toBeTruthy();
        expect(
            within(applications).getByText(
                t("adminOverview.attention.awaitingReview", { count: 3 }),
            ),
        ).toBeTruthy();
        expect(
            within(applications).getByText(
                [
                    t("adminOverview.attention.submitted", { count: 2, value: "2" }),
                    t("adminOverview.attention.inReview", { value: "1" }),
                    t("adminOverview.attention.total", { value: "5" }),
                ].join(" · "),
            ),
        ).toBeTruthy();
        expect(
            within(applications)
                .getByRole("link", { name: t("adminOverview.attention.reviewApplications") })
                .getAttribute("href"),
        ).toBe("/de/admin/partnership-applications");
        expect(brassDots(applications)).toHaveLength(1);
    });

    it("leaves a queue with nothing awaiting review as a quiet card that opens its list", () => {
        renderLoaded();

        const notices = queueCard("adminOverview.contentNotices.title");
        expect(within(notices).getByText("0")).toBeTruthy();
        expect(
            within(notices).getByText(t("adminOverview.attention.total", { value: "0" })),
        ).toBeTruthy();
        expect(
            within(notices).queryByRole("link", {
                name: t("adminOverview.attention.reviewNotices"),
            }),
        ).toBeNull();
        expect(
            within(notices)
                .getByRole("link", { name: t("adminOverview.attention.openNotices") })
                .getAttribute("href"),
        ).toBe("/de/admin/content-notices");
        expect(brassDots(notices)).toHaveLength(0);
    });

    it("calls out submitted content notices with a link to review them", () => {
        renderWithNotices(12, 7);

        const notices = queueCard("adminOverview.contentNotices.title");
        expect(within(notices).getByText("7")).toBeTruthy();
        expect(
            within(notices).getByText(t("adminOverview.attention.total", { value: "12" })),
        ).toBeTruthy();
        expect(
            within(notices)
                .getByRole("link", { name: t("adminOverview.attention.reviewNotices") })
                .getAttribute("href"),
        ).toBe("/de/admin/content-notices");
        expect(brassDots(notices)).toHaveLength(1);
    });

    it("counts applications in review, and leaves a zero out of the detail line", () => {
        renderWithQueues({ submitted: 0, inReview: 4 }, 0);

        const applications = queueCard("adminOverview.applications.label");
        expect(within(applications).getByText("4")).toBeTruthy();
        expect(
            within(applications).getByText(
                [
                    t("adminOverview.attention.inReview", { value: "4" }),
                    t("adminOverview.attention.total", { value: "5" }),
                ].join(" · "),
            ),
        ).toBeTruthy();
        expect(
            within(applications).getByRole("link", {
                name: t("adminOverview.attention.reviewApplications"),
            }),
        ).toBeTruthy();
    });

    it("shows the section for content notices alone, with applications as a quiet card", () => {
        renderWithQueues({ submitted: 0, inReview: 0 }, 7);

        expect(attentionSection()).toBeTruthy();
        const notices = queueCard("adminOverview.contentNotices.title");
        expect(
            within(notices).getByRole("link", { name: t("adminOverview.attention.reviewNotices") }),
        ).toBeTruthy();
        expect(brassDots(notices)).toHaveLength(1);

        const applications = queueCard("adminOverview.applications.label");
        expect(within(applications).getByText("0")).toBeTruthy();
        // Nothing is submitted or in review, so the detail line is the total alone.
        expect(
            within(applications).getByText(t("adminOverview.attention.total", { value: "5" })),
        ).toBeTruthy();
        expect(
            within(applications)
                .getByRole("link", { name: t("adminOverview.attention.openApplications") })
                .getAttribute("href"),
        ).toBe("/de/admin/partnership-applications");
        expect(brassDots(applications)).toHaveLength(0);
    });

    it("leaves in review out of the detail line when none is in review", () => {
        renderWithQueues({ submitted: 3, inReview: 0 }, 0);

        const applications = queueCard("adminOverview.applications.label");
        expect(
            within(applications).getByText(
                [
                    t("adminOverview.attention.submitted", { count: 3, value: "3" }),
                    t("adminOverview.attention.total", { value: "5" }),
                ].join(" · "),
            ),
        ).toBeTruthy();
    });

    it("writes the figure and every count of the detail line in the page language", () => {
        renderWithQueues({ submitted: 1204, inReview: 86 }, 0, { total: 1300 });
        const german = queueCard("adminOverview.applications.label");
        expect(within(german).getByText("1.290")).toBeTruthy();
        expect(
            within(german).getByText(
                [
                    t("adminOverview.attention.submitted", { count: 1204, value: "1.204" }),
                    t("adminOverview.attention.inReview", { value: "86" }),
                    t("adminOverview.attention.total", { value: "1.300" }),
                ].join(" · "),
            ),
        ).toBeTruthy();
        cleanup();

        // The language prop decides the numbers; the words come from the active i18n language.
        renderWithQueues({ submitted: 1204, inReview: 86 }, 0, { total: 1300, language: "en" });
        const english = queueCard("adminOverview.applications.label");
        expect(within(english).getByText("1,290")).toBeTruthy();
        expect(
            within(english).getByText(
                [
                    t("adminOverview.attention.submitted", { count: 1204, value: "1,204" }),
                    t("adminOverview.attention.inReview", { value: "86" }),
                    t("adminOverview.attention.total", { value: "1,300" }),
                ].join(" · "),
            ),
        ).toBeTruthy();
    });

    it("agrees the submitted count with the applications in languages that inflect it", async () => {
        testI18n.addResourceBundle("es", "translation", es, true, true);
        await testI18n.changeLanguage("es");
        try {
            renderWithQueues({ submitted: 1, inReview: 0 }, 0);
            expect(screen.getByText("1 enviada · 5 en total")).toBeTruthy();
            cleanup();

            renderWithQueues({ submitted: 4, inReview: 0 }, 0);
            expect(screen.getByText("4 enviadas · 5 en total")).toBeTruthy();
        } finally {
            await testI18n.changeLanguage("de");
        }
    });

    it("leaves the section out when nothing awaits review", () => {
        renderWithQueues({ submitted: 0, inReview: 0 }, 0);

        expect(attentionSection()).toBeNull();
        expect(screen.queryByText(t("adminOverview.attention.title"))).toBeNull();
        // The rest of the page is unchanged: the totals still show their zero figures.
        expect(
            within(summaryTile("adminOverview.applications.label")).getByText(
                t("adminOverview.totals.awaitingReview", { count: 0, value: "0" }),
            ),
        ).toBeTruthy();
    });

    it("no longer repeats the awaiting-review callouts inside the breakdown panels", () => {
        renderWithQueues({ submitted: 3, inReview: 2 }, 7);

        expect(within(card("adminOverview.applications.label")).queryByRole("link")).toBeNull();
        expect(within(card("adminOverview.contentNotices.title")).queryByRole("link")).toBeNull();
    });

    it("leaves the ingestion methods to the listing source statistics", () => {
        renderLoaded();

        expect(
            within(summaryTile("adminOverview.listingSources.title")).getByText(
                t("adminOverview.totals.withoutIngestionMethod", { count: 1, value: "1" }),
            ),
        ).toBeTruthy();
        expect(
            screen.queryByRole("region", { name: t("adminOverview.listingSources.title") }),
        ).toBeNull();
    });

    it("links every total to its admin section, and no panel carries a section link", () => {
        renderLoaded();

        const tiles: [string, string][] = [
            ["adminOverview.users.title", "/de/admin/users"],
            ["adminOverview.savedSearches.title", "/de/admin/saved-searches"],
            ["adminOverview.watchlist.title", "/de/admin/watchlist"],
            ["adminOverview.applications.label", "/de/admin/partnership-applications"],
            ["adminOverview.partnerships.title", "/de/admin/partnerships"],
            ["adminOverview.parties.title", "/de/admin/parties"],
            ["adminOverview.listingSources.title", "/de/admin/listing-sources"],
            ["adminOverview.productListings.title", "/de/admin/product-listings"],
            ["adminOverview.contentNotices.title", "/de/admin/content-notices"],
        ];
        for (const [key, href] of tiles) {
            expect(within(summaryTile(key)).getByRole("link").getAttribute("href")).toBe(href);
        }
        expect(within(card("adminOverview.users.title")).queryByRole("link")).toBeNull();
        expect(within(card("adminOverview.productListings.title")).queryByRole("link")).toBeNull();
    });

    it("shows a loading state without placeholder counts", () => {
        api.useAdminOverview.mockReturnValue({ data: undefined, error: null, isPending: true });

        const { container } = render(<AdminOverviewPage language="de" />);

        expect(screen.getByText(t("adminOverview.loading"))).toBeTruthy();
        // A heading bar and one skeleton per queue stand in for the section.
        expect(attentionSkeletons(container)).toHaveLength(3);
        expect(screen.queryByText("0")).toBeNull();
        // The section's words wait for the counts, since nothing may be waiting at all.
        expect(screen.queryByText(t("adminOverview.attention.title"))).toBeNull();
        expect(screen.queryByRole("list", { name: t("adminOverview.summary.label") })).toBeNull();
    });

    it("keeps one skeleton tile per total while loading, so the grid does not reflow", () => {
        api.useAdminOverview.mockReturnValue({ data: undefined, error: null, isPending: true });
        const { container } = render(<AdminOverviewPage language="de" />);
        const loadingTiles = container.querySelectorAll("[aria-busy] .grid-cols-2 > span").length;
        cleanup();

        renderLoaded();
        const totals = screen.getByRole("list", { name: t("adminOverview.summary.label") });
        expect(loadingTiles).toBe(within(totals).getAllByRole("listitem").length);
    });

    it("shows an error with retry instead of zero counts when unavailable", async () => {
        const refetch = vi.fn();
        api.useAdminOverview.mockReturnValue({
            data: undefined,
            error: new Error(t("adminOverview.errors.unavailable")),
            isPending: false,
            refetch,
        });

        render(<AdminOverviewPage language="de" />);

        expect(screen.getByRole("alert")).toHaveTextContent(t("adminOverview.unavailable"));
        expect(screen.queryByText("0")).toBeNull();
        expect(attentionSection()).toBeNull();
        expect(attentionSkeletons(document.body)).toHaveLength(0);
        // Service status does not depend on the counters loading.
        expect(screen.getByTestId("service-status-panel")).toBeTruthy();
        await userEvent.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalledTimes(1);
    });

    it("keeps the last snapshot visible and flags it when a refresh fails", () => {
        api.useAdminOverview.mockReturnValue({
            data: overview,
            error: new Error("refresh failed"),
            isPending: false,
        });

        render(<AdminOverviewPage language="de" />);

        expect(screen.getByRole("alert")).toHaveTextContent(t("adminOverview.errors.outOfDate"));
        expect(within(summaryTile("adminOverview.users.title")).getByText("12")).toBeTruthy();
        expect(attentionSection()).toBeTruthy();
    });

    it("shows the last 30 recorded days, each linking to its section's history", () => {
        renderLoaded();
        const trends = screen.getByRole("list", { name: t("adminOverview.trends.title") });
        const users = within(trends)
            .getByText(t("adminOverview.trends.figures.users"))
            .closest("a") as HTMLElement;

        expect(users).toHaveAttribute("href", "/de/admin/users/statistics#history");
        // A level leads with its change over the recorded days.
        expect(users).toHaveTextContent("+40");
        const created = within(trends)
            .getByText(t("adminOverview.trends.figures.productListingsCreated"))
            .closest("a") as HTMLElement;
        expect(created).toHaveAttribute("href", "/de/admin/product-listings/statistics#history");
        expect(within(trends).getByText(t("adminStatistics.history.gapKey"))).toBeTruthy();
    });

    it("signs a level that fell over the recorded days", () => {
        const days = adminOverviewFixture.trends.days;
        api.useAdminOverview.mockReturnValue({
            data: mapToAdminOverview({
                ...adminOverviewFixture,
                trends: {
                    ...adminOverviewFixture.trends,
                    days: days.map((entry, index) => ({ ...entry, users: 12500 - index * 10 })),
                },
            }),
            error: null,
            isPending: false,
        });
        render(<AdminOverviewPage language="de" />);

        const trends = screen.getByRole("list", { name: t("adminOverview.trends.title") });
        const users = within(trends)
            .getByText(t("adminOverview.trends.figures.users"))
            .closest("a") as HTMLElement;
        expect(users).toHaveTextContent(`−${(days.length - 1) * 10}`);
    });

    it("says when no day has been recorded yet", () => {
        api.useAdminOverview.mockReturnValue({
            data: mapToAdminOverview({
                ...adminOverviewFixture,
                trends: { ...adminOverviewFixture.trends, days: [] },
            }),
            error: null,
            isPending: false,
        });
        render(<AdminOverviewPage language="de" />);

        const section = screen.getByRole("region", { name: t("adminOverview.trends.title") });
        expect(within(section).getByText(t("adminStatistics.history.empty"))).toBeTruthy();
        expect(within(section).queryByRole("link")).toBeNull();
    });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    PublicListingSourceCoverageData,
    PublicListingSourceData,
    PublicListingSourceSearchCollectionData,
} from "@/client";
import { client } from "@/client/client.gen.ts";
import { stubMatchMedia } from "@/test/utils.tsx";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { DEALER_SEARCH_DEBOUNCE_MS } from "@/features/provider-directory/components/FindDealerSection.tsx";
import type { ProviderDirectorySearch } from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { ProviderDirectoryPage, providerCountryHref } from "../ProviderDirectoryPage.tsx";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@tanstack/react-router")>();
    return {
        ...actual,
        useNavigate: () => navigate,
        Link: ({
            children,
            to,
            search,
            params: _params,
            from: _from,
            resetScroll: _resetScroll,
            ...props
        }: {
            children: React.ReactNode;
            to?: string;
            search?: Record<string, string>;
            params?: unknown;
            from?: string;
            resetScroll?: boolean;
        } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
            <a href={`${to}${search ? `?${new URLSearchParams(search)}` : ""}`} {...props}>
                {children}
            </a>
        ),
    };
});

const counts = (dealers: number, auctionHouses = 0) => ({
    dealers,
    auctionHouses,
    marketplaces: 0,
    auctionPlatforms: 0,
});

function country(
    code: string,
    dealers: number,
    estimate?: number,
): PublicListingSourceCoverageData["byCountry"][number] {
    return {
        country: code,
        sources: counts(dealers),
        withoutSubdivision: counts(dealers),
        bySubdivision: [],
        ...(estimate !== undefined && {
            estimatedEligible: { dealers: estimate },
            estimatedAt: "2026-12-01T09:00:00Z",
        }),
    };
}

const COVERAGE: PublicListingSourceCoverageData = {
    asOf: "2026-12-08T12:00:00Z",
    total: counts(452),
    withoutCountry: counts(0),
    byCountry: [
        country("CH", 56, 40),
        country("DE", 200, 1000),
        country("FR", 149, 1100),
        country("JP", 47),
    ],
};

function source(name: string, overrides: Partial<PublicListingSourceData> = {}) {
    return {
        listingSourceId: `ls_${name}`,
        listingSourceSlugId: name.toLowerCase().replace(/\W+/g, "-"),
        name,
        type: "DEALER",
        operator: { name: `${name} GmbH`, partner: false },
        ...overrides,
    } satisfies PublicListingSourceData;
}

function page(
    items: PublicListingSourceData[],
    total: number,
    searchAfter?: string,
): PublicListingSourceSearchCollectionData {
    return { items, size: items.length, total, ...(searchAfter ? { searchAfter } : {}) };
}

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": status < 400 ? "application/json" : "application/problem+json" },
    });
}

const PROBLEM = { status: 503, title: "Unavailable", type: "about:blank" };

type Responses = {
    coverage?: () => Response;
    list?: (url: URL) => Response;
};

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
const originalConfig = client.getConfig();
let queryClient: QueryClient;

function respond({ coverage = () => json(COVERAGE), list }: Responses) {
    fetchMock.mockImplementation(async (request) => {
        const url = new URL(request.url);
        if (url.pathname === "/v1/listing-sources/coverage") return coverage();
        if (url.pathname === "/v1/listing-sources" && list) return list(url);
        return json(PROBLEM, 503);
    });
}

const listRequests = () =>
    fetchMock.mock.calls
        .map(([request]) => new URL(request.url))
        .filter((url) => url.pathname === "/v1/listing-sources");

function renderPage(search: ProviderDirectorySearch = {}) {
    const onSearchChange = vi.fn();
    const page = (next: ProviderDirectorySearch) => (
        <QueryClientProvider client={queryClient}>
            <ProviderDirectoryPage language="de" search={next} onSearchChange={onSearchChange} />
        </QueryClientProvider>
    );
    const { rerender } = render(page(search));
    return { onSearchChange, rerender: (next: ProviderDirectorySearch) => rerender(page(next)) };
}

beforeEach(() => {
    fetchMock.mockReset();
    navigate.mockReset();
    client.setConfig({ baseUrl: "https://api.test", fetch: fetchMock as typeof fetch });
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
    vi.useRealTimers();
    client.setConfig({ baseUrl: originalConfig.baseUrl, fetch: originalConfig.fetch });
    queryClient.clear();
});

describe("ProviderDirectoryPage", () => {
    it("states the monitored figures from the coverage snapshot", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage();

        expect(
            await screen.findByText(
                /Aura Historia erfasst das stetig wachsende Online-Angebot von 452 Händlern in 4 Ländern/,
            ),
        ).toBeInTheDocument();
        const header = screen.getByRole("banner");
        expect(within(header).getByRole("heading", { level: 1 })).toHaveTextContent(
            "Alle Anbieter, die wir durchsuchen, Land für Land.",
        );
        expect(within(header).getByText("Erfasste Händler").closest("div")).toHaveTextContent(
            "452",
        );
        expect(
            within(header).getByText("Auktionshäuser · noch nicht erfasst").closest("div"),
        ).toHaveTextContent("0");
        expect(screen.getByText(/Zahlen vom 8\. Dez\. 2026/)).toBeInTheDocument();
        // The map's legend ends with the explainer.
        expect(
            within(screen.getByRole("list", { name: "Legende" })).getByRole("button", {
                name: "So schätzen wir",
            }),
        ).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("lists the countries with dealers, most first, linking to their pages", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage();

        const section = (
            await screen.findByRole("heading", { name: "Händler nach Land." })
        ).closest("section") as HTMLElement;
        const rows = await within(section).findAllByRole("link");
        expect(rows.map((row) => row.textContent)).toEqual([
            expect.stringMatching(/^Deutschland.*ca\. 1\.000 geschätzt.*200/),
            expect.stringMatching(/^Frankreich.*ca\. 1\.100 geschätzt.*149/),
            expect.stringMatching(/^Schweiz.*ca\. 40 geschätzt.*56/),
            expect.stringMatching(/^Japan.*Keine Schätzung.*47/),
        ]);
        expect(rows[0]).toHaveAttribute("href", "/de/providers/in/deutschland");
        expect(rows[0]).toHaveAccessibleName("Deutschland: 200 Händler von geschätzt rund 1.000");
        expect(rows[3]).toHaveAccessibleName("Japan: 47 Händler, noch ohne Schätzung");
        expect(rows[3].querySelector("[data-swatch]")).toHaveAttribute("data-swatch", "noEstimate");

        fireEvent.click(rows[1]);
        expect(navigate).toHaveBeenCalledWith({ href: "/de/providers/in/frankreich" });
    });

    it("shows the monitored dealers with their location and a crawlable next page", async () => {
        respond({
            list: (url) =>
                url.searchParams.get("searchAfter") === "cursor-2"
                    ? json(page([source("Zeitlos")], 3))
                    : json(
                          page(
                              [
                                  source("Antik & Stil", { country: "DE", subdivision: "DE-BY" }),
                                  source("Brocante du Midi", { country: "FR" }),
                              ],
                              3,
                              "cursor-2",
                          ),
                      ),
        });
        renderPage();

        expect(await screen.findByText("Antik & Stil")).toBeInTheDocument();
        expect(await screen.findByText("Bayern, Deutschland")).toBeInTheDocument();
        expect(screen.getByText("Frankreich", { selector: "span.truncate" })).toBeInTheDocument();
        expect(screen.getByText("3 Händler gefunden")).toBeInTheDocument();

        const [first] = listRequests();
        expect(first.searchParams.get("ingested")).toBe("true");
        expect(first.searchParams.getAll("type")).toEqual(["DEALER"]);

        const more = screen.getByRole("link", { name: "Weitere Händler anzeigen" });
        expect(more).toHaveAttribute("href", ".?after=cursor-2");
        fireEvent.click(more);

        expect(await screen.findByText("Zeitlos")).toBeInTheDocument();
        expect(listRequests().at(-1)?.searchParams.get("searchAfter")).toBe("cursor-2");
        expect(
            screen.queryByRole("link", { name: "Weitere Händler anzeigen" }),
        ).not.toBeInTheDocument();
        // The link went away with the last page: focus moved to the first new card.
        await waitFor(() => expect(screen.getByRole("link", { name: "Zeitlos" })).toHaveFocus());
    });

    it("keeps the cards and the link when the next page fails", async () => {
        let failNext = true;
        respond({
            list: (url) =>
                url.searchParams.get("searchAfter")
                    ? failNext
                        ? json(PROBLEM, 503)
                        : json(page([source("Zeitlos")], 2))
                    : json(page([source("Antik & Stil")], 2, "cursor-2")),
        });
        renderPage();

        fireEvent.click(await screen.findByRole("link", { name: "Weitere Händler anzeigen" }));
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Die nächsten Händler konnten nicht geladen werden.",
        );
        expect(screen.getByText("Antik & Stil")).toBeInTheDocument();

        failNext = false;
        fireEvent.click(screen.getByRole("link", { name: "Weitere Händler anzeigen" }));
        expect(await screen.findByText("Zeitlos")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("sends the name and the country with the list request", async () => {
        respond({ list: () => json(page([source("Galerie Bellini")], 1)) });
        renderPage({ q: "Galerie", country: "IT" as never });

        expect(await screen.findByText("Galerie Bellini")).toBeInTheDocument();
        const [request] = listRequests();
        expect(request.searchParams.get("query")).toBe("Galerie");
        expect(request.searchParams.get("country")).toBe("IT");
        expect(request.searchParams.get("ingested")).toBe("true");
    });

    it("offers the first dealers when a later page cannot be loaded", async () => {
        respond({
            list: () => json({ status: 400, title: "Bad Request", type: "about:blank" }, 400),
        });
        renderPage({ q: "Antik", after: "stale" });

        const alert = await screen.findByRole("alert");
        expect(
            within(alert).getByRole("link", { name: "Die ersten Händler anzeigen" }),
        ).toHaveAttribute("href", ".?q=Antik");
        // A 4xx is not retried: one request only.
        expect(listRequests()).toHaveLength(1);
    });

    it("shows the name the URL holds when a link changes it", async () => {
        respond({ list: () => json(page([source("Antik & Stil")], 1)) });
        const { rerender } = renderPage({ q: "Antik" });
        await screen.findByText("Antik & Stil");
        const field = screen.getByRole("searchbox", { name: "Name des Händlers" });
        expect(field).toHaveValue("Antik");

        rerender({ country: "FR" as never });
        expect(field).toHaveValue("");
        rerender({ q: "Maison" });
        expect(field).toHaveValue("Maison");
    });

    it("starts after the continuation a crawler followed", async () => {
        respond({ list: () => json(page([source("Zeitlos")], 3)) });
        renderPage({ after: "cursor-2" });

        expect(await screen.findByText("Zeitlos")).toBeInTheDocument();
        expect(listRequests()[0].searchParams.get("searchAfter")).toBe("cursor-2");
    });

    it("searches by name after a pause and narrows by country at once", async () => {
        respond({ list: () => json(page([source("Antik & Stil")], 1)) });
        const { onSearchChange } = renderPage();
        await screen.findByText("Antik & Stil");

        vi.useFakeTimers();
        fireEvent.change(screen.getByRole("searchbox", { name: "Name des Händlers" }), {
            target: { value: " Galerie " },
        });
        expect(onSearchChange).not.toHaveBeenCalled();
        act(() => vi.advanceTimersByTime(DEALER_SEARCH_DEBOUNCE_MS));
        expect(onSearchChange).toHaveBeenCalledWith({ q: "Galerie" });
        vi.useRealTimers();

        stubMatchMedia(() => true);
        fireEvent.click(screen.getByRole("button", { name: "Land: Alle Länder" }));
        const options = await screen.findAllByRole("option");
        expect(options.map((option) => option.textContent?.replace(/[A-Z]{2}$/, ""))).toEqual([
            "Alle Länder",
            "Deutschland",
            "Frankreich",
            "Japan",
            "Schweiz",
        ]);
        fireEvent.click(screen.getByRole("option", { name: /^Frankreich/ }));
        expect(onSearchChange).toHaveBeenLastCalledWith({ country: "FR" });
        vi.unstubAllGlobals();
    });

    it("says when no listed dealer matches and offers to suggest it", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage({ q: "Casa Ybycuí", country: "DE" as never });

        expect(
            await screen.findByRole("heading", { name: "Kein gelisteter Händler passt." }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Kein Händlername enthält „Casa Ybycuí“ in diesem Land: Deutschland. Vielleicht ist er noch nicht gelistet.",
            ),
        ).toBeInTheDocument();
        const suggest = screen.getByRole("link", { name: "Diesen Händler vorschlagen" });
        const href = new URL(suggest.getAttribute("href") ?? "");
        expect(href.protocol).toBe("mailto:");
        expect(href.searchParams.get("subject")).toBe("Händlervorschlag: Deutschland");
        expect(href.searchParams.get("body")).toBe(
            "Name des Händlers: Casa Ybycuí\nWebsite: \nLand: Deutschland",
        );
    });

    it("says when no dealer of the chosen country is listed", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage({ country: "PL" as never });

        expect(
            await screen.findByText("Für dieses Land ist noch kein Händler gelistet: Polen."),
        ).toBeInTheDocument();
        const panel = screen.getByRole("heading", { name: "Kein gelisteter Händler passt." })
            .parentElement as HTMLElement;
        const suggest = within(panel).getByRole("link", { name: "Händler vorschlagen" });
        expect(new URL(suggest.getAttribute("href") ?? "").searchParams.get("subject")).toBe(
            "Händlervorschlag: Polen",
        );
    });

    it("says that nothing is listed when neither a name nor a country is chosen", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage();

        expect(await screen.findByText("Hier ist noch kein Händler gelistet.")).toBeInTheDocument();
    });

    it("keeps the page when the list fails, with Try again", async () => {
        let fail = true;
        respond({
            list: () => (fail ? json(PROBLEM, 503) : json(page([source("Antik & Stil")], 1))),
        });
        renderPage();

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("Das Verzeichnis konnte nicht geladen werden.");
        expect(screen.getByRole("heading", { name: "Händler nach Land." })).toBeInTheDocument();

        fail = false;
        fireEvent.click(within(alert).getByRole("button", { name: "Erneut versuchen" }));
        expect(await screen.findByText("Antik & Stil")).toBeInTheDocument();
    });

    it("still lists dealers when the figures fail", async () => {
        respond({
            coverage: () => json(PROBLEM, 503),
            list: () => json(page([source("Antik & Stil")], 1)),
        });
        renderPage();

        expect(await screen.findByText("Antik & Stil")).toBeInTheDocument();
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Die Zahlen konnten nicht geladen werden.",
        );
        expect(
            screen.getByText(/Aura Historia erfasst das Online-Angebot von Händlern Land für Land/),
        ).toBeInTheDocument();
        expect(screen.queryByText("Erfasste Händler")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: "Händler nach Land." }),
        ).not.toBeInTheDocument();
    });

    it("says that auction houses are not covered yet when they are chosen", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage();
        await screen.findByRole("heading", { name: "Händler nach Land." });

        const auctionHouses = screen.getByRole("button", { name: /^Auktionshäuser/ });
        fireEvent.click(auctionHouses);

        expect(auctionHouses).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByText("Auktionshäuser sind noch nicht erfasst.")).toBeInTheDocument();
        // The explainer speaks of dealers only, so the auction-house legend leaves it out.
        expect(
            within(screen.getByRole("list", { name: "Legende" })).queryByRole("button", {
                name: "So schätzen wir",
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: "Händler nach Land." }),
        ).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Händler anzeigen" }));
        const dealers = screen.getByRole("button", { name: /^Händler/ });
        expect(dealers).toHaveAttribute("aria-pressed", "true");
        expect(dealers).toHaveFocus();
        expect(screen.getByRole("heading", { name: "Händler nach Land." })).toBeInTheDocument();
    });

    it("offers a suggestion e-mail and the partner application", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage();

        const section = screen
            .getByRole("heading", { name: "Fehlt ein Händler?" })
            .closest("section") as HTMLElement;
        const suggest = within(section).getByRole("link", { name: "Händler vorschlagen" });
        expect(suggest.getAttribute("href")).toMatch(
            /^mailto:contact@aura-historia\.com\?subject=H%C3%A4ndlervorschlag&body=/,
        );
        expect(within(section).getByRole("link", { name: "Als Partner bewerben" })).toHaveAttribute(
            "href",
            "/$lng/partner-program/apply",
        );
        expect(
            within(section).getByText("Oder schreiben Sie an contact@aura-historia.com"),
        ).toBeInTheDocument();
        await waitFor(() => expect(listRequests()).toHaveLength(1));
    });
});

describe("providerCountryHref", () => {
    it("leads to the country's page, by its slug in the page language", () => {
        expect(
            providerCountryHref("en", {
                code: "US" as CountryCode,
                name: "United States",
                slug: "united-states",
            }),
        ).toBe("/en/providers/in/united-states");
    });
});

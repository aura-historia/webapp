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
    render(
        <QueryClientProvider client={queryClient}>
            <ProviderDirectoryPage language="de" search={search} onSearchChange={onSearchChange} />
        </QueryClientProvider>,
    );
    return { onSearchChange };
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
                /Aura Historia erfasst das Online-Angebot von 452 Händler in 4 Ländern/,
            ),
        ).toBeInTheDocument();
        const header = screen.getByRole("banner");
        expect(within(header).getByRole("heading", { level: 1 })).toHaveTextContent(
            "Jeder Händler, den wir durchsuchen, Land für Land.",
        );
        expect(within(header).getByText("Erfasste Händler").closest("div")).toHaveTextContent(
            "452",
        );
        expect(
            within(header).getByText("Auktionshäuser · noch nicht erfasst").closest("div"),
        ).toHaveTextContent("0");
        expect(screen.getByText(/Zahlen vom 8\. Dez\. 2026/)).toBeInTheDocument();
    });

    it("lists the countries with dealers, most first, linking to their dealers", async () => {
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
        expect(rows[0]).toHaveAttribute("href", "/de/providers?country=DE#find-dealer");
        expect(rows[3].querySelector("[data-swatch]")).toHaveAttribute("data-swatch", "noEstimate");

        fireEvent.click(rows[1]);
        expect(navigate).toHaveBeenCalledWith({ href: "/de/providers?country=FR#find-dealer" });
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
        expect(more).toHaveAttribute("href", "/$lng/providers?after=cursor-2");
        fireEvent.click(more);

        expect(await screen.findByText("Zeitlos")).toBeInTheDocument();
        expect(listRequests().at(-1)?.searchParams.get("searchAfter")).toBe("cursor-2");
        expect(
            screen.queryByRole("link", { name: "Weitere Händler anzeigen" }),
        ).not.toBeInTheDocument();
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

        const select = screen.getByRole("combobox", { name: "Land" });
        expect(
            within(select)
                .getAllByRole("option")
                .map((option) => option.textContent),
        ).toEqual(["Alle Länder", "Deutschland", "Frankreich", "Japan", "Schweiz"]);
        fireEvent.change(select, { target: { value: "FR" } });
        expect(onSearchChange).toHaveBeenLastCalledWith({ country: "FR" });
    });

    it("says when no listed dealer matches and offers to suggest it", async () => {
        respond({ list: () => json(page([], 0)) });
        renderPage({ q: "Casa Ybycuí", country: "DE" as never });

        expect(
            await screen.findByRole("heading", { name: "Kein gelisteter Händler passt." }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Kein Händlername enthält „Casa Ybycuí“. Vielleicht ist er noch nicht gelistet.",
            ),
        ).toBeInTheDocument();
        const suggest = screen.getByRole("link", { name: "Diesen Händler vorschlagen" });
        const href = new URL(suggest.getAttribute("href") ?? "");
        expect(href.protocol).toBe("mailto:");
        expect(href.searchParams.get("subject")).toBe("Händlervorschlag");
        expect(href.searchParams.get("body")).toBe(
            "Name des Händlers: Casa Ybycuí\nWebsite: \nLand: Deutschland",
        );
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
        expect(
            screen.queryByRole("heading", { name: "Händler nach Land." }),
        ).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Händler anzeigen" }));
        expect(screen.getByRole("button", { name: /^Händler/ })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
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
    it("leads to the country's dealers in Find a dealer", () => {
        expect(providerCountryHref("en", "US" as never)).toBe(
            "/en/providers?country=US#find-dealer",
        );
    });
});

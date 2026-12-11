import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    PublicListingSourceCoverageData,
    PublicListingSourceData,
    PublicListingSourceSearchCollectionData,
} from "@/client";
import { client } from "@/client/client.gen.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { loadPlaceLocative } from "@/data/internal/geography/PlaceLocative.ts";
import {
    countryPlacesQueryOptions,
    subdivisionPlacesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import { providerCoverageQueryOptions } from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import {
    type PlaceTrail,
    resolveCountrySlug,
    resolveRegionSlugs,
} from "@/features/provider-directory/lib/placeDirectory.ts";
import type { ProviderPlaceSearch } from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { stubMatchMedia } from "@/test/utils.tsx";
import { ProviderPlacePage } from "../ProviderPlacePage.tsx";

vi.mock("@tanstack/react-router", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@tanstack/react-router")>();
    return {
        ...actual,
        useNavigate: () => vi.fn(),
        Link: ({
            children,
            to,
            search,
            params,
            from: _from,
            resetScroll: _resetScroll,
            ...props
        }: {
            children: React.ReactNode;
            to?: string;
            search?: Record<string, string>;
            params?: true | ((current: Record<string, string>) => Record<string, string>);
            from?: string;
            resetScroll?: boolean;
        } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
            const resolved = typeof params === "function" ? params({ lng: "de" }) : { lng: "de" };
            const path = (to ?? "")
                .replace("$lng", resolved.lng)
                .replace(/\/\$$/, `/${resolved._splat}`);
            return (
                <a href={`${path}${search ? `?${new URLSearchParams(search)}` : ""}`} {...props}>
                    {children}
                </a>
            );
        },
    };
});

const counts = (dealers: number) => ({
    dealers,
    auctionHouses: 0,
    marketplaces: 0,
    auctionPlatforms: 0,
});

const COVERAGE: PublicListingSourceCoverageData = {
    asOf: "2026-12-08T12:00:00Z",
    total: counts(651),
    withoutCountry: counts(0),
    byCountry: [
        {
            country: "AT",
            sources: counts(160),
            withoutSubdivision: counts(160),
            bySubdivision: [],
            estimatedEligible: { dealers: 170 },
            estimatedAt: "2026-12-01T09:00:00Z",
        },
        {
            country: "DE",
            sources: counts(240),
            withoutSubdivision: counts(2),
            bySubdivision: [
                { subdivision: "DE-BE", sources: counts(86) },
                { subdivision: "DE-BY", sources: counts(136) },
                { subdivision: "DE-HB", sources: counts(16) },
            ],
            estimatedEligible: { dealers: 1035 },
            estimatedAt: "2026-12-01T09:00:00Z",
        },
        {
            country: "FR",
            sources: counts(204),
            withoutSubdivision: counts(0),
            bySubdivision: [
                { subdivision: "FR-75C", sources: counts(7) },
                { subdivision: "FR-BRE", sources: counts(45) },
                { subdivision: "FR-IDF", sources: counts(152) },
            ],
        },
        {
            country: "JP",
            sources: counts(47),
            withoutSubdivision: counts(47),
            bySubdivision: [],
        },
        {
            country: "IT",
            sources: counts(0),
            withoutSubdivision: counts(0),
            bySubdivision: [],
            estimatedEligible: { dealers: 595 },
            estimatedAt: "2026-12-01T09:00:00Z",
        },
    ].sort((a, b) => (a.country < b.country ? -1 : 1)),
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
        headers: { "Content-Type": "application/json" },
    });
}

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
const originalConfig = client.getConfig();
let queryClient: QueryClient;

function respond(list: (url: URL) => Response = () => json(page([], 0))) {
    fetchMock.mockImplementation(async (request) => {
        const url = new URL(request.url);
        if (url.pathname === "/v1/listing-sources/coverage") return json(COVERAGE);
        return list(url);
    });
}

const listRequests = () =>
    fetchMock.mock.calls
        .map(([request]) => new URL(request.url))
        .filter((url) => url.pathname === "/v1/listing-sources");

async function trailOf(path: string): Promise<PlaceTrail> {
    const [countrySlug, ...regionSlugs] = path.split("/");
    const countries = await queryClient.fetchQuery(countryPlacesQueryOptions("de"));
    const country = resolveCountrySlug(countrySlug, countries);
    if (!country) throw new Error(`No country ${countrySlug}`);
    const subdivisions = await queryClient.fetchQuery(
        subdivisionPlacesQueryOptions("de", country.code as CountryCode),
    );
    const regions = resolveRegionSlugs(regionSlugs, subdivisions);
    if (!regions) throw new Error(`No regions ${path}`);
    return { country, regions };
}

async function renderPlace(path: string, search: ProviderPlaceSearch = {}) {
    const trail = await trailOf(path);
    const place = trail.regions.at(-1) ?? trail.country;
    const locative = await loadPlaceLocative("de", place.code, place.name);
    // The route loader waits for the snapshot before the page renders.
    await queryClient.prefetchQuery(providerCoverageQueryOptions());
    render(
        <QueryClientProvider client={queryClient}>
            <ProviderPlacePage
                language="de"
                trail={trail}
                locative={locative}
                search={search}
                onSearchChange={vi.fn()}
            />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    fetchMock.mockReset();
    respond();
    client.setConfig({ baseUrl: "https://api.test", fetch: fetchMock as typeof fetch });
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
    client.setConfig({ baseUrl: originalConfig.baseUrl, fetch: originalConfig.fetch });
    queryClient.clear();
    vi.unstubAllGlobals();
});

describe("ProviderPlacePage", () => {
    it("shows a country's figures, its regions and its dealers, A to Z", async () => {
        respond(() =>
            json(page([source("Antik & Stil", { country: "DE", subdivision: "DE-BY" })], 240)),
        );
        stubMatchMedia(() => true);
        await renderPlace("deutschland");

        const breadcrumb = screen.getByRole("navigation", { name: "Brotkrümelnavigation" });
        expect(
            within(breadcrumb).getByRole("link", { name: "Anbieterverzeichnis" }),
        ).toHaveAttribute("href", "/de/providers");
        expect(within(breadcrumb).getByRole("link", { name: "Deutschland" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(
            screen.getByRole("heading", { level: 1, name: "Händler in Deutschland." }),
        ).toBeInTheDocument();

        expect(
            await screen.findByText(
                "Aura Historia erfasst das Online-Angebot von 240 Händlern in Deutschland, verteilt auf 3 Regionen.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("~1.035")).toBeInTheDocument();
        expect(
            screen.getByText(
                /Etwa 23 % der Händler, die wir in Deutschland als infrage kommend schätzen\./,
            ),
        ).toBeInTheDocument();
        // "How we estimate" opens the explainer, dated with the country's estimate.
        await userEvent.click(screen.getByRole("button", { name: "So schätzen wir" }));
        const explainer = await screen.findByRole("dialog", { name: "So schätzen wir." });
        expect(within(explainer).getByTestId("coverage-estimate-note")).toHaveTextContent(
            "Deutschland: geschätzt im Dezember 2026.",
        );
        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        const regions = within(screen.getByRole("list", { name: "Regionen" }));
        expect(regions.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
            "/de/providers/in/deutschland/bayern",
            "/de/providers/in/deutschland/berlin",
            "/de/providers/in/deutschland/bremen",
        ]);
        expect(regions.getByRole("link", { name: "Bayern: 136 Händler" })).toBeInTheDocument();
        expect(regions.getByText("Region noch nicht bekannt")).toBeInTheDocument();

        expect(await screen.findByText("Antik & Stil")).toBeInTheDocument();
        expect(await screen.findByText("Bayern, Deutschland")).toBeInTheDocument();
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
        // A country's list takes in every region's dealers.
        expect(
            screen.getByText(
                "Von A bis Z. Die Seite jedes Händlers zeigt die Objekte, die wir auf seiner Website gefunden haben.",
            ),
        ).toBeInTheDocument();
        const [request] = listRequests();
        expect(request.searchParams.get("ingested")).toBe("true");
        expect(request.searchParams.get("country")).toBe("DE");
        expect(request.searchParams.has("subdivision")).toBe(false);

        const others = within(
            screen.getByRole("navigation", { name: "Händler in anderen Ländern" }),
        );
        expect(others.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Frankreich204",
            "Österreich160",
            "Japan47",
            "Alle Länder",
        ]);

        const suggest = screen.getByRole("link", { name: "Händler vorschlagen" });
        const href = new URL(suggest.getAttribute("href") ?? "");
        expect(href.searchParams.get("subject")).toBe("Händlervorschlag: Deutschland");
        expect(href.searchParams.get("body")).toBe(
            "Name des Händlers: \nWebsite: \nLand: Deutschland",
        );
    });

    it("goes straight to the dealers of a country without region data or estimate", async () => {
        await renderPlace("japan");

        expect(
            await screen.findByText(
                "Aura Historia erfasst das Online-Angebot von 47 Händlern in Japan.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Noch keine Schätzung")).toBeInTheDocument();
        expect(screen.queryByRole("list", { name: "Regionen" })).not.toBeInTheDocument();
        expect(screen.queryByText(/als infrage kommend schätzen/)).not.toBeInTheDocument();
        await waitFor(() => expect(listRequests()).toHaveLength(1));
    });

    it("fixes a region page's list to its region and links the other regions", async () => {
        respond(() =>
            json(page([source("Antik & Stil", { country: "DE", subdivision: "DE-BY" })], 1)),
        );
        await renderPlace("deutschland/bayern");

        const breadcrumb = screen.getByRole("navigation", { name: "Brotkrümelnavigation" });
        expect(within(breadcrumb).getByRole("link", { name: "Deutschland" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland",
        );
        expect(
            screen.getByRole("heading", { level: 1, name: "Händler in Bayern." }),
        ).toBeInTheDocument();
        expect(
            await screen.findByText(
                "Aura Historia erfasst das Online-Angebot von 136 Händlern in Bayern.",
            ),
        ).toBeInTheDocument();
        expect(screen.queryByText("~1.035")).not.toBeInTheDocument();
        expect(await screen.findByText("Antik & Stil")).toBeInTheDocument();

        const [request] = listRequests();
        expect(request.searchParams.get("country")).toBe("DE");
        expect(request.searchParams.get("subdivision")).toBe("DE-BY");

        const others = within(screen.getByRole("navigation", { name: "Weitere Regionen" }));
        expect(others.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
            "/de/providers/in/deutschland/berlin",
            "/de/providers/in/deutschland/bremen",
        ]);
        expect(
            screen.getByRole("heading", { name: "Alle Händler in Bayern." }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("searchbox", { name: "Einen Händler in Bayern finden" }),
        ).toBeVisible();
        expect(
            screen.getByRole("heading", { name: "Fehlt ein Händler in Bayern?" }),
        ).toBeInTheDocument();
        const suggest = screen.getByRole("link", { name: "Händler vorschlagen" });
        expect(new URL(suggest.getAttribute("href") ?? "").searchParams.get("subject")).toBe(
            "Händlervorschlag: Bayern, Deutschland",
        );
    });

    it("leads from a region to its nested places and lists its own dealers apart", async () => {
        await renderPlace("frankreich/ile-de-france");

        const nested = within(await screen.findByRole("list", { name: "Regionen" }));
        expect(nested.getByRole("link", { name: "Paris: 7 Händler" })).toHaveAttribute(
            "href",
            "/de/providers/in/frankreich/ile-de-france/paris",
        );
        expect(
            screen.getByText(
                /Händler, die in einem der Orte oben ansässig sind, stehen auf der Seite dieses Ortes\./,
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Aura Historia erfasst das Online-Angebot von 159 Händlern in Île-de-France, verteilt auf 1 Region.",
            ),
        ).toBeInTheDocument();
        await waitFor(() => expect(listRequests()).toHaveLength(1));
        expect(listRequests()[0].searchParams.get("subdivision")).toBe("FR-IDF");
    });

    it("lists no dealers of its own for a region whose dealers all sit in nested places", async () => {
        const nestedOnly = {
            ...COVERAGE,
            // The snapshot's parts must add up: France loses the 152 dealers of Île-de-France.
            total: counts(651 - 152),
            byCountry: COVERAGE.byCountry.map((entry) =>
                entry.country === "FR"
                    ? {
                          ...entry,
                          sources: counts(52),
                          bySubdivision: [
                              { subdivision: "FR-75C", sources: counts(7) },
                              { subdivision: "FR-BRE", sources: counts(45) },
                          ],
                      }
                    : entry,
            ),
        };
        fetchMock.mockImplementation(async (request) =>
            new URL(request.url).pathname.endsWith("/coverage")
                ? json(nestedOnly)
                : json(page([], 0)),
        );
        await renderPlace("frankreich/ile-de-france");

        expect(await screen.findByRole("link", { name: "Paris: 7 Händler" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: /Alle Händler/ })).not.toBeInTheDocument();
        expect(listRequests()).toHaveLength(0);
        expect(
            within(screen.getByRole("navigation", { name: "Weitere Regionen" })).getByRole("link", {
                name: "Bretagne: 45 Händler",
            }),
        ).toBeInTheDocument();
    });

    it("says a place has no dealers yet and lists none", async () => {
        await renderPlace("italien");

        expect(
            await screen.findByRole("heading", { name: "Noch keine Händler in Italien gelistet." }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { level: 1, name: "Händler in Italien." }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Die 4 Länder ansehen, die wir abdecken" }),
        ).toHaveAttribute("href", "/de/providers");
        const suggest = screen.getByRole("link", { name: "Händler vorschlagen" });
        expect(new URL(suggest.getAttribute("href") ?? "").searchParams.get("subject")).toBe(
            "Händlervorschlag: Italien",
        );
        expect(screen.queryByRole("heading", { name: /Alle Händler/ })).not.toBeInTheDocument();
        expect(listRequests()).toHaveLength(0);
    });

    it("still lists the dealers when the figures cannot be loaded", async () => {
        fetchMock.mockImplementation(async (request) => {
            const url = new URL(request.url);
            if (url.pathname === "/v1/listing-sources/coverage") return json({}, 503);
            return json(page([source("Antik & Stil")], 1));
        });
        await renderPlace("deutschland");

        expect(await screen.findByText("Antik & Stil")).toBeInTheDocument();
        expect(
            await screen.findByRole("heading", {
                name: "Die Zahlen konnten nicht geladen werden.",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Alle Händler in Deutschland, deren Online-Angebot Aura Historia erfasst, von A bis Z.",
            ),
        ).toBeInTheDocument();
    });

    it("names the place when a name matches no dealer there", async () => {
        await renderPlace("deutschland/bayern", { q: "Casa" });

        expect(
            await screen.findByText(
                "Kein Händler in Bayern hat „Casa“ im Namen. Vielleicht ist er noch nicht gelistet.",
            ),
        ).toBeInTheDocument();
        expect(listRequests()[0].searchParams.get("query")).toBe("Casa");
    });

    it("pages the A–Z list with a crawlable link that appends the next dealers", async () => {
        respond((url) =>
            url.searchParams.get("searchAfter") === "cursor-2"
                ? json(page([source("Zeitlos")], 2))
                : json(page([source("Antik & Stil")], 2, "cursor-2")),
        );
        await renderPlace("deutschland");

        const more = await screen.findByRole("link", { name: "Weitere Händler anzeigen" });
        expect(more).toHaveAttribute("href", ".?after=cursor-2");
        fireEvent.click(more);

        expect(await screen.findByText("Zeitlos")).toBeInTheDocument();
        expect(listRequests().at(-1)?.searchParams.get("searchAfter")).toBe("cursor-2");
        expect(listRequests().at(-1)?.searchParams.get("country")).toBe("DE");
    });

    it("keeps a region page's next dealers in its region", async () => {
        respond((url) =>
            url.searchParams.get("searchAfter") === "cursor-2"
                ? json(page([source("Zeitlos")], 2))
                : json(page([source("Antik & Stil")], 2, "cursor-2")),
        );
        await renderPlace("deutschland/bayern");

        fireEvent.click(await screen.findByRole("link", { name: "Weitere Händler anzeigen" }));

        expect(await screen.findByText("Zeitlos")).toBeInTheDocument();
        const next = listRequests().at(-1);
        expect(next?.searchParams.get("searchAfter")).toBe("cursor-2");
        expect(next?.searchParams.get("subdivision")).toBe("DE-BY");
    });
});

import { QueryClient } from "@tanstack/react-query";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicListingSourceCoverageData } from "@/client";
import { client } from "@/client/client.gen.ts";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import { subdivisionNamesQueryOptions } from "@/features/geography/api/placeQueries.ts";
import {
    providerCoverageQueryOptions,
    providerDirectoryListQueryOptions,
} from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import {
    type PlacePageHeadData,
    placeAlternatePaths,
} from "@/features/provider-directory/lib/placeHeadMeta.ts";
import {
    type ProviderPlaceSearch,
    validateProviderPlaceSearch,
} from "@/features/provider-directory/lib/providerDirectorySearch.ts";

vi.mock("@/env", () => ({ env: { VITE_APP_URL: "https://aura-historia.test" } }));
vi.mock("@/env.ts", () => ({ env: { VITE_APP_URL: "https://aura-historia.test" } }));

const { Route } = await import("@/routes/$lng.providers.in.$.tsx");

type Loader = (options: {
    context: { queryClient: QueryClient };
    params: { lng: string; _splat?: string };
    location: { search: Record<string, unknown> };
    cause: "enter" | "stay" | "preload";
}) => Promise<PlacePageHeadData>;

type Head = (options: {
    params: { lng: string };
    loaderData?: PlacePageHeadData;
    match: { search: ProviderPlaceSearch };
}) => {
    meta?: Array<Record<string, string>>;
    links?: Array<Record<string, string>>;
    scripts?: Array<{ type: string; children: string }>;
};

const loader = Route.options.loader as unknown as Loader;
const head = Route.options.head as unknown as Head;

const counts = (dealers: number) => ({
    dealers,
    auctionHouses: 0,
    marketplaces: 0,
    auctionPlatforms: 0,
});

const COVERAGE: PublicListingSourceCoverageData = {
    asOf: "2026-12-08T12:00:00Z",
    total: counts(369),
    withoutCountry: counts(0),
    byCountry: [
        {
            country: "DE",
            sources: counts(138),
            withoutSubdivision: counts(2),
            bySubdivision: [{ subdivision: "DE-BY", sources: counts(136) }],
            estimatedEligible: { dealers: 1035 },
            estimatedAt: "2026-12-01T09:00:00Z",
        },
        {
            country: "FR",
            sources: counts(231),
            withoutSubdivision: counts(0),
            bySubdivision: [{ subdivision: "FR-75C", sources: counts(231) }],
        },
    ],
};

const LIST = {
    items: [
        {
            listingSourceId: "ls_1",
            listingSourceSlugId: "antik-stil",
            name: "Antik & Stil",
            type: "DEALER",
            country: "DE",
            subdivision: "DE-BY",
            operator: { name: "Antik & Stil GmbH", partner: false },
        },
    ],
    size: 1,
    total: 1,
    searchAfter: "cursor-2",
};

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
const originalConfig = client.getConfig();
let queryClient: QueryClient;

function json(body: unknown): Response {
    return new Response(JSON.stringify(body), {
        headers: { "Content-Type": "application/json" },
    });
}

const listRequests = () =>
    fetchMock.mock.calls
        .map(([request]) => new URL(request.url))
        .filter((url) => url.pathname === "/v1/listing-sources");

function load(lng: string, splat: string | undefined, search: Record<string, unknown> = {}) {
    return loader({
        context: { queryClient },
        params: { lng, _splat: splat },
        location: { search },
        cause: "enter",
    });
}

async function expectNotFound(promise: Promise<unknown>) {
    const error = await promise.then(
        () => undefined,
        (reason: unknown) => reason,
    );
    expect(isNotFound(error)).toBe(true);
}

beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (request) =>
        new URL(request.url).pathname.endsWith("/coverage") ? json(COVERAGE) : json(LIST),
    );
    client.setConfig({ baseUrl: "https://api.test", fetch: fetchMock as typeof fetch });
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
    client.setConfig({ baseUrl: originalConfig.baseUrl, fetch: originalConfig.fetch });
    queryClient.clear();
});

describe("the provider place route", () => {
    it("resolves a country page and loads its dealers, figures and region names", async () => {
        const data = await load("de", "deutschland");

        expect(data.trail.country).toEqual({
            code: "DE",
            name: "Deutschland",
            slug: "deutschland",
        });
        expect(data.trail.regions).toEqual([]);
        expect(data.indexable).toBe(true);

        const list = providerDirectoryListQueryOptions({
            types: ["DEALER"],
            country: "DE" as CountryCode,
        });
        expect(queryClient.getQueryData(list.queryKey)?.pages).toHaveLength(1);
        expect(
            queryClient.getQueryData(
                subdivisionNamesQueryOptions("de", ["DE-BY" as SubdivisionCode]).queryKey,
            ),
        ).toEqual({ "DE-BY": "Bayern" });
        const [request] = listRequests();
        expect(request.searchParams.get("ingested")).toBe("true");
        expect(request.searchParams.getAll("type")).toEqual(["DEALER"]);
        expect(request.searchParams.get("country")).toBe("DE");
        expect(request.searchParams.has("subdivision")).toBe(false);
    });

    it("resolves a region page in the page language and filters the list by its code", async () => {
        const data = await load("en", "germany/bavaria", { q: " Antik ", country: "FR" });

        expect(data.trail.regions.map((region) => region.code)).toEqual(["DE-BY"]);
        const [request] = listRequests();
        expect(request.searchParams.get("country")).toBe("DE");
        expect(request.searchParams.get("subdivision")).toBe("DE-BY");
        expect(request.searchParams.get("query")).toBe("Antik");
    });

    it("resolves nested regions, one level after the other", async () => {
        const data = await load("fr", "france/ile-de-france/paris");

        expect(data.trail.regions.map((region) => region.code)).toEqual(["FR-IDF", "FR-75C"]);
        expect(data.indexable).toBe(true);
    });

    it("answers 404 for an unknown slug or a place at the wrong level", async () => {
        await expectNotFound(load("en", "atlantis"));
        await expectNotFound(load("en", "germany/atlantis"));
        await expectNotFound(load("en", "deutschland/ile-de-france"));
        await expectNotFound(load("en", "germany/ile-de-france"));
        await expectNotFound(load("en", "france/paris"));
        await expectNotFound(load("en", "germany//bavaria"));
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("sends `/providers/in` without a place to the directory", async () => {
        for (const splat of [undefined, "", "/"]) {
            const error = await load("en", splat).then(
                () => undefined,
                (reason: unknown) => reason,
            );
            expect(isRedirect(error)).toBe(true);
            expect((error as { options: Record<string, unknown> }).options).toMatchObject({
                to: "/$lng/providers",
                params: { lng: "en" },
                statusCode: 301,
            });
        }
    });

    it("redirects another language's slugs to this language's, keeping the search", async () => {
        for (const [lng, splat, target] of [
            ["de", "germany/lower-saxony", "deutschland/niedersachsen"],
            ["en", "deutschland", "germany"],
            ["fr", "france/ile-de-france/paris", "france/ile-de-france/paris"],
            ["it", "frankreich/ile-de-france/paris", "francia/ile-de-france/parigi"],
        ] as const) {
            const error = await load(lng, splat, { q: "Antik", country: "FR" }).then(
                () => undefined,
                (reason: unknown) => reason,
            );
            if (splat === target) {
                // Already this language's slugs: no redirect.
                expect(error).toBeUndefined();
                continue;
            }
            expect(isRedirect(error)).toBe(true);
            const options = (error as { options: Record<string, unknown> }).options;
            expect(options).toMatchObject({
                to: "/$lng/providers/in/$",
                params: { lng, _splat: target },
                search: { q: "Antik" },
                statusCode: 301,
                replace: true,
            });
        }
    });

    it("names the place after its preposition, in the page language", async () => {
        expect((await load("de", "schweiz")).locative).toEqual({
            prefix: "in der ",
            name: "Schweiz",
        });
        expect((await load("fr", "pays-bas")).locative).toEqual({
            prefix: "aux ",
            name: "Pays-Bas",
        });
        expect((await load("en", "germany/bavaria")).locative).toEqual({
            prefix: "in ",
            name: "Bavaria",
        });
    });

    it("keeps a place without monitored dealers out of the index", async () => {
        const data = await load("en", "germany/berlin");

        expect(data.indexable).toBe(false);
    });

    it("asks for no list the cached snapshot shows to be empty", async () => {
        await queryClient.prefetchQuery(providerCoverageQueryOptions());
        fetchMock.mockClear();

        expect((await load("en", "germany/berlin")).indexable).toBe(false);
        // A region whose dealers all sit in its nested places lists none of its own.
        expect((await load("en", "france/ile-de-france")).indexable).toBe(true);
        expect(listRequests()).toHaveLength(0);
    });

    it("loads the list alongside the snapshot, not after it", async () => {
        let release: (response: Response) => void = () => {};
        fetchMock.mockImplementation((request) =>
            new URL(request.url).pathname.endsWith("/coverage")
                ? new Promise((resolve) => {
                      release = resolve;
                  })
                : Promise.resolve(json(LIST)),
        );
        const loading = load("en", "germany");
        await vi.waitFor(() => expect(listRequests()).toHaveLength(1));
        release(json(COVERAGE));

        expect((await loading).indexable).toBe(true);
    });

    it("keeps a page whose figures cannot be read out of the index, and still renders it", async () => {
        fetchMock.mockImplementation(async (request) =>
            new URL(request.url).pathname.endsWith("/coverage")
                ? new Response(null, { status: 503 })
                : json(LIST),
        );
        const data = await load("en", "germany");

        expect(data.indexable).toBe(false);
        expect(listRequests()).toHaveLength(1);
    });

    it("keeps a page whose figures are unreadable out of the index", async () => {
        fetchMock.mockImplementation(async (request) =>
            new URL(request.url).pathname.endsWith("/coverage")
                ? json({ ...COVERAGE, asOf: "not a date" })
                : json(LIST),
        );
        const data = await load("en", "germany");

        expect(data.indexable).toBe(false);
        expect(data.dealers).toBeUndefined();
    });

    it("still loads the place when its list page cannot be read", async () => {
        fetchMock.mockImplementation(async (request) =>
            new URL(request.url).pathname.endsWith("/coverage")
                ? json(COVERAGE)
                : json({ ...LIST, total: -1 }),
        );
        const data = await load("en", "germany");

        // The list renders its own error state; the place itself stays indexed.
        expect(data.indexable).toBe(true);
        expect(listRequests()).toHaveLength(1);
    });

    it("loads a later page of the list under its own key", async () => {
        await load("en", "germany", { after: "cursor-2" });

        const list = providerDirectoryListQueryOptions(
            { types: ["DEALER"], country: "DE" as CountryCode },
            "cursor-2",
        );
        expect(queryClient.getQueryData(list.queryKey)).toBeDefined();
        expect(listRequests()[0].searchParams.get("searchAfter")).toBe("cursor-2");
    });
});

describe("the provider place head", () => {
    async function headOf(lng: string, splat: string, search: ProviderPlaceSearch = {}) {
        const data = await load(lng, splat);
        const trail = data.trail;
        // The loader reads hreflang paths on the server only; the test supplies them.
        const loaderData = { ...data, alternates: await placeAlternatePaths(trail) };
        return head({ params: { lng }, loaderData, match: { search } });
    }

    it("names the place, links its canonical URL and each language's own slugs", async () => {
        const result = await headOf("de", "deutschland/bayern");

        expect(result.meta).toContainEqual({
            title: "Kunst- und Antiquitätenhändler in Bayern | Aura Historia",
        });
        expect(result.meta).toContainEqual({
            name: "description",
            content:
                "Kunst- und Antiquitätenhändler in Bayern: 136 Händler, deren Online-Angebot Aura Historia erfasst, von A bis Z, jeder mit einer Seite seiner Objekte.",
        });
        expect(result.meta).not.toContainEqual(expect.objectContaining({ name: "robots" }));
        expect(result.links).toContainEqual({
            rel: "canonical",
            href: "https://aura-historia.test/de/providers/in/deutschland/bayern",
        });
        expect(result.links).toEqual(
            expect.arrayContaining([
                {
                    rel: "alternate",
                    hrefLang: "en",
                    href: "https://aura-historia.test/en/providers/in/germany/bavaria",
                },
                {
                    rel: "alternate",
                    hrefLang: "fr",
                    href: "https://aura-historia.test/fr/providers/in/allemagne/baviere",
                },
                {
                    rel: "alternate",
                    hrefLang: "x-default",
                    href: "https://aura-historia.test/en/providers/in/germany/bavaria",
                },
            ]),
        );
    });

    it("stays indexable when the URL carries a parameter the page drops", async () => {
        const result = await headOf(
            "en",
            "germany",
            validateProviderPlaceSearch({ country: "FR", page: "2" }),
        );

        expect(result.meta).not.toContainEqual(expect.objectContaining({ name: "robots" }));
    });

    it("describes the visible breadcrumb as structured data", async () => {
        const result = await headOf("en", "france/ile-de-france/paris");
        const [script] = result.scripts ?? [];

        expect(JSON.parse(script.children)).toEqual({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
                {
                    "@type": "ListItem",
                    position: 1,
                    // Tests load the German strings only.
                    name: "Anbieterverzeichnis",
                    item: "https://aura-historia.test/en/providers",
                },
                {
                    "@type": "ListItem",
                    position: 2,
                    name: "France",
                    item: "https://aura-historia.test/en/providers/in/france",
                },
                {
                    "@type": "ListItem",
                    position: 3,
                    name: "Île-de-France",
                    item: "https://aura-historia.test/en/providers/in/france/ile-de-france",
                },
                {
                    "@type": "ListItem",
                    position: 4,
                    name: "Paris",
                    item: "https://aura-historia.test/en/providers/in/france/ile-de-france/paris",
                },
            ],
        });
    });

    it("is noindex, follow without hreflang for a place without dealers or a narrowed list", async () => {
        for (const result of [
            await headOf("en", "germany/berlin"),
            await headOf("en", "germany", { q: "Antik" }),
            await headOf("en", "germany", { after: "cursor-2" }),
        ]) {
            expect(result.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
            expect(result.links?.filter((link) => link.rel === "alternate")).toEqual([]);
        }
        const narrowed = await headOf("en", "germany", { q: "Antik" });
        expect(narrowed.links).toContainEqual({
            rel: "canonical",
            href: "https://aura-historia.test/en/providers/in/germany",
        });
    });
});

import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { client } from "@/client/client.gen.ts";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    countryPlacesQueryOptions,
    subdivisionNamesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import {
    providerCoverageQueryOptions,
    providerDirectoryListQueryOptions,
} from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import type { ProviderDirectorySearch } from "@/features/provider-directory/lib/providerDirectorySearch.ts";

vi.mock("@/env", () => ({ env: { VITE_APP_URL: "https://aura-historia.test" } }));

const { Route } = await import("@/routes/$lng.providers.index.tsx");

type Loader = (options: {
    context: { queryClient: QueryClient };
    params: { lng: string };
    location: { search: Record<string, unknown> };
    cause: "enter" | "stay" | "preload";
}) => Promise<void>;

type Head = (options: { params: { lng: string }; match: { search: ProviderDirectorySearch } }) => {
    meta: Array<Record<string, string>>;
    links?: Array<Record<string, string>>;
};

const loader = Route.options.loader as unknown as Loader;
const head = Route.options.head as unknown as Head;

const COVERAGE = {
    asOf: "2026-12-08T12:00:00Z",
    total: { dealers: 1, auctionHouses: 0, marketplaces: 0, auctionPlatforms: 0 },
    withoutCountry: { dealers: 0, auctionHouses: 0, marketplaces: 0, auctionPlatforms: 0 },
    byCountry: [],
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
};

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
const originalConfig = client.getConfig();
let queryClient: QueryClient;

function json(body: unknown): Response {
    return new Response(JSON.stringify(body), {
        headers: { "Content-Type": "application/json" },
    });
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

describe("the provider directory route", () => {
    it("loads the list, the figures, the place names and the first page's regions", async () => {
        await loader({
            context: { queryClient },
            params: { lng: "de" },
            location: { search: {} },
            cause: "enter",
        });

        const list = providerDirectoryListQueryOptions({ types: ["DEALER"] });
        expect(queryClient.getQueryData(list.queryKey)?.pages).toHaveLength(1);
        expect(queryClient.getQueryData(providerCoverageQueryOptions().queryKey)).toEqual(COVERAGE);
        expect(queryClient.getQueryData(countryPlacesQueryOptions("de").queryKey)).toBeDefined();
        expect(
            queryClient.getQueryData(
                subdivisionNamesQueryOptions("de", ["DE-BY" as SubdivisionCode]).queryKey,
            ),
        ).toEqual({ "DE-BY": "Bayern" });

        const listUrl = fetchMock.mock.calls
            .map(([request]) => new URL(request.url))
            .find((url) => url.pathname === "/v1/listing-sources");
        expect(listUrl?.searchParams.get("ingested")).toBe("true");
        expect(listUrl?.searchParams.getAll("type")).toEqual(["DEALER"]);
    });

    it("loads a narrowed or later page from the URL under its own key", async () => {
        await loader({
            context: { queryClient },
            params: { lng: "en" },
            location: { search: { q: " Antik ", country: "DE", after: "cursor-2", page: "2" } },
            cause: "enter",
        });

        const list = providerDirectoryListQueryOptions(
            { types: ["DEALER"], country: "DE" as CountryCode, query: "Antik" },
            "cursor-2",
        );
        expect(queryClient.getQueryData(list.queryKey)).toBeDefined();
    });

    it("renders the page even when a request fails", async () => {
        fetchMock.mockImplementation(async () => new Response(null, { status: 503 }));
        await expect(
            loader({
                context: { queryClient },
                params: { lng: "de" },
                location: { search: {} },
                cause: "enter",
            }),
        ).resolves.toBeUndefined();
    });

    it("renders the page when a list page cannot be read", async () => {
        fetchMock.mockImplementation(async (request) =>
            new URL(request.url).pathname.endsWith("/coverage")
                ? json(COVERAGE)
                : json({ ...LIST, total: -1 }),
        );
        await expect(
            loader({
                context: { queryClient },
                params: { lng: "de" },
                location: { search: {} },
                cause: "enter",
            }),
        ).resolves.toBeUndefined();
    });

    it("does not wait for the list when only the name or country changes on the page", async () => {
        let release: (response: Response) => void = () => {};
        fetchMock.mockImplementation(
            () =>
                new Promise((resolve) => {
                    release = resolve;
                }),
        );
        await expect(
            loader({
                context: { queryClient },
                params: { lng: "de" },
                location: { search: { q: "Antik" } },
                cause: "stay",
            }),
        ).resolves.toBeUndefined();
        release(json(LIST));
    });

    it("is indexable with a canonical URL, and noindex but followed when narrowed", () => {
        const plain = head({ params: { lng: "de" }, match: { search: {} } });
        expect(plain.meta).not.toContainEqual(expect.objectContaining({ name: "robots" }));
        expect(plain.links).toContainEqual({
            rel: "canonical",
            href: "https://aura-historia.test/de/providers",
        });
        expect(plain.meta).toContainEqual({
            title: "Anbieterverzeichnis: Händler nach Land | Aura Historia",
        });

        const narrowed = head({ params: { lng: "de" }, match: { search: { q: "Antik" } } });
        expect(narrowed.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
    });
});

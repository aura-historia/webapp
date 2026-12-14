import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    HERO_SHOWCASE_SEARCH_SIZE,
    heroShowcaseCacheKey,
    loadHeroShowcase,
} from "@/features/landing/server/heroShowcase.server.ts";

const mockSearch = vi.hoisted(() => vi.fn());
const mockCoverage = vi.hoisted(() => vi.fn());

vi.mock("@/client", () => ({
    simpleSearchProductListings: mockSearch,
    getPublicListingSourceCoverage: mockCoverage,
}));

const input = {
    language: "en",
    currency: "EUR",
    queries: ["virgin mary oil painting", "Louis XV commode"],
} as const;

function items(count: number, prefix: string) {
    return Array.from({ length: count }, (_, index) => ({
        item: {
            productListingId: `${prefix}_${index}`,
            productListingTitleSlugId: `${prefix}-${index}`,
            title: { localized: { text: `${prefix} ${index}`, language: "en" } },
            source: { listingSourceId: `ls_${prefix}_${index}`, name: `Dealer ${index}` },
            displayPrice: { type: "MONETARY", amount: 100000, currency: "EUR" },
            contentPolicy: { decision: "ALLOWED" },
            image: { url: `https://dealer.example/${prefix}/${index}.jpg` },
            geography: { country: "FR" },
        },
    }));
}

function fakeCache() {
    const store = new Map<string, Response>();
    return {
        store,
        match: vi.fn(async (request: Request) => store.get(request.url)?.clone()),
        put: vi.fn(async (request: Request, response: Response) => {
            store.set(request.url, response);
        }),
    };
}

describe("loadHeroShowcase", () => {
    let cache: ReturnType<typeof fakeCache>;

    beforeEach(() => {
        mockSearch.mockReset();
        mockCoverage.mockReset();
        cache = fakeCache();
        vi.stubGlobal("caches", { default: cache });
        mockCoverage.mockResolvedValue({
            data: { byCountry: [{ country: "FR" }, { country: "DE" }] },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("searches each query anonymously, within the covered countries, and keeps usable listings", async () => {
        mockSearch.mockImplementation(async ({ query }) => ({
            data: { items: items(12, query.productQuery[0].split(" ")[0]) },
        }));

        const showcase = await loadHeroShowcase(input);

        expect(showcase.steps.map((step) => step.query)).toEqual(input.queries);
        expect(showcase.steps[0].listings).toHaveLength(12);
        expect(showcase.steps[0].listings[0]).toMatchObject({
            country: "FR",
            providerName: "Dealer 0",
        });
        expect(mockSearch).toHaveBeenCalledWith(
            expect.objectContaining({
                security: [],
                query: expect.objectContaining({
                    productQuery: ["virgin mary oil painting"],
                    size: HERO_SHOWCASE_SEARCH_SIZE,
                    language: "en",
                    currency: "EUR",
                    geography: { countries: ["FR", "DE"] },
                }),
            }),
        );
    });

    it("leaves out a query that fails or finds too few usable listings", async () => {
        mockSearch.mockImplementation(async ({ query }) => {
            if (query.productQuery[0] === "Louis XV commode") throw new Error("unavailable");
            return { data: { items: items(5, "virgin") } };
        });

        const showcase = await loadHeroShowcase(input);

        expect(showcase.steps).toEqual([]);
        expect(cache.put).not.toHaveBeenCalled();
    });

    it("keeps a complete showcase at the edge and serves it from there", async () => {
        mockSearch.mockImplementation(async ({ query }) => ({
            data: { items: items(10, query.productQuery[0].split(" ")[0]) },
        }));

        const first = await loadHeroShowcase(input);
        mockSearch.mockClear();
        const second = await loadHeroShowcase(input);

        expect(cache.put).toHaveBeenCalledTimes(1);
        expect(second).toEqual(first);
        expect(mockSearch).not.toHaveBeenCalled();
    });

    it("runs without countries, and does not cache, when the coverage cannot be read", async () => {
        mockCoverage.mockRejectedValue(new Error("unavailable"));
        mockSearch.mockImplementation(async ({ query }) => ({
            data: { items: items(10, query.productQuery[0].split(" ")[0]) },
        }));

        const showcase = await loadHeroShowcase(input);

        expect(showcase.steps).toHaveLength(2);
        expect(mockSearch.mock.calls[0][0].query).not.toHaveProperty("geography");
        expect(cache.put).not.toHaveBeenCalled();
    });

    it("keys the edge copy by language, currency and queries only", () => {
        expect(heroShowcaseCacheKey(input).url).toBe(
            "https://hero-showcase.cache/v1/en/EUR?q=virgin+mary+oil+painting&q=Louis+XV+commode",
        );
    });
});

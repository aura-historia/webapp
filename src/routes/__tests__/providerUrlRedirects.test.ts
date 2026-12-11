import { isNotFound, isRedirect } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { Route as PartnerShopAccessRoute } from "@/routes/$lng._auth.partners.shop-access.tsx";
import { Route as LegacyPlaceRoute } from "@/routes/$lng.providers.$.tsx";
import { Route as ProviderRoute } from "@/routes/$lng.providers.$shopSlugId.index.tsx";
import { Route as ShopRoute } from "@/routes/$lng.shops.$shopSlugId.index.tsx";

async function thrownBy(run: () => unknown): Promise<unknown> {
    try {
        await run();
    } catch (thrown) {
        return thrown;
    }
    throw new Error("Expected the route to throw");
}

async function redirectOf(run: () => unknown) {
    const thrown = await thrownBy(run);
    expect(isRedirect(thrown)).toBe(true);
    return (thrown as { options: Record<string, unknown> }).options;
}

describe("/$lng/shops/$shopSlugId (#1488)", () => {
    type BeforeLoad = (args: {
        params: { lng: string; shopSlugId: string };
        search: { q?: string };
    }) => void;
    const beforeLoad = ShopRoute.options.beforeLoad as unknown as BeforeLoad;

    it("moves permanently to the provider page, keeping the search within it", async () => {
        expect(
            await redirectOf(() =>
                beforeLoad({
                    params: { lng: "fr", shopSlugId: "antik-stil" },
                    search: { q: "vase" },
                }),
            ),
        ).toMatchObject({
            to: "/$lng/providers/$shopSlugId",
            params: { lng: "fr", shopSlugId: "antik-stil" },
            search: { q: "vase" },
            replace: true,
            statusCode: 301,
        });
    });
});

describe("/$lng/providers/$ before places moved under /in/ (#1488)", () => {
    type BeforeLoad = (args: {
        params: { lng: string; _splat?: string };
        location: { search: Record<string, unknown> };
    }) => Promise<void>;
    const beforeLoad = LegacyPlaceRoute.options.beforeLoad as unknown as BeforeLoad;
    const run = (lng: string, splat: string, search: Record<string, unknown> = {}) =>
        beforeLoad({ params: { lng, _splat: splat }, location: { search } });

    it("moves a region page to its place under /in/, in the page language, with its search", async () => {
        expect(await redirectOf(() => run("en", "germany/bavaria", { q: "Antik" }))).toMatchObject({
            to: "/$lng/providers/in/$",
            params: { lng: "en", _splat: "germany/bavaria" },
            search: { q: "Antik" },
            replace: true,
            statusCode: 301,
        });
        expect((await redirectOf(() => run("de", "germany/lower-saxony"))).params).toEqual({
            lng: "de",
            _splat: "deutschland/niedersachsen",
        });
    });

    it("answers 404 for a path that names no place", async () => {
        expect(isNotFound(await thrownBy(() => run("en", "germany/atlantis")))).toBe(true);
        expect(isNotFound(await thrownBy(() => run("en", "galerie-example/listings")))).toBe(true);
    });
});

describe("/$lng/providers/$shopSlugId (#1488)", () => {
    type Loader = (args: {
        context: { queryClient: { ensureQueryData: () => Promise<unknown> } };
        params: { lng: string; shopSlugId: string };
    }) => Promise<unknown>;
    const loader = ProviderRoute.options.loader as unknown as Loader;
    const missing = (lng: string, shopSlugId: string) =>
        loader({
            context: {
                queryClient: { ensureQueryData: vi.fn().mockRejectedValue({ status: 404 }) },
            },
            params: { lng, shopSlugId },
        });

    it("moves a former country page, a slug no provider holds, to its place under /in/", async () => {
        expect(await redirectOf(() => missing("de", "germany"))).toMatchObject({
            to: "/$lng/providers/in/$",
            params: { lng: "de", _splat: "deutschland" },
            statusCode: 301,
        });
    });

    it("answers 404 for a slug that names neither a provider nor a country", async () => {
        expect(isNotFound(await thrownBy(() => missing("en", "galerie-example")))).toBe(true);
    });
});

describe("/$lng/partners/shop-access (#1488)", () => {
    type BeforeLoad = (args: { params: { lng: string } }) => void;
    const beforeLoad = PartnerShopAccessRoute.options.beforeLoad as unknown as BeforeLoad;

    it("moves permanently to the partner dashboard's provider list", async () => {
        expect(await redirectOf(() => beforeLoad({ params: { lng: "it" } }))).toMatchObject({
            to: "/$lng/partners/providers",
            params: { lng: "it" },
            statusCode: 301,
        });
    });
});

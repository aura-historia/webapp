import { isRedirect } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { Route } from "@/routes/$lng.search_.shops.tsx";

type BeforeLoad = (args: {
    params: { lng: string };
    location: { search: Record<string, unknown> };
}) => void;

function redirectFor(lng: string, search: Record<string, unknown>) {
    const beforeLoad = Route.options.beforeLoad as unknown as BeforeLoad;
    try {
        beforeLoad({ params: { lng }, location: { search } });
    } catch (thrown) {
        if (isRedirect(thrown)) return thrown.options;
        throw thrown;
    }
    throw new Error("Expected a redirect");
}

describe("/$lng/search/shops (#1478)", () => {
    it("moves permanently to the provider directory in the same language, keeping the name", () => {
        expect(redirectFor("fr", { q: "Galerie Lenôtre" })).toMatchObject({
            to: "/$lng/providers",
            params: { lng: "fr" },
            search: { q: "Galerie Lenôtre" },
            replace: true,
            statusCode: 301,
        });
    });

    it("drops an empty or blank name, so the directory opens unnarrowed", () => {
        expect(redirectFor("de", {}).search).toEqual({});
        expect(redirectFor("de", { q: "" }).search).toEqual({});
        expect(redirectFor("de", { q: "   " }).search).toEqual({});
    });

    it("keeps only the name, never other parameters", () => {
        expect(redirectFor("en", { q: "antik", country: "DE", page: 3 }).search).toEqual({
            q: "antik",
        });
    });
});

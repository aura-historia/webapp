import { describe, expect, it } from "vitest";
import {
    legacyPlacePath,
    localizedPlacePath,
} from "@/features/provider-directory/lib/placeSlugRedirect.ts";

describe("localizedPlacePath", () => {
    it("finds the place another language's slugs name and gives its path in this language", async () => {
        expect(await localizedPlacePath(["germany", "lower-saxony"], "de")).toBe(
            "deutschland/niedersachsen",
        );
        expect(await localizedPlacePath(["deutschland"], "en")).toBe("germany");
        expect(await localizedPlacePath(["frankreich", "ile-de-france", "paris"], "it")).toBe(
            "francia/ile-de-france/parigi",
        );
    });

    it("finds nothing for unknown slugs or a place at the wrong level in every language", async () => {
        expect(await localizedPlacePath(["atlantis"], "de")).toBeUndefined();
        expect(await localizedPlacePath(["france", "paris"], "de")).toBeUndefined();
        expect(await localizedPlacePath(["germany", "brittany"], "de")).toBeUndefined();
    });
});

describe("legacyPlacePath", () => {
    it("keeps a path already in the page language's slugs", async () => {
        expect(await legacyPlacePath(["deutschland", "bayern"], "de")).toBe("deutschland/bayern");
        // `washington` is Washington, D.C. in French slugs, the state in English ones.
        expect(await legacyPlacePath(["etats-unis", "washington"], "fr")).toBe(
            "etats-unis/washington",
        );
    });

    it("gives another language's path in the page language", async () => {
        expect(await legacyPlacePath(["germany", "lower-saxony"], "de")).toBe(
            "deutschland/niedersachsen",
        );
        expect(await legacyPlacePath(["united-states", "washington"], "fr")).toBe(
            "etats-unis/etat-de-washington",
        );
    });

    it("finds nothing for slugs that name no place in any language", async () => {
        expect(await legacyPlacePath(["atlantis"], "de")).toBeUndefined();
        expect(await legacyPlacePath(["france", "paris"], "en")).toBeUndefined();
    });
});

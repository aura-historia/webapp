import { describe, expect, it } from "vitest";
import { localizedPlacePath } from "@/features/provider-directory/lib/placeSlugRedirect.ts";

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

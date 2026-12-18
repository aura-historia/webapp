import { describe, expect, it } from "vitest";

import { PRERENDER_PAGES, STATIC_PAGES } from "@/lib/seo/staticPages.ts";

describe("Pricing page registration", () => {
    it("is prerendered and in the sitemap for every language", () => {
        expect(STATIC_PAGES).toContainEqual({ path: "/pricing", indexable: true });
        const pages = PRERENDER_PAGES.filter((page) => page.path.endsWith("/pricing"));
        expect(pages.map((page) => page.path).sort()).toEqual([
            "/de/pricing",
            "/en/pricing",
            "/es/pricing",
            "/fr/pricing",
            "/it/pricing",
        ]);
        expect(pages.every((page) => page.sitemap.exclude === false)).toBe(true);
    });
});

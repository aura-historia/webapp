import { createServerFn } from "@tanstack/react-start";
import { getRequestUrl } from "@tanstack/react-start/server";
import { z } from "zod";
import { CURRENCIES } from "@/data/internal/common/Currency.ts";
import { LANGUAGES } from "@/data/internal/common/Language.ts";
import type { HeroShowcase } from "@/data/internal/landing/HeroShowcase.ts";

/**
 * Only the language and the currency: the example queries come from the server's own
 * translations, so no caller can run other searches through this function or fill the edge
 * cache with entries of their choosing.
 */
const heroShowcaseInputSchema = z.object({
    language: z.enum(LANGUAGES),
    currency: z.enum(CURRENCIES),
});

/**
 * The listings the landing hero's catalogue wall answers each example query with. Runs on the
 * Worker, which fetches listing data only (never an image) and keeps the result at the edge for
 * an hour per language and currency.
 */
export const getHeroShowcase = createServerFn({ method: "GET" })
    .validator(heroShowcaseInputSchema)
    .handler(async ({ data }): Promise<HeroShowcase> => {
        const { loadHeroShowcase } = await import("./heroShowcase.server.ts");
        return loadHeroShowcase(data, getRequestUrl().origin);
    });

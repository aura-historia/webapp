import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CURRENCIES } from "@/data/internal/common/Currency.ts";
import { LANGUAGES } from "@/data/internal/common/Language.ts";
import type { HeroShowcase } from "@/data/internal/landing/HeroShowcase.ts";

/** At most three example queries, as typed in the hero; anything longer is not an example. */
const heroShowcaseInputSchema = z.object({
    language: z.enum(LANGUAGES),
    currency: z.enum(CURRENCIES),
    queries: z.array(z.string().trim().min(1).max(64)).min(1).max(3),
});

/**
 * The listings the landing hero's catalogue wall answers each example query with. Runs on the
 * Worker, which fetches listing data only (never an image) and keeps the result at the edge for
 * an hour per language, currency and query list.
 */
export const getHeroShowcase = createServerFn({ method: "GET" })
    .validator(heroShowcaseInputSchema)
    .handler(async ({ data }): Promise<HeroShowcase> => {
        const { loadHeroShowcase } = await import("./heroShowcase.server.ts");
        return loadHeroShowcase(data);
    });

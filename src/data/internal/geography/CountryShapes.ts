import { type CountryCode, parseCountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    COUNTRY_SHAPES,
    COUNTRY_SHAPES_HEIGHT,
    COUNTRY_SHAPES_WIDTH,
} from "@/data/internal/geography/reference/countryShapes.gen.ts";

/**
 * A country's outline on the world map, an SVG path in the frame `COUNTRY_SHAPE_FRAME`. Areas
 * that ISO 3166-1 does not list (Kosovo) have no `country` and are drawn as outline only.
 */
export type CountryShape = {
    readonly country?: CountryCode;
    readonly d: string;
};

/** The SVG frame the outlines are projected into (Equal Earth, Antarctica left out). */
export const COUNTRY_SHAPE_FRAME = {
    width: COUNTRY_SHAPES_WIDTH,
    height: COUNTRY_SHAPES_HEIGHT,
} as const;

/**
 * Natural Earth's 1:110m country outlines (`scripts/generate-country-shapes.mjs`), by country
 * code. Microstates such as Monaco, Malta or Singapore are below that scale and have no outline.
 */
export const WORLD_COUNTRY_SHAPES: readonly CountryShape[] = COUNTRY_SHAPES.map(
    ({ country, d }) => {
        const code = parseCountryCode(country);
        return code ? { country: code, d } : { d };
    },
);

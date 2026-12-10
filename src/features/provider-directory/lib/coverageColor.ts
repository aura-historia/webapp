import { estimatedCoverageShare } from "@/data/internal/shop/ListingSourceCoverage.ts";

type OkLab = readonly [number, number, number];

/**
 * The coverage scale of the Redesign's coverage map: light sand, brass (`--brass`) at the middle,
 * oxblood (`--oxblood`) at the top. The ends are fixed colours rather than theme tokens, because
 * the map, its legend and the country list must show one share in one colour on either ground.
 */
const STOPS = ["#e3d5bb", "#b8935a", "#4a1520"] as const;

/**
 * The lowest point of the scale a covered country takes, so that a very small share still reads
 * as covered next to the hatched countries that are not.
 */
export const COVERAGE_MIN_SHADE = 0.08;

function srgbToLinear(channel: number): number {
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(channel: number): number {
    return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function hexToOkLab(hex: string): OkLab {
    const [r, g, b] = [1, 3, 5].map((index) =>
        srgbToLinear(Number.parseInt(hex.slice(index, index + 2), 16) / 255),
    );
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

function okLabToHex([lightness, a, b]: OkLab): string {
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const channels = [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    return `#${channels
        .map((channel) => {
            const srgb = linearToSrgb(Math.min(1, Math.max(0, channel)));
            return Math.round(srgb * 255)
                .toString(16)
                .padStart(2, "0");
        })
        .join("")}`;
}

const OKLAB_STOPS = STOPS.map(hexToOkLab);

/**
 * The share of a country's estimated eligible sources that Aura Historia monitors, capped at 1
 * because an estimate can fall short of what is already monitored. `undefined` when the type is
 * not estimated (or estimated at 0) or nothing is monitored: such a country is not on the scale.
 */
export function coverageShare(
    monitored: number,
    estimated: number | undefined,
): number | undefined {
    if (monitored <= 0) return undefined;
    const share = estimatedCoverageShare(monitored, estimated);
    return share === undefined ? undefined : Math.min(1, share);
}

/**
 * The colour of `share` (0 to 1, clamped) on the coverage scale, interpolated in OKLab so equal
 * steps of share look like equal steps of colour. A share of 0 maps to the minimum shade, not to
 * the lightest stop. Returns `#rrggbb`.
 */
export function coverageColor(share: number): string {
    const clamped = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
    const position = COVERAGE_MIN_SHADE + (1 - COVERAGE_MIN_SHADE) * clamped;
    const segment = position < 0.5 ? 0 : 1;
    const t = (position - segment * 0.5) / 0.5;
    const from = OKLAB_STOPS[segment];
    const to = OKLAB_STOPS[segment + 1];
    return okLabToHex([
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t,
        from[2] + (to[2] - from[2]) * t,
    ]);
}

const LEGEND_STEPS = 8;

/**
 * The legend's gradient from a share of 0 to 1, built from the same function as the fills. The
 * stops are close enough that the browser's sRGB blending between them matches the OKLab scale.
 */
export const COVERAGE_LEGEND_GRADIENT = `linear-gradient(90deg, ${Array.from(
    { length: LEGEND_STEPS + 1 },
    (_, step) => coverageColor(step / LEGEND_STEPS),
).join(", ")})`;

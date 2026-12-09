/**
 * The views of the coverage map: the world and one per continent. Each is a `viewBox` in the
 * outline frame (1000 × 470, `COUNTRY_SHAPE_FRAME`) with the frame's aspect ratio, so switching
 * views changes what is shown, not the map's size. Values from the Redesign's coverage map.
 */
export const COVERAGE_MAP_AREAS = [
    { id: "world", viewBox: "0 0 1000 470" },
    { id: "europe", viewBox: "416 34 219 103" },
    { id: "northAmerica", viewBox: "1 32 431 203" },
    { id: "southAmerica", viewBox: "78 212 514 242" },
    { id: "asia", viewBox: "447 32 576 271" },
    { id: "africa", viewBox: "263 123 573 269" },
    { id: "oceania", viewBox: "693 253 378 177" },
] as const;

export type CoverageMapArea = (typeof COVERAGE_MAP_AREAS)[number]["id"];

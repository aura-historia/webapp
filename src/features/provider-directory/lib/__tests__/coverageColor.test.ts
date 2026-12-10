import { describe, expect, it } from "vitest";
import {
    COVERAGE_LEGEND_GRADIENT,
    COVERAGE_MIN_SHADE,
    coverageColor,
    coverageShare,
} from "@/features/provider-directory/lib/coverageColor.ts";

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((index) => {
        const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("coverageShare", () => {
    it("divides monitored by estimated", () => {
        expect(coverageShare(200, 1000)).toBe(0.2);
    });

    it("caps the share at 100% when the estimate falls short", () => {
        expect(coverageShare(56, 40)).toBe(1);
    });

    it("has no share without an estimate, with an estimate of 0 or with nothing monitored", () => {
        expect(coverageShare(47, undefined)).toBeUndefined();
        expect(coverageShare(47, 0)).toBeUndefined();
        expect(coverageShare(0, 300)).toBeUndefined();
    });
});

describe("coverageColor", () => {
    it("runs from light sand through brass to oxblood", () => {
        expect(coverageColor(1)).toBe("#4a1520");
        // Brass sits at the middle of the scale, which a share reaches after the minimum shade.
        expect(coverageColor((0.5 - COVERAGE_MIN_SHADE) / (1 - COVERAGE_MIN_SHADE))).toBe(
            "#b8935a",
        );
    });

    it("gives a share of 0 the minimum shade, darker than the scale's lightest stop", () => {
        expect(coverageColor(0)).toBe("#dccaac");
        expect(luminance(coverageColor(0))).toBeLessThan(luminance("#e3d5bb"));
    });

    it("darkens steadily as the share grows", () => {
        const shades = [0, 0.1, 0.25, 0.5, 0.75, 1].map((share) => luminance(coverageColor(share)));
        for (let index = 1; index < shades.length; index++) {
            expect(shades[index]).toBeLessThan(shades[index - 1]);
        }
    });

    it("matches the Redesign's sample: a share of 20% fills Germany's bar", () => {
        expect(coverageColor(0.2)).toBe("#ccb288");
    });

    it("interpolates in OKLab, not sRGB", () => {
        // Halfway between brass and oxblood: sRGB would give #81543d.
        expect(coverageColor((0.75 - COVERAGE_MIN_SHADE) / (1 - COVERAGE_MIN_SHADE))).toBe(
            "#80523d",
        );
    });

    it("clamps shares outside 0 to 1 and treats a non-number as 0", () => {
        expect(coverageColor(2)).toBe(coverageColor(1));
        expect(coverageColor(-1)).toBe(coverageColor(0));
        expect(coverageColor(Number.NaN)).toBe(coverageColor(0));
    });

    it("returns #rrggbb", () => {
        for (const share of [0, 0.33, 0.5, 0.9, 1]) {
            expect(coverageColor(share)).toMatch(/^#[0-9a-f]{6}$/);
        }
    });
});

describe("COVERAGE_LEGEND_GRADIENT", () => {
    it("runs the same scale from no share to full", () => {
        expect(
            COVERAGE_LEGEND_GRADIENT.startsWith(`linear-gradient(90deg, ${coverageColor(0)}`),
        ).toBe(true);
        expect(COVERAGE_LEGEND_GRADIENT.endsWith(`${coverageColor(1)})`)).toBe(true);
    });
});

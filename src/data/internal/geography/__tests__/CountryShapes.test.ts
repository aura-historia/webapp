import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COUNTRY_SHAPE_FRAME, WORLD_COUNTRY_SHAPES } from "../CountryShapes.ts";
import { COUNTRY_SHAPES } from "../reference/countryShapes.gen.ts";

const GENERATOR = resolve(process.cwd(), "scripts/generate-country-shapes.mjs");

describe("WORLD_COUNTRY_SHAPES", () => {
    it("keeps every generated outline and resolves every code", () => {
        expect(WORLD_COUNTRY_SHAPES).toHaveLength(COUNTRY_SHAPES.length);
        const coded = COUNTRY_SHAPES.filter((shape) => shape.country !== null);
        expect(WORLD_COUNTRY_SHAPES.filter((shape) => shape.country)).toHaveLength(coded.length);
    });

    it("has one outline per country and none for Antarctica", () => {
        const codes = WORLD_COUNTRY_SHAPES.flatMap((shape) => shape.country ?? []);
        expect(new Set(codes).size).toBe(codes.length);
        expect(codes).not.toContain("AQ");
        expect(codes).toEqual(expect.arrayContaining(["DE", "US", "GB", "FR", "JP", "CY", "SO"]));
    });

    it("draws only absolute path commands inside the frame", () => {
        for (const { d } of WORLD_COUNTRY_SHAPES) {
            expect(d).toMatch(/^M[\d.,LMZ-]+$/);
            for (const [, x, y] of d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)) {
                expect(Number(x)).toBeGreaterThanOrEqual(0);
                expect(Number(x)).toBeLessThanOrEqual(COUNTRY_SHAPE_FRAME.width);
                expect(Number(y)).toBeGreaterThanOrEqual(0);
                expect(Number(y)).toBeLessThanOrEqual(COUNTRY_SHAPE_FRAME.height);
            }
        }
    });

    it("is what the generator writes from the pinned source", () => {
        expect(() =>
            execFileSync(process.execPath, [GENERATOR, "--check"], { stdio: "pipe" }),
        ).not.toThrow();
    });
});

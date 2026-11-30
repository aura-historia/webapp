import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("focus-ring utility", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const utility = styles.match(/@utility focus-ring \{[\s\S]*?\n\}/)?.[0] ?? "";
    const classes = utility.match(/@apply ([^;]+);/)?.[1].split(/\s+/) ?? [];

    it("draws a solid 2px brass ring 3px off the element on keyboard focus", () => {
        expect(classes).toEqual(
            expect.arrayContaining([
                "focus-visible:outline-2",
                "focus-visible:outline-offset-3",
                "focus-visible:outline-brass",
            ]),
        );
    });

    it("names the outline style, which outline-none would otherwise leave at none", () => {
        // Tailwind v4's outline-none sets the style variable outline-2 reads.
        expect(classes).toContain("outline-none");
        expect(classes).toContain("focus-visible:outline-solid");
    });
});

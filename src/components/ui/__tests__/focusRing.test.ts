import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("focus-ring utility", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const utility = styles.match(/@utility focus-ring \{[\s\S]*?\n\}/)?.[0] ?? "";

    it("draws a solid 2px brass ring 3px off the element on keyboard focus", () => {
        expect(utility).toContain("&:focus-visible");
        expect(utility).toContain("outline: 2px solid var(--brass);");
        expect(utility).toContain("outline-offset: 3px;");
    });

    it("hides the browser outline otherwise", () => {
        // Tailwind v4's outline-none sets the style variable outline-2 reads; the utility names
        // the outline style itself so the ring is drawn.
        expect(utility).toMatch(/^\s*outline-style: none;/m);
    });
});

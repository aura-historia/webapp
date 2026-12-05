import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * Text is always set with a design-system type style (`text-body`, `text-title-md`, …), never with
 * a size of its own. See "Tokens and styling" in docs/design-guidelines.md.
 */
const SRC = resolve(process.cwd(), "src");
const SKIPPED = [/^client\//, /\.gen\.ts$/, /__tests__\//, /\.test\.tsx?$/];

const RULES: { name: string; pattern: RegExp }[] = [
    {
        name: "arbitrary font size (text-[…])",
        pattern: /(?<![\w-])(?:[\w-]+:)*!?text-\[(?:\d|clamp\(|min\(|max\(|calc\(|length:)/g,
    },
    {
        // Tailwind's default size scale is switched off in src/styles.css, so these do nothing.
        name: "Tailwind default font size",
        pattern: /(?<![\w\-[/])(?:[\w-]+:)*!?text-(?:xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/g,
    },
    {
        name: "inline font size",
        pattern: /fontSize:\s*["'`]?\d/g,
    },
];

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return sourceFiles(path);
        return /\.(tsx?|css)$/.test(entry.name) ? [path] : [];
    });
}

describe("type scale", () => {
    const files = sourceFiles(SRC)
        .map((path) => ({ path, name: relative(SRC, path).replaceAll("\\", "/") }))
        .filter(({ name }) => !SKIPPED.some((skip) => skip.test(name)));

    it.each(RULES)("uses no $name", ({ pattern }) => {
        const offenders = files.flatMap(({ path, name }) => {
            const matches = readFileSync(path, "utf8").match(pattern) ?? [];
            return matches.map((match) => `${name}: ${match}`);
        });
        expect(offenders).toEqual([]);
    });

    it("offers only the design-system type styles", () => {
        const styles = readFileSync(join(SRC, "styles.css"), "utf8");
        expect(styles).toMatch(/--text-\*:\s*initial;/);
    });
});

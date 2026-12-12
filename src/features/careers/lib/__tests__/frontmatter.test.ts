import { describe, expect, it } from "vitest";

import { parseFrontmatter } from "../frontmatter.ts";

describe("parseFrontmatter", () => {
    it("reads strings, inline lists, record lists and the body", () => {
        const { data, body } = parseFrontmatter(
            [
                "---",
                "title: Co-founder, *Growth*   # the italic close",
                'quoted: "a: b"',
                "tags: [Remote, 'From 15 hours', Equity]",
                "empty: []",
                "postedOn:",
                "  - label: Board A",
                "    url: https://a.example/jobs/1?x=y#top",
                "  - label: Board B",
                "    url: https://b.example/",
                "status: open",
                "---",
                "",
                "## Heading",
                "",
                "---",
                "",
                "Text.",
            ].join("\n"),
        );

        expect(data).toEqual({
            title: "Co-founder, *Growth*",
            quoted: "a: b",
            tags: ["Remote", "From 15 hours", "Equity"],
            empty: [],
            postedOn: [
                { label: "Board A", url: "https://a.example/jobs/1?x=y#top" },
                { label: "Board B", url: "https://b.example/" },
            ],
            status: "open",
        });
        expect(body).toBe("## Heading\n\n---\n\nText.");
    });

    it("names the file and line of a mistake", () => {
        expect(() => parseFrontmatter("no frontmatter", "a.md")).toThrow(
            /a\.md: missing the opening/,
        );
        expect(() => parseFrontmatter("---\ntitle: x\n", "a.md")).toThrow(/missing the closing/);
        expect(() => parseFrontmatter("---\ntitle x\n---\n", "a.md")).toThrow(
            /a\.md:2: cannot read/,
        );
        expect(() => parseFrontmatter("---\na: 1\na: 2\n---\n", "a.md")).toThrow(
            /"a" is set twice/,
        );
        expect(() => parseFrontmatter("---\n  - label: x\n---\n", "a.md")).toThrow(
            /list item without a key/,
        );
        expect(() => parseFrontmatter("---\n    url: x\n---\n", "a.md")).toThrow(
            /indented field outside a list item/,
        );
    });
});

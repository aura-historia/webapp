import { describe, expect, it } from "vitest";
import { splitLegalDocument } from "../legalDocument.ts";

describe("splitLegalDocument", () => {
    it("separates the opening paragraph, the body and its sections", () => {
        const document = splitLegalDocument(
            "Intro text.\n\n---\n\n## 1. First\n\nBody.\n\n### 1.1 Sub\n\n## 2. Second\n",
        );
        expect(document.intro).toBe("Intro text.");
        expect(document.body.startsWith("## 1. First")).toBe(true);
        expect(document.sections.map((section) => section.title)).toEqual(["First", "Second"]);
    });

    it("keeps a document without sections whole", () => {
        expect(splitLegalDocument("Only text.")).toEqual({
            intro: "",
            body: "Only text.",
            sections: [],
        });
    });
});

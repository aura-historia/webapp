import { describe, expect, it } from "vitest";
import { getHeadingAnchor } from "../headingAnchor.ts";

describe("getHeadingAnchor", () => {
    it("pads top-level section numbers and keeps the title apart", () => {
        expect(getHeadingAnchor("1. Controller")).toEqual({
            id: "section-1",
            number: "01",
            title: "Controller",
        });
    });

    it("keeps subsection numbers as written", () => {
        expect(getHeadingAnchor("7.1 Withdrawal Instructions", false)).toEqual({
            id: "section-7-1",
            number: "7.1",
            title: "Withdrawal Instructions",
        });
    });

    it("slugs unnumbered headings without diacritics", () => {
        expect(getHeadingAnchor("Öffentliche Quellen & Haftung")).toEqual({
            id: "section-offentliche-quellen-haftung",
            title: "Öffentliche Quellen & Haftung",
        });
    });
});

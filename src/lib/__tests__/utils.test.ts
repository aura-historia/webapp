import { describe, expect, it } from "vitest";
import { cn, withoutValue, withValue } from "../utils.ts";

describe("utils", () => {
    describe("cn", () => {
        it("should merge class names correctly", () => {
            expect(cn("foo", "bar")).toBe("foo bar");
        });

        it("should handle conditional classes", () => {
            expect(cn("foo", false && "bar", "baz")).toBe("foo baz");
        });

        it("lets design-system radii and shadows override the defaults", () => {
            expect(cn("rounded-none shadow-lg", "rounded-card shadow-menu")).toBe(
                "rounded-card shadow-menu",
            );
            expect(cn("rounded-md", "rounded-panel")).toBe("rounded-panel");
            expect(cn("shadow-field", "shadow-ring")).toBe("shadow-ring");
        });

        it("keeps text-box-cap beside text colours and type styles", () => {
            expect(cn("text-box-cap text-ink-muted", "text-title-lg")).toBe(
                "text-box-cap text-ink-muted text-title-lg",
            );
        });

        it("should merge tailwind classes correctly", () => {
            expect(cn("px-2 py-1", "px-3")).toBe("py-1 px-3");
        });

        it("should handle empty input", () => {
            expect(cn()).toBe("");
        });

        it("should handle undefined and null values", () => {
            expect(cn("foo", undefined, null, "bar")).toBe("foo bar");
        });
    });
});

describe("withValue and withoutValue", () => {
    it("add a ticked value at the end and remove a cleared one", () => {
        expect(withValue(["AVAILABLE"], "SOLD")).toEqual(["AVAILABLE", "SOLD"]);
        expect(withoutValue(["AVAILABLE", "SOLD"], "AVAILABLE")).toEqual(["SOLD"]);
    });

    it("treat a missing list as empty and leave the input untouched", () => {
        const values = ["AVAILABLE"];
        expect(withValue(undefined, "SOLD")).toEqual(["SOLD"]);
        expect(withoutValue(undefined, "SOLD")).toEqual([]);
        withValue(values, "SOLD");
        expect(values).toEqual(["AVAILABLE"]);
    });
});

import { afterEach, describe, expect, it } from "vitest";
import { getModelContext } from "@/features/agent-discovery/webmcp/modelContext.ts";

function setModelContext(target: Document | Navigator, value: unknown) {
    Object.defineProperty(target, "modelContext", { value, configurable: true });
}

afterEach(() => {
    delete (document as { modelContext?: unknown }).modelContext;
    delete (navigator as { modelContext?: unknown }).modelContext;
});

describe("getModelContext", () => {
    it("returns undefined without WebMCP", () => {
        expect(getModelContext()).toBeUndefined();
    });

    it("returns document.modelContext", () => {
        const current = { registerTool: () => Promise.resolve() };
        setModelContext(document, current);

        expect(getModelContext()).toBe(current);
    });

    it("ignores navigator.modelContext, which the spec no longer has", () => {
        setModelContext(navigator, { registerTool: () => Promise.resolve() });

        expect(getModelContext()).toBeUndefined();
    });

    it("ignores an object without registerTool", () => {
        setModelContext(document, {});

        expect(getModelContext()).toBeUndefined();
    });
});

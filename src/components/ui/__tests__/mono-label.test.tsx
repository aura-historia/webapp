import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MonoLabel, monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { cn } from "@/lib/utils.ts";

describe("MonoLabel", () => {
    it("renders an uppercase mono legend in a span by default", () => {
        render(<MonoLabel className="text-ink-muted">Listed</MonoLabel>);

        const label = screen.getByText("Listed");
        expect(label.tagName).toBe("SPAN");
        expect(label).toHaveClass("font-mono", "uppercase", "text-legend", "text-ink-muted");
    });

    it("renders the element and style it is given", () => {
        render(
            <MonoLabel as="h2" size="eyebrow">
                III — The platform
            </MonoLabel>,
        );

        expect(screen.getByRole("heading", { name: "III — The platform" })).toHaveClass(
            "text-eyebrow",
        );
    });

    it("lets a caller's colour and size override the defaults", () => {
        expect(cn(monoLabelVariants({ size: "legend" }), "text-label text-brass-ink")).toBe(
            "font-mono uppercase text-label text-brass-ink",
        );
    });
});

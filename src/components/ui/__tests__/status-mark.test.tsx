import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusDot, StatusMark } from "@/components/ui/status-mark.tsx";

describe("StatusMark", () => {
    it("names the state in words and hides the dot", () => {
        const { container } = render(<StatusMark tone="brass" label="In review" />);
        expect(screen.getByText("In review")).toBeInTheDocument();
        const dot = container.querySelector("[aria-hidden='true']");
        expect(dot).toHaveClass("size-[9px]", "shadow-[inset_0_0_0_1.5px_var(--brass)]");
    });

    it("draws the small dot and lets the caller place it", () => {
        const { container } = render(<StatusDot tone="dashed" size="sm" className="mt-1.5" />);
        expect(container.firstChild).toHaveClass("size-[7px]", "border-dashed", "mt-1.5");
    });
});

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Skeleton } from "@/components/ui/skeleton.tsx";

describe("Skeleton", () => {
    it("is a hidden sunken block that pulses (slower under reduced motion, see styles.css)", () => {
        const { container } = render(<Skeleton className="h-3 w-24" />);
        const block = container.firstElementChild;

        expect(block).toHaveAttribute("aria-hidden", "true");
        expect(block).toHaveClass(
            "block",
            "bg-surface-sunken",
            "rounded-xs",
            "animate-pulse",
            "h-3",
            "w-24",
        );
        expect(block).not.toHaveClass("motion-reduce:animate-none");
    });

    it("takes the image ground in a photo's place, and the caller's radius", () => {
        const { container } = render(<Skeleton tone="image" className="rounded-md" />);

        expect(container.firstElementChild).toHaveClass("bg-image-ground", "rounded-md");
        expect(container.firstElementChild).not.toHaveClass("rounded-thumb");
    });
});

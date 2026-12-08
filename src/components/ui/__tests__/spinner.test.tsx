import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Spinner } from "@/components/ui/spinner.tsx";

describe("Spinner", () => {
    it("is decorative by default", () => {
        const { container } = render(<Spinner />);

        expect(screen.queryByRole("status")).not.toBeInTheDocument();
        expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("announces its label as a polite status", () => {
        render(<Spinner label="Loading listings…" />);

        expect(screen.getByRole("status")).toHaveTextContent("Loading listings…");
    });

    it("is 16px and turns while work runs (slower under reduced motion, see styles.css)", () => {
        const { container } = render(<Spinner />);

        expect(container.querySelector("svg")).toHaveClass("size-4", "animate-spin");
        expect(container.querySelector("svg")).not.toHaveClass("motion-reduce:animate-none");
    });
});

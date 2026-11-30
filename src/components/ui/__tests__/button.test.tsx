import { render, screen } from "@testing-library/react";
import { Button, buttonVariants } from "@/components/ui/button.tsx";

describe("Button", () => {
    it("renders a 44px primary pill with the brass focus ring by default", () => {
        render(<Button>Save changes</Button>);

        const button = screen.getByRole("button", { name: "Save changes" });
        expect(button).toHaveAttribute("type", "button");
        expect(button).toHaveClass("h-11", "rounded-pill", "bg-ink", "text-surface", "focus-ring");
    });

    it("keeps an explicit submit type", () => {
        render(<Button type="submit">Send</Button>);

        expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute("type", "submit");
    });

    it("is disabled and busy while pending, with the pending label after a spinner", () => {
        const { container } = render(
            <Button pending pendingLabel="Saving…">
                Save changes
            </Button>,
        );

        const button = screen.getByRole("button", { name: "Saving…" });
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute("aria-busy", "true");
        expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("keeps its label while pending without a pending label", () => {
        render(<Button pending>Save changes</Button>);

        expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    });

    it("lends its look to a link with asChild", () => {
        render(
            <Button asChild variant="secondary" size="lg">
                <a href="/partner">Partner overview</a>
            </Button>,
        );

        const link = screen.getByRole("link", { name: "Partner overview" });
        expect(link).toHaveClass("h-12", "rounded-pill", "text-ink");
        expect(link).not.toHaveAttribute("type");
    });

    it("sizes an icon button as a circle", () => {
        expect(buttonVariants({ variant: "icon", size: "sm" }).split(" ")).toEqual(
            expect.arrayContaining(["h-10", "w-10", "px-0"]),
        );
    });

    it("lets a link button grow to touch height without padding", () => {
        expect(buttonVariants({ variant: "link" }).split(" ")).toEqual(
            expect.arrayContaining(["h-auto", "min-h-11", "px-0"]),
        );
        expect(buttonVariants({ variant: "link" }).split(" ")).not.toEqual(
            expect.arrayContaining(["h-11"]),
        );
    });
});

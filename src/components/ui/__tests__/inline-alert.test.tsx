import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";

describe("InlineAlert", () => {
    it("announces a failure as an alert, ringed in oxblood", () => {
        render(<InlineAlert>The listing source could not be saved.</InlineAlert>);

        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("The listing source could not be saved.");
        expect(alert).toHaveClass("shadow-[inset_0_0_0_1.5px_var(--oxblood)]", "bg-surface");
    });

    it("announces a notice politely, with its title and description", () => {
        render(
            <InlineAlert
                tone="neutral"
                ground="raised"
                title="Checking"
                description="One moment."
            />,
        );

        const status = screen.getByRole("status");
        expect(status).toHaveTextContent("CheckingOne moment.");
        expect(status).toHaveClass("shadow-ring", "bg-surface-raised");
    });
});

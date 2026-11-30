import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Checkbox, CheckboxCard } from "@/components/ui/checkbox.tsx";

describe("Checkbox", () => {
    it("is a native checkbox at 18px with the brass focus ring", () => {
        render(<Checkbox aria-label="Accept" />);

        const box = screen.getByRole("checkbox", { name: "Accept" });
        expect(box).toHaveAttribute("type", "checkbox");
        expect(box).toHaveClass("checkbox", "size-[18px]", "focus-ring");
    });

    it("reports the new state through onCheckedChange and onChange", async () => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();
        const onChange = vi.fn();
        render(
            <Checkbox aria-label="Notify" onCheckedChange={onCheckedChange} onChange={onChange} />,
        );

        await user.click(screen.getByRole("checkbox", { name: "Notify" }));

        expect(onCheckedChange).toHaveBeenCalledWith(true);
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("draws the dash for a partly selected group", () => {
        const { rerender } = render(
            <Checkbox aria-label="Select all" checked="indeterminate" readOnly />,
        );
        const box = screen.getByRole("checkbox", { name: "Select all" }) as HTMLInputElement;
        expect(box.indeterminate).toBe(true);
        expect(box).toBePartiallyChecked();

        rerender(<Checkbox aria-label="Select all" checked readOnly />);
        expect(box.indeterminate).toBe(false);
        expect(box).toBeChecked();
    });

    it("forwards its ref, so react-hook-form can register it", () => {
        const ref = { current: null as HTMLInputElement | null };
        render(<Checkbox aria-label="Terms" ref={ref} />);

        expect(ref.current).toBe(screen.getByRole("checkbox", { name: "Terms" }));
    });

    it("is 14px in filter lists", () => {
        render(<Checkbox aria-label="Available" size="sm" />);

        expect(screen.getByRole("checkbox", { name: "Available" })).toHaveClass("size-3.5");
    });
});

describe("CheckboxCard", () => {
    it("names the checkbox by its label and describes it by the description", async () => {
        const user = userEvent.setup();
        render(
            <CheckboxCard
                label="Show unassessed content"
                description="Listings our checks have not assessed yet."
            />,
        );

        const box = screen.getByRole("checkbox", { name: "Show unassessed content" });
        expect(box).toHaveAccessibleDescription("Listings our checks have not assessed yet.");

        await user.click(screen.getByText("Listings our checks have not assessed yet."));
        expect(box).toBeChecked();
    });

    it("keeps an error description beside its own", () => {
        render(
            <>
                <CheckboxCard
                    label="I confirm"
                    description="In good faith."
                    aria-invalid
                    aria-describedby="confirm-error"
                />
                <p id="confirm-error">Please confirm.</p>
            </>,
        );

        expect(screen.getByRole("checkbox", { name: "I confirm" })).toHaveAccessibleDescription(
            "In good faith. Please confirm.",
        );
    });
});

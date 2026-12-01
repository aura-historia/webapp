import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { Radio } from "@/components/ui/radio.tsx";

describe("Radio", () => {
    it("is a native radio that arrow keys move through", async () => {
        const user = userEvent.setup();
        render(
            <fieldset>
                <legend>Source type</legend>
                <label>
                    <Radio name="type" value="dealer" defaultChecked /> Dealer
                </label>
                <label>
                    <Radio name="type" value="auction" size="sm" /> Auction house
                </label>
            </fieldset>,
        );
        const dealer = screen.getByRole("radio", { name: "Dealer" });
        const auction = screen.getByRole("radio", { name: "Auction house" });
        expect(dealer).toBeChecked();
        expect(dealer).toHaveClass("radio", "focus-ring", "size-[18px]");
        expect(auction).toHaveClass("size-3.5");

        await user.click(auction);
        expect(auction).toBeChecked();
        expect(dealer).not.toBeChecked();

        await user.keyboard("{ArrowUp}");
        expect(dealer).toBeChecked();
        expect(dealer).toHaveFocus();
    });

    it("hands its input to a ref, as react-hook-form's register needs", () => {
        const ref = createRef<HTMLInputElement>();
        render(<Radio ref={ref} name="type" value="dealer" aria-label="Dealer" />);

        expect(ref.current).toBe(screen.getByRole("radio", { name: "Dealer" }));
    });
});

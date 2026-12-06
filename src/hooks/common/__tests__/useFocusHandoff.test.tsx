import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFocusHandoff } from "../useFocusHandoff.ts";

function Pair({ index, last }: { readonly index: number; readonly last: number }) {
    const handoff = useFocusHandoff({
        previousDisabled: index === 0,
        nextDisabled: index === last,
    });
    return (
        <>
            <button {...handoff.previous} type="button" disabled={index === 0}>
                Previous
            </button>
            <button {...handoff.next} type="button" disabled={index === last}>
                Next
            </button>
        </>
    );
}

describe("useFocusHandoff", () => {
    it("moves focus to Previous when the focused Next button is disabled at the end", () => {
        const { rerender } = render(<Pair index={1} last={2} />);
        const next = screen.getByRole("button", { name: "Next" });
        act(() => next.focus());

        rerender(<Pair index={2} last={2} />);

        expect(screen.getByRole("button", { name: "Previous" })).toHaveFocus();
    });

    it("moves focus to Next when the focused Previous button is disabled at the start", () => {
        const { rerender } = render(<Pair index={1} last={2} />);
        act(() => screen.getByRole("button", { name: "Previous" }).focus());

        rerender(<Pair index={0} last={2} />);

        expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
    });

    it("leaves focus alone when it is elsewhere", () => {
        const { rerender } = render(
            <>
                <input aria-label="Search" />
                <Pair index={1} last={2} />
            </>,
        );
        const field = screen.getByRole("textbox", { name: "Search" });
        act(() => field.focus());

        rerender(
            <>
                <input aria-label="Search" />
                <Pair index={2} last={2} />
            </>,
        );

        expect(field).toHaveFocus();
    });

    it("leaves focus alone once the reader has moved away from the button", () => {
        const { rerender } = render(<Pair index={1} last={2} />);
        const next = screen.getByRole("button", { name: "Next" });
        act(() => next.focus());
        // A click on the page blurs the button without a new focus target.
        act(() => next.blur());

        rerender(<Pair index={2} last={2} />);

        expect(screen.getByRole("button", { name: "Previous" })).not.toHaveFocus();
    });
});

import { act, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { useHiddenUntilFound } from "../useHiddenUntilFound.ts";

function Panel({ initiallyOpen = false }: { readonly initiallyOpen?: boolean }) {
    const [open, setOpen] = useState(initiallyOpen);
    const ref = useHiddenUntilFound<HTMLDivElement>({
        collapsed: !open,
        onFound: () => setOpen(true),
    });
    return (
        <>
            <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                Toggle
            </button>
            <div ref={ref} data-testid="panel" hidden={!open}>
                Answer text
            </div>
        </>
    );
}

describe("useHiddenUntilFound", () => {
    it("hides a collapsed panel until found", () => {
        render(<Panel />);

        expect(screen.getByTestId("panel")).toHaveAttribute("hidden", "until-found");
    });

    it("shows an open panel and hides it again, findable, when it closes", () => {
        render(<Panel initiallyOpen />);
        const panel = screen.getByTestId("panel");
        expect(panel).not.toHaveAttribute("hidden");

        act(() => screen.getByRole("button").click());

        expect(panel).toHaveAttribute("hidden", "until-found");
    });

    it("opens the panel when find-in-page reveals it", () => {
        render(<Panel />);
        const panel = screen.getByTestId("panel");

        // The browser removes `hidden` and fires `beforematch` on the element it reveals.
        act(() => {
            panel.removeAttribute("hidden");
            panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
        });

        expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
        expect(panel).not.toHaveAttribute("hidden");
    });
});

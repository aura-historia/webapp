import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    ResponsivePopover,
    type ResponsivePopoverMode,
} from "@/components/common/ResponsivePopover.tsx";
import { DrawerTitle } from "@/components/ui/drawer.tsx";
import { stubMatchMedia } from "@/test/utils.tsx";

function Harness({ mode }: { readonly mode?: ResponsivePopoverMode }) {
    const [open, setOpen] = useState(false);
    return (
        <ResponsivePopover
            open={open}
            onOpenChange={setOpen}
            mode={mode}
            trigger={<button type="button">Details</button>}
            popoverProps={{ "aria-label": "Details", "data-theme": "light" }}
            sheetProps={{ "aria-describedby": undefined }}
        >
            {(current) =>
                current === "popover" ? (
                    <p>In the popover</p>
                ) : (
                    <>
                        <DrawerTitle>Details</DrawerTitle>
                        <p>In the sheet</p>
                    </>
                )
            }
        </ResponsivePopover>
    );
}

describe("ResponsivePopover", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("floats beside its trigger from 768px and returns focus on Escape", async () => {
        stubMatchMedia(() => true);
        const user = userEvent.setup();
        render(<Harness />);

        const trigger = screen.getByRole("button", { name: "Details" });
        await user.click(trigger);
        expect(await screen.findByText("In the popover")).toBeInTheDocument();
        expect(screen.getByRole("dialog")).toHaveAttribute("data-theme", "light");

        await user.keyboard("{Escape}");
        expect(screen.queryByText("In the popover")).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it("becomes a bottom sheet below 768px", async () => {
        stubMatchMedia(() => false);
        const user = userEvent.setup();
        render(<Harness />);

        await user.click(screen.getByRole("button", { name: "Details" }));
        expect(await screen.findByText("In the sheet")).toBeInTheDocument();
        expect(screen.queryByText("In the popover")).not.toBeInTheDocument();
    });

    it("lets the layout force a mode", async () => {
        stubMatchMedia(() => true);
        const user = userEvent.setup();
        render(<Harness mode="sheet" />);

        await user.click(screen.getByRole("button", { name: "Details" }));
        expect(await screen.findByText("In the sheet")).toBeInTheDocument();
    });
});

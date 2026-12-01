import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/common/ConfirmDialog.tsx";

const base = {
    open: true,
    title: "Delete this address?",
    description: "Saved searches keep their copy.",
    confirmLabel: "Delete address",
};

describe("ConfirmDialog", () => {
    it("asks, then confirms with the named action", async () => {
        const user = userEvent.setup();
        const onConfirm = vi.fn();
        render(<ConfirmDialog {...base} onOpenChange={vi.fn()} onConfirm={onConfirm} />);

        expect(screen.getByRole("alertdialog")).toHaveAccessibleName("Delete this address?");
        await user.click(screen.getByRole("button", { name: "Delete address" }));
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("locks while the request runs: no Cancel, no Escape, a pending label", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        render(
            <ConfirmDialog
                {...base}
                pending
                pendingLabel="Deleting…"
                onOpenChange={onOpenChange}
                onConfirm={vi.fn()}
            />,
        );

        expect(screen.getByRole("alertdialog")).toHaveAttribute("aria-busy", "true");
        expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Abbrechen" })).toBeDisabled();
        await user.keyboard("{Escape}");
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it("shows a failure inside and stays open", () => {
        const onOpenChange = vi.fn();
        render(
            <ConfirmDialog
                {...base}
                error="The address changed."
                onOpenChange={onOpenChange}
                onConfirm={vi.fn()}
            />,
        );

        expect(screen.getByRole("alert")).toHaveTextContent("The address changed.");
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it("closes on Cancel when nothing is pending", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        render(<ConfirmDialog {...base} onOpenChange={onOpenChange} onConfirm={vi.fn()} />);

        await user.click(screen.getByRole("button", { name: /cancel|abbrechen/i }));
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });
});

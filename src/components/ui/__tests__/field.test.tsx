import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field, Input, inputVariants, Textarea, useFieldControl } from "@/components/ui/field.tsx";

describe("Field", () => {
    it("names the control by its label and describes it by the hint", () => {
        render(
            <Field label="Name" hint="As it should appear on invoices.">
                <Input />
            </Field>,
        );

        const input = screen.getByRole("textbox", { name: "Name" });
        expect(input).toHaveAccessibleDescription("As it should appear on invoices.");
        expect(input).toHaveAttribute("aria-invalid", "false");
    });

    it("describes the control by its error only while there is one", () => {
        const { rerender } = render(
            <Field label="E-mail" hint="We reply here.">
                <Input type="email" />
            </Field>,
        );
        expect(screen.queryByText("Enter an e-mail address.")).not.toBeInTheDocument();

        rerender(
            <Field label="E-mail" hint="We reply here." error="Enter an e-mail address.">
                <Input type="email" />
            </Field>,
        );

        const input = screen.getByRole("textbox", { name: "E-mail" });
        expect(input).toHaveAttribute("aria-invalid", "true");
        expect(input).toHaveAccessibleDescription("We reply here. Enter an e-mail address.");
        expect(screen.getByText("E-mail")).toHaveAttribute("data-error", "true");
    });

    it("marks an optional field in its label and a required one on its control", () => {
        render(
            <>
                <Field label="Company" optional>
                    <Input />
                </Field>
                <Field label="Message" required>
                    <Textarea />
                </Field>
            </>,
        );

        expect(screen.getByRole("textbox", { name: "Company (optional)" })).not.toHaveAttribute(
            "aria-required",
        );
        expect(screen.getByRole("textbox", { name: "Message" })).toHaveAttribute(
            "aria-required",
            "true",
        );
    });

    it("keeps a control's own id and description", () => {
        render(
            <Field label="Website" id="website" hint="With https://">
                <Input aria-describedby="website-note" />
            </Field>,
        );
        const input = screen.getByRole("textbox", { name: "Website" });

        expect(input).toHaveAttribute("id", "website");
        expect(input.getAttribute("aria-describedby")).toBe("website-hint website-note");
    });

    it("wires a custom control through useFieldControl", () => {
        function Select() {
            const control = useFieldControl({});
            return (
                <select {...control}>
                    <option>A</option>
                </select>
            );
        }
        render(
            <Field label="Type" error="Choose a type.">
                <Select />
            </Field>,
        );

        expect(screen.getByRole("combobox", { name: "Type" })).toHaveAttribute(
            "aria-invalid",
            "true",
        );
    });

    it("leaves a control outside a field untouched", () => {
        render(<Input aria-label="Search" />);

        expect(screen.getByRole("textbox", { name: "Search" })).not.toHaveAttribute("aria-invalid");
    });

    it("sizes text fields to 44px or 48px on either ground, 16px text on touch", () => {
        expect(inputVariants().split(" ")).toEqual(
            expect.arrayContaining([
                "h-11",
                "bg-surface",
                "pointer-coarse:text-field",
                "focus-ring",
            ]),
        );
        expect(inputVariants({ size: "lg", ground: "raised" }).split(" ")).toEqual(
            expect.arrayContaining(["h-12", "bg-surface-raised"]),
        );
    });
});

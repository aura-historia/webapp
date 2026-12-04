import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PasswordInput } from "../PasswordInput";

describe("PasswordInput", () => {
    it("reveals and hides the password with a labelled toggle", async () => {
        const user = userEvent.setup();
        render(
            <>
                <label htmlFor="pw">Passwort</label>
                <PasswordInput id="pw" defaultValue="Armoire1706!" />
            </>,
        );

        const input = screen.getByLabelText("Passwort");
        expect(input).toHaveAttribute("type", "password");

        // The toggle keeps one name; aria-pressed alone says whether the password shows.
        const toggle = screen.getByRole("button", { name: "Passwort anzeigen" });
        expect(toggle).toHaveAttribute("aria-pressed", "false");

        await user.click(toggle);
        expect(input).toHaveAttribute("type", "text");
        expect(toggle).toHaveAccessibleName("Passwort anzeigen");
        expect(toggle).toHaveAttribute("aria-pressed", "true");

        await user.click(toggle);
        expect(input).toHaveAttribute("type", "password");
    });
});

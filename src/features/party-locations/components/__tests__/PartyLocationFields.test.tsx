import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import {
    type PartyLocationFormValues,
    toPartyLocationFormValues,
} from "../../lib/partyLocationForm.ts";
import { PartyLocationFields } from "../PartyLocationFields.tsx";

function Harness() {
    const form = useForm<PartyLocationFormValues>({ defaultValues: toPartyLocationFormValues() });
    const roles = useWatch({ control: form.control, name: "roles" });
    return (
        <QueryClientProvider client={new QueryClient()}>
            <PartyLocationFields
                form={form}
                disabled={false}
                address={{
                    typed: false,
                    onType: vi.fn(),
                    onPick: vi.fn(),
                    onSearchAgain: vi.fn(),
                }}
            />
            <output data-testid="roles">{roles.join(",")}</output>
        </QueryClientProvider>
    );
}

describe("PartyLocationFields", () => {
    it("adds a business role when its chip is ticked and removes it when cleared", async () => {
        const user = userEvent.setup();
        render(<Harness />);
        const warehouse = screen.getByRole("checkbox", { name: "Lager" });

        await user.click(warehouse);
        expect(warehouse).toBeChecked();
        expect(screen.getByTestId("roles")).toHaveTextContent("WAREHOUSE");

        await user.click(warehouse);
        expect(warehouse).not.toBeChecked();
        expect(screen.getByTestId("roles")).toBeEmptyDOMElement();
    });
});

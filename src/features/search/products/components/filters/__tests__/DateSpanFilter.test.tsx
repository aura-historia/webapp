import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { FormProvider, useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    AuctionDateSpanFilter,
    CreationDateSpanFilter,
    UpdateDateSpanFilter,
} from "@/features/search/products/components/filters/DateSpanFilter.tsx";
import { expandFilterCard, renderWithRouter, stubMatchMedia } from "@/test/utils.tsx";

vi.mock("@/features/search/products/hooks/useFilterNavigation", () => ({
    useFilterNavigation: () => vi.fn(),
}));

afterEach(() => {
    vi.unstubAllGlobals();
});

const EMPTY_RANGE = { from: undefined, to: undefined };

function FormWrapper({
    children,
    values = {},
}: {
    readonly children: React.ReactNode;
    readonly values?: Record<string, { from?: Date; to?: Date }>;
}) {
    const methods = useForm({
        defaultValues: {
            auctionDate: EMPTY_RANGE,
            creationDate: EMPTY_RANGE,
            updateDate: EMPTY_RANGE,
            ...values,
        },
    });
    return <FormProvider {...methods}>{children}</FormProvider>;
}

describe.each([
    ["AuctionDateSpanFilter", AuctionDateSpanFilter, "Auktionsdatum"],
    ["CreationDateSpanFilter", CreationDateSpanFilter, "Hinzugefügt"],
    ["UpdateDateSpanFilter", UpdateDateSpanFilter, "Aktualisiert"],
] as const)("%s", (_name, Filter, title) => {
    it("renders a From and a To date field", () => {
        render(
            <FormWrapper>
                <Filter />
            </FormWrapper>,
        );

        expandFilterCard(title);
        expect(screen.getByText("Von")).toBeInTheDocument();
        expect(screen.getByText("Bis")).toBeInTheDocument();
        expect(screen.getAllByText("Beliebig")).toHaveLength(2);
    });

    it("opens the calendar and closes it once a day is picked", async () => {
        const user = userEvent.setup();
        render(
            <FormWrapper>
                <Filter />
            </FormWrapper>,
        );

        expandFilterCard(title);
        await user.click(screen.getByRole("button", { name: `${title} von` }));
        expect(screen.getByRole("dialog")).toBeInTheDocument();

        await user.click(screen.getByText("15"));

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.getAllByText("Beliebig")).toHaveLength(1);
    });

    it("summarises a set range in the heading and clears it", async () => {
        const user = userEvent.setup();
        const field = {
            Auktionsdatum: "auctionDate",
            Hinzugefügt: "creationDate",
            Aktualisiert: "updateDate",
        }[title];
        render(
            <FormWrapper values={{ [field]: { from: new Date(2026, 10, 14) } }}>
                <Filter defaultOpen />
            </FormWrapper>,
        );

        expect(screen.getAllByText(/14\. Nov\. 2026/).length).toBeGreaterThan(0);

        await user.click(screen.getByRole("button", { name: `${title} von löschen` }));

        expect(screen.getAllByText("Beliebig")).toHaveLength(2);
    });

    it("keeps a plan-locked group expandable but disables its date fields", async () => {
        const user = userEvent.setup();
        stubMatchMedia(() => true);
        renderWithRouter(
            <FormWrapper>
                <Filter disabled />
            </FormWrapper>,
        );

        const heading = await screen.findByRole("button", { name: title });
        expect(heading).toBeEnabled();
        expect(heading).toHaveAttribute("aria-expanded", "false");
        // The lock is a button whose popover holds the upgrade link, so keyboards reach it.
        await user.click(screen.getByRole("button", { name: "Nur für Pro & Ultimate" }));
        expect(await screen.findByRole("link", { name: "Jetzt upgraden" })).toHaveAttribute(
            "href",
            "/de/pricing",
        );
        await user.keyboard("{Escape}");

        await user.click(heading);

        expect(heading).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByRole("button", { name: `${title} von` })).toBeDisabled();
        expect(screen.getByRole("button", { name: `${title} bis` })).toBeDisabled();
    });
});

describe("DateSpanFilter validation", () => {
    it("marks the To field and shows the date-order error", () => {
        function Invalid() {
            const methods = useForm({
                defaultValues: {
                    auctionDate: { from: new Date(2026, 10, 14), to: new Date(2026, 10, 2) },
                },
                errors: {
                    auctionDate: {
                        to: { type: "custom", message: "Startdatum muss vor dem Enddatum liegen" },
                    },
                },
            });
            return (
                <FormProvider {...methods}>
                    <AuctionDateSpanFilter defaultOpen />
                </FormProvider>
            );
        }

        render(<Invalid />);

        // Linked to the field it is about rather than announced as an alert.
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        const to = screen.getByRole("button", { name: /^Auktionsdatum bis:/ });
        expect(to).toHaveAttribute("aria-invalid", "true");
        expect(to).toHaveAccessibleDescription(/Startdatum muss vor dem Enddatum liegen/);
    });
});

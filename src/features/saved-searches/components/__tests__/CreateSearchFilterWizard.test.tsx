import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateSearchFilterWizard } from "../CreateSearchFilterWizard.tsx";
import { renderWithRouter, stubMatchMedia } from "@/test/utils.tsx";
import type { UserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";

const mockCreateMutate = vi.hoisted(() => vi.fn());
const mockUpdateMutate = vi.hoisted(() => vi.fn());
const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("motion/react", () => ({
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    MotionConfig: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    motion: {
        div: ({ children, className }: React.HTMLAttributes<HTMLDivElement>) => (
            <div className={className}>{children}</div>
        ),
    },
}));

vi.mock("@/features/saved-searches/api/useCreateUserSearchFilter.ts", () => ({
    useCreateUserSearchFilter: () => ({ mutate: mockCreateMutate, isPending: false }),
}));

vi.mock("@/features/saved-searches/api/useUpdateUserSearchFilter.ts", () => ({
    useUpdateUserSearchFilter: () => ({ mutate: mockUpdateMutate, isPending: false }),
}));

const mockSubscription = vi.hoisted(() => ({ current: "ultimate" }));
vi.mock("@/features/account-management/hooks/useUserAccount.ts", () => ({
    useUserAccount: () => ({
        data: { subscriptionType: mockSubscription.current },
        isPending: false,
    }),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@tanstack/react-query")>();
    return { ...actual, useQuery: vi.fn(() => ({ data: undefined })) };
});

vi.mock("sonner", () => ({ toast: mockToast }));

vi.mock("@/features/saved-searches/components/SearchFilterWizardConfirmStep.tsx", () => ({
    SearchFilterWizardConfirmStep: () => (
        <div data-testid="confirm-step">
            Zusammenfassung
            <button type="button">Preview listing action</button>
        </div>
    ),
}));
vi.mock("@/features/saved-searches/components/SearchFilterLocationStep.tsx", () => ({
    SearchFilterLocationStep: ({ disabled }: { disabled?: boolean }) => (
        <div data-testid="location-step" data-disabled={disabled ? "true" : undefined} />
    ),
}));
vi.mock("@/features/saved-searches/components/SearchFilterShippingSection.tsx", () => ({
    SearchFilterShippingSection: ({
        value,
        unsupported,
        disabled,
        problem,
        onChange,
    }: {
        value?: { country?: string };
        unsupported: boolean;
        disabled?: boolean;
        problem?: string;
        onChange: (next: unknown, destination: unknown) => void;
    }) => (
        <div
            data-testid="shipping-section"
            data-country={value?.country}
            data-unsupported={unsupported ? "true" : undefined}
            data-disabled={disabled ? "true" : undefined}
        >
            {problem}
            <button type="button" onClick={() => onChange(SHIPPING_DE, HOME_DESTINATION)}>
                Use home
            </button>
            <button type="button" onClick={() => onChange(SHIPPING_DE, undefined)}>
                Choose Germany
            </button>
            <button type="button" onClick={() => onChange(undefined, undefined)}>
                Reset delivery
            </button>
        </div>
    ),
}));
vi.mock("@/features/search/products/hooks/useSearchOrigin.ts", () => ({
    useSearchOrigin: () => ({ status: "none" }),
}));
vi.mock("@/features/search/products/components/filters/PriceSpanFilter.tsx", () => ({
    PriceSpanFilter: () => <div data-testid="price-filter" />,
}));
vi.mock("@/features/search/products/components/filters/ProductStateFilter.tsx", () => ({
    ProductStateFilter: () => <div data-testid="state-filter" />,
}));
vi.mock("@/features/search/common/components/SearchFilterFormProvider.tsx", () => ({
    SearchFilterFormProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/features/search/products/components/filters/MerchantFilters.tsx", () => ({
    MerchantFilters: () => <div data-testid="merchant-filter" />,
}));
vi.mock("@/features/search/products/components/filters/DateSpanFilter.tsx", () => ({
    AuctionDateSpanFilter: () => <div data-testid="auction-date-filter" />,
    CreationDateSpanFilter: () => <div data-testid="creation-date-filter" />,
    UpdateDateSpanFilter: () => <div data-testid="update-date-filter" />,
}));

const SHIPPING_DE = vi.hoisted(() => ({
    country: "DE",
    referenceRelease: "iso3166-test",
    interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
    maximumPerItem: { amount: 4000, currency: "EUR" },
}));
const HOME_DESTINATION = vi.hoisted(() => ({
    key: "address:a1",
    label: "Home",
    country: "DE",
    searchLocation: true,
    acceptance: { kind: "ADDRESS", addressId: "a1" },
}));
const SOURCE_SHIPPING = {
    country: "FR",
    referenceRelease: "iso3166-test",
    interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
    service: "EXPRESS",
    maximumPerItem: { amount: 4000, currency: "EUR" },
} as unknown as NonNullable<UserSearchFilter["shipping"]>;

const mockFilter: UserSearchFilter = {
    userId: "user-1",
    id: "filter-1",
    name: "Barock Möbel",
    notifications: false,
    state: "ACTIVE",
    search: { q: "Tisch" },
    created: new Date("2024-01-01"),
    updated: new Date("2024-03-01"),
};

const TOTAL_STEPS = 7;

async function navigateToConfirmStep(user: ReturnType<typeof userEvent.setup>) {
    for (let i = 1; i < TOTAL_STEPS; i++) {
        await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
    }
}

describe("CreateSearchFilterWizard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSubscription.current = "ultimate";
    });

    describe("focus on open", () => {
        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it("starts in the name field with a mouse or trackpad", async () => {
            stubMatchMedia((query) => query === "(pointer: fine)");
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );

            await waitFor(() =>
                expect(
                    screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
                ).toHaveFocus(),
            );
        });

        it("keeps the keyboard closed on touch screens by focusing the dialog", async () => {
            stubMatchMedia(() => false);
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );

            const dialog = screen.getByRole("dialog", { name: "Suchauftrag anlegen" });
            await waitFor(() => expect(dialog).toHaveFocus());
            expect(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
            ).not.toHaveFocus();
        });
    });

    describe("rendering", () => {
        it("renders the dialog title when open", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(screen.getByRole("dialog", { name: "Suchauftrag anlegen" })).toBeInTheDocument();
        });

        it("renders edit title in edit mode", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            expect(
                screen.getByRole("dialog", { name: "Suchauftrag bearbeiten" }),
            ).toBeInTheDocument();
        });

        it("renders duplicate title in duplicate mode", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={mockFilter}
                    />,
                ),
            );
            expect(
                screen.getByRole("dialog", { name: "Suchauftrag duplizieren" }),
            ).toBeInTheDocument();
        });

        it("renders name and query input fields on step 1", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
            ).toBeInTheDocument();
            expect(screen.getByRole("textbox", { name: /Suchbegriff/i })).toBeInTheDocument();
        });

        it("does not render the dialog when closed", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open={false} onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        it("renders the step header with the step count, title and description", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(screen.getAllByText(/Schritt 1 von 7/).length).toBeGreaterThan(0);
            expect(
                screen.getByRole("heading", { level: 3, name: "Suchbegriff & Name" }),
            ).toBeInTheDocument();
            expect(
                screen.getByText(
                    "Geben Sie Ihrem Suchauftrag einen Namen und die Begriffe, nach denen er suchen soll.",
                ),
            ).toBeInTheDocument();
        });

        it("renders a stepper with all seven steps, marking the current one", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            const stepper = screen.getByRole("list", { name: "Schritte" });
            const steps = within(stepper).getAllByRole("button");
            expect(steps).toHaveLength(7);
            expect(steps[0]).toHaveAttribute("aria-current", "step");
            expect(steps[0]).toHaveTextContent("Suchbegriff & Name");
            expect(steps[2]).toHaveTextContent("Standort");
            expect(steps[3]).toHaveTextContent("Lieferung & Abholung");
            expect(steps[6]).toHaveTextContent("Zusammenfassung");
        });

        it("reports the progress of the current step", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            const progress = screen.getByRole("progressbar", { name: "Fortschritt" });
            expect(progress).toHaveAttribute("aria-valuenow", "1");
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            expect(progress).toHaveAttribute("aria-valuenow", "2");
        });

        it("jumps to a step from the stepper", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            const stepper = screen.getByRole("list", { name: "Schritte" });
            await user.click(within(stepper).getByRole("button", { name: /Zusammenfassung/ }));
            expect(screen.getByTestId("confirm-step")).toBeInTheDocument();
            expect(within(stepper).getAllByRole("button")[6]).toHaveAttribute(
                "aria-current",
                "step",
            );
        });

        it("does not jump past step 1 from the stepper while step 1 is invalid", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            const stepper = screen.getByRole("list", { name: "Schritte" });
            await user.click(within(stepper).getByRole("button", { name: /Zusammenfassung/ }));
            expect(screen.queryByTestId("confirm-step")).not.toBeInTheDocument();
        });

        it("closes from the close buttons", async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={onOpenChange} mode="create" />,
                ),
            );
            const closeButtons = screen.getAllByRole("button", { name: "Schließen" });
            expect(closeButtons).toHaveLength(2);
            await user.click(closeButtons[0]);
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });
    });

    describe("mode: create", () => {
        it("starts with empty name and query fields", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(screen.getByRole("textbox", { name: /Name des Suchauftrags/i })).toHaveValue("");
            expect(screen.getByRole("textbox", { name: /Suchbegriff/i })).toHaveValue("");
        });

        it("keeps password managers from filling the filter name (#1492)", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            const name = screen.getByRole("textbox", { name: /Name des Suchauftrags/i });
            expect(name).toHaveAttribute("name", "searchFilterName");
            expect(name).toHaveAttribute("autocomplete", "off");
            expect(name).toHaveAttribute("data-1p-ignore");
            expect(name).toHaveAttribute("data-lpignore", "true");
        });

        it("does not advance to step 2 when name and query are empty", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            expect(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
            ).toBeInTheDocument();
        });

        it("pressing Enter in the query field adds a tag instead of advancing the step", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );

            await user.type(screen.getByRole("textbox", { name: /Suchbegriff/i }), "Tisch{Enter}");

            expect(screen.getByText("Tisch")).toBeInTheDocument();
            expect(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
            ).toBeInTheDocument();
        });

        it("does not add a query term shorter than 3 characters as a tag", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );

            const queryInput = screen.getByRole("textbox", { name: /Suchbegriff/i });
            await user.type(queryInput, "ab{Enter}");

            expect(screen.queryByText("ab")).not.toBeInTheDocument();
            expect(queryInput).toHaveValue("ab");
            expect(
                screen.getByText("Jeder Suchbegriff muss mindestens 3 Zeichen lang sein."),
            ).toBeInTheDocument();
        });

        it("shows a validation error and does not advance when no query term was added", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );

            await user.type(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
                "Kurzer Filter",
            );
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));

            expect(
                screen.getByText("Bitte geben Sie mindestens einen Suchbegriff ein."),
            ).toBeInTheDocument();
            expect(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
            ).toBeInTheDocument();
        });

        it("calls createFilter on save", async () => {
            const user = userEvent.setup();
            mockCreateMutate.mockImplementation((_data: unknown, opts: { onSuccess: () => void }) =>
                opts?.onSuccess?.(),
            );

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );

            await user.type(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
                "Neuer Filter",
            );
            await user.type(screen.getByRole("textbox", { name: /Suchbegriff/i }), "Tisch");

            await navigateToConfirmStep(user);

            await user.click(screen.getByRole("button", { name: /Speichern/i }));

            expect(mockCreateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ name: "Neuer Filter" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
            expect(mockUpdateMutate).not.toHaveBeenCalled();
        });

        it("opens on the given step with initial values and reports the save", async () => {
            const user = userEvent.setup();
            const onSaved = vi.fn();
            const onOpenChange = vi.fn();
            mockCreateMutate.mockImplementation((_data: unknown, opts: { onSuccess: () => void }) =>
                opts?.onSuccess?.(),
            );
            const initialValues = {
                name: "Bronzen",
                queryTerms: ["Chiparus"],
                notifications: false,
            };

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={onOpenChange}
                        mode="create"
                        initialValues={initialValues}
                        initialStep={2}
                        onSaved={onSaved}
                    />,
                ),
            );

            expect(screen.getAllByText(/Schritt 2 von 7/).length).toBeGreaterThan(0);
            for (let step = 2; step < TOTAL_STEPS; step++) {
                await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            }
            await user.click(screen.getByRole("button", { name: /Speichern/i }));

            expect(mockCreateMutate).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: "Bronzen",
                    notifications: false,
                    search: expect.objectContaining({ queryTerms: ["Chiparus"] }),
                }),
                expect.anything(),
            );
            expect(onOpenChange).toHaveBeenCalledWith(false);
            expect(onSaved).toHaveBeenCalled();
        });
    });

    describe("mode: edit", () => {
        it("pre-fills name and query from the existing filter", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            expect(screen.getByRole("textbox", { name: /Name des Suchauftrags/i })).toHaveValue(
                "Barock Möbel",
            );
            expect(screen.getByText("Tisch")).toBeInTheDocument();
        });

        it("calls updateFilter (not createFilter) on save", async () => {
            const user = userEvent.setup();
            mockUpdateMutate.mockImplementation((_data: unknown, opts: { onSuccess: () => void }) =>
                opts?.onSuccess?.(),
            );

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );

            await navigateToConfirmStep(user);

            await user.click(screen.getByRole("button", { name: /Speichern/i }));

            expect(mockUpdateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ id: "filter-1" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
            expect(mockCreateMutate).not.toHaveBeenCalled();
        });
    });

    describe("mode: duplicate", () => {
        it("pre-fills name with 'Kopie von <name>' prefix", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={mockFilter}
                    />,
                ),
            );
            expect(screen.getByRole("textbox", { name: /Name des Suchauftrags/i })).toHaveValue(
                "Kopie von Barock Möbel",
            );
        });

        it("pre-fills query from the original filter", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={mockFilter}
                    />,
                ),
            );
            expect(screen.getByText("Tisch")).toBeInTheDocument();
        });

        it("calls createFilter (not updateFilter) on save", async () => {
            const user = userEvent.setup();
            mockCreateMutate.mockImplementation((_data: unknown, opts: { onSuccess: () => void }) =>
                opts?.onSuccess?.(),
            );

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={mockFilter}
                    />,
                ),
            );

            await navigateToConfirmStep(user);

            await user.click(screen.getByRole("button", { name: /Speichern/i }));

            expect(mockCreateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ name: "Kopie von Barock Möbel" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
            expect(mockUpdateMutate).not.toHaveBeenCalled();
        });
    });

    describe("save directly", () => {
        it("renders the save-directly button on step 1", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(screen.getByRole("button", { name: /Speichern/i })).toBeInTheDocument();
        });

        it("renders the save-directly button on a filter step", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            expect(screen.getByRole("button", { name: /Speichern/i })).toBeInTheDocument();
        });

        it("does not render the save-directly button on the confirm step", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            await navigateToConfirmStep(user);
            expect(screen.queryByRole("button", { name: /^Weiter$/i })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /^Speichern$/i })).not.toBeInTheDocument();
            expect(
                screen.getByRole("button", { name: "Suchauftrag speichern" }),
            ).toBeInTheDocument();
        });

        it("does not save when form is invalid on step 1", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            expect(mockCreateMutate).not.toHaveBeenCalled();
        });

        it("calls createFilter directly from step 1 with valid form data", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            await user.type(
                screen.getByRole("textbox", { name: /Name des Suchauftrags/i }),
                "Schnellfilter",
            );
            await user.type(screen.getByRole("textbox", { name: /Suchbegriff/i }), "Stuhl");
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            expect(mockCreateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ name: "Schnellfilter" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
        });

        it("calls createFilter directly from a filter step", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            expect(mockUpdateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ id: "filter-1" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
        });

        it("calls updateFilter directly in edit mode from step 1", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            expect(mockUpdateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ id: "filter-1" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
        });
    });

    describe("location", () => {
        const savedGeography = {
            countries: [],
            subdivisions: [],
            origin: { latitude: 51.34, longitude: 12.37 },
            radius: { amount: 8000, unit: "METERS" as const },
            mode: "STRICT" as const,
        };
        const filterWithLocation: UserSearchFilter = { ...mockFilter, geography: savedGeography };

        it("leaves the saved location out of an edit that does not change it", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={filterWithLocation}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [{ patch }] = mockUpdateMutate.mock.calls[0];
            expect(patch).not.toHaveProperty("geography");
        });

        it("copies the saved location verbatim into a duplicate", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={filterWithLocation}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            expect(mockCreateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ geography: savedGeography }),
                expect.anything(),
            );
        });

        it("shows the Location step third", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={filterWithLocation}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            expect(screen.getByTestId("location-step")).toBeInTheDocument();
            expect(screen.getAllByText(/Schritt 3 von 7/).length).toBeGreaterThan(0);
        });

        it("keeps the Location step usable on Pro", async () => {
            mockSubscription.current = "pro";
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={filterWithLocation}
                        initialStep={3}
                    />,
                ),
            );
            expect(screen.getByTestId("location-step")).not.toHaveAttribute("data-disabled");
            expect(screen.queryByText("Nur für Pro & Ultimate")).toBeNull();
        });

        describe("on the Free plan", () => {
            beforeEach(() => {
                mockSubscription.current = "free";
            });

            it("locks the Location step", async () => {
                await act(() =>
                    renderWithRouter(
                        <CreateSearchFilterWizard
                            open
                            onOpenChange={vi.fn()}
                            mode="create"
                            initialStep={3}
                        />,
                    ),
                );
                expect(screen.getByTestId("location-step")).toHaveAttribute(
                    "data-disabled",
                    "true",
                );
                expect(screen.getByText("Nur für Pro & Ultimate")).toBeInTheDocument();
                const upgradeLinks = screen.getAllByRole("link", { name: "Jetzt upgraden" });
                expect(upgradeLinks.length).toBeGreaterThan(0);
                for (const link of upgradeLinks) {
                    expect(link).toHaveAttribute("href", "/de/pricing");
                }
                const steps = screen.getAllByRole("listitem");
                expect(steps[2]).toHaveTextContent("Pro & Ultimate");
            });

            it("does not copy a saved location into a duplicate", async () => {
                const user = userEvent.setup();
                await act(() =>
                    renderWithRouter(
                        <CreateSearchFilterWizard
                            open
                            onOpenChange={vi.fn()}
                            mode="duplicate"
                            filter={filterWithLocation}
                        />,
                    ),
                );
                await user.click(screen.getByRole("button", { name: /Speichern/i }));
                const [data] = mockCreateMutate.mock.calls[0];
                expect(data).not.toHaveProperty("geography");
            });
        });
    });

    describe("delivery & pick-up", () => {
        const filterWithShipping: UserSearchFilter = { ...mockFilter, shipping: SOURCE_SHIPPING };

        it("shows the delivery group on its own fourth step, after Location", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={filterWithShipping}
                        initialStep={4}
                    />,
                ),
            );
            expect(screen.getByTestId("shipping-section")).toHaveAttribute("data-country", "FR");
            expect(screen.getAllByText(/Schritt 4 von 7/).length).toBeGreaterThan(0);
            expect(
                screen.getByRole("heading", { level: 3, name: "Lieferung & Abholung" }),
            ).toBeInTheDocument();
            expect(screen.queryByTestId("location-step")).toBeNull();
        });

        it("leaves the saved predicate out of an edit that does not change it", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={filterWithShipping}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [{ patch }] = mockUpdateMutate.mock.calls[0];
            expect(patch).not.toHaveProperty("shipping");
            expect(patch).not.toHaveProperty("acceptShippingDestination");
        });

        it("clears the whole predicate with null when reset on edit", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={filterWithShipping}
                        initialStep={4}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: "Reset delivery" }));
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [{ patch }] = mockUpdateMutate.mock.calls[0];
            expect(patch.shipping).toBeNull();
        });

        it("sends the authored country with the chosen address as acceptance", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="create"
                        initialValues={{ name: "Kommoden", queryTerms: ["Kommode"] }}
                        initialStep={4}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: "Use home" }));
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [data] = mockCreateMutate.mock.calls[0];
            expect(data.shipping).toEqual(SHIPPING_DE);
            expect(data.acceptShippingDestination).toEqual({ kind: "ADDRESS", addressId: "a1" });
        });

        it("sends a directly chosen country without acceptance", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="create"
                        initialValues={{ name: "Kommoden", queryTerms: ["Kommode"] }}
                        initialStep={4}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: "Choose Germany" }));
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [data] = mockCreateMutate.mock.calls[0];
            expect(data.shipping).toEqual(SHIPPING_DE);
            expect(data).not.toHaveProperty("acceptShippingDestination");
        });

        it("clears the country so the address is picked again when the backend rejects it", async () => {
            const user = userEvent.setup();
            const { ApiProblemError } = await import("@/lib/api/requestError.ts");
            mockCreateMutate.mockImplementationOnce(
                (_data: unknown, opts: { onError: (error: Error) => void }) =>
                    opts.onError(new ApiProblemError("Ungültig", 400, "BAD_BODY_VALUE")),
            );
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="create"
                        initialValues={{ name: "Kommoden", queryTerms: ["Kommode"] }}
                        initialStep={4}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: "Use home" }));
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const message =
                "Ihre Adresse konnte nicht bestätigt werden. Wählen Sie die Adresse erneut.";
            expect(mockToast.error).toHaveBeenCalledWith(message);
            expect(screen.getByTestId("shipping-section")).toHaveTextContent(message);
            expect(screen.getByTestId("shipping-section")).not.toHaveAttribute("data-country");

            // Nothing unconfirmed is saved: without a new choice the filter has no delivery country.
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [data] = mockCreateMutate.mock.calls[1];
            expect(data).not.toHaveProperty("shipping");
            expect(data).not.toHaveProperty("acceptShippingDestination");
        });

        it("keeps an unreadable predicate as saved and offers to remove it", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={{ ...mockFilter, shipping: "UNSUPPORTED" }}
                        initialStep={4}
                    />,
                ),
            );
            expect(screen.getByTestId("shipping-section")).toHaveAttribute(
                "data-unsupported",
                "true",
            );
        });

        it("copies a saved predicate into a duplicate", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={filterWithShipping}
                    />,
                ),
            );
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [data] = mockCreateMutate.mock.calls[0];
            expect(data.shipping).toEqual(SOURCE_SHIPPING);
            expect(data).not.toHaveProperty("acceptShippingDestination");
        });

        it("locks the step and sends nothing on the Free plan", async () => {
            mockSubscription.current = "free";
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="duplicate"
                        filter={filterWithShipping}
                        initialStep={4}
                    />,
                ),
            );
            expect(screen.getByTestId("shipping-section")).toHaveAttribute("data-disabled", "true");
            await user.click(screen.getByRole("button", { name: /Speichern/i }));
            const [data] = mockCreateMutate.mock.calls[0];
            expect(data).not.toHaveProperty("shipping");
        });
    });

    describe("navigation", () => {
        it("renders the cancel button on step 1", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={vi.fn()} mode="create" />,
                ),
            );
            expect(screen.getByRole("button", { name: /Abbrechen/i })).toBeInTheDocument();
        });

        it("calls onOpenChange(false) when cancel is clicked", async () => {
            const user = userEvent.setup();
            const onOpenChange = vi.fn();

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard open onOpenChange={onOpenChange} mode="create" />,
                ),
            );

            await user.click(screen.getByRole("button", { name: /Abbrechen/i }));
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });

        it("shows back button on step 2", async () => {
            const user = userEvent.setup();

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );

            await user.click(screen.getByRole("button", { name: /^Weiter$/i }));
            expect(screen.getByRole("button", { name: /Zurück/i })).toBeInTheDocument();
        });

        it("shows the confirm step content after navigating to last step", async () => {
            const user = userEvent.setup();

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );

            await navigateToConfirmStep(user);

            expect(screen.getByTestId("confirm-step")).toBeInTheDocument();
        });

        it("saves when Enter is pressed on the confirm step", async () => {
            const user = userEvent.setup();
            mockUpdateMutate.mockImplementation((_data: unknown, opts: { onSuccess: () => void }) =>
                opts?.onSuccess?.(),
            );

            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );

            await navigateToConfirmStep(user);
            await user.keyboard("{Enter}");

            expect(mockUpdateMutate).toHaveBeenCalledWith(
                expect.objectContaining({ id: "filter-1" }),
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
        });

        it("makes step 1 a real form whose submit button is Next", async () => {
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );

            const name = screen.getByRole("textbox", { name: /Name/ });
            expect(name).toBeRequired();
            const form = name.closest("form");
            expect(form).not.toBeNull();
            // Next sits in the dialog footer, outside the form, and submits it through `form`,
            // which makes it the default button for Enter in the name field.
            const next = screen.getByRole("button", { name: /^Weiter$/i });
            expect(next).toHaveAttribute("type", "submit");
            expect(next).toHaveAttribute("form", form?.id);

            await act(async () => {
                fireEvent.submit(form as HTMLFormElement);
            });

            expect((await screen.findAllByText(/Schritt 2 von 7/)).length).toBeGreaterThan(0);
        });

        it("does not save when Enter activates an interactive preview control", async () => {
            const user = userEvent.setup();
            await act(() =>
                renderWithRouter(
                    <CreateSearchFilterWizard
                        open
                        onOpenChange={vi.fn()}
                        mode="edit"
                        filter={mockFilter}
                    />,
                ),
            );

            await navigateToConfirmStep(user);
            screen.getByRole("button", { name: "Preview listing action" }).focus();
            await user.keyboard("{Enter}");

            expect(mockUpdateMutate).not.toHaveBeenCalled();
        });
    });
});

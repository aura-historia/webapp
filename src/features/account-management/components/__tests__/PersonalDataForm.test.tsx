import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/utils.tsx";
import { PersonalDataForm } from "../PersonalDataForm";
import type { UseQueryResult, UseMutationResult } from "@tanstack/react-query";
import type {
    UserAccountData,
    UserAccountPatchData,
} from "@/data/internal/account/UserAccountData.ts";

const mockToast = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
}));

vi.mock("sonner", () => ({
    toast: mockToast,
}));

vi.mock("@/features/account-management/hooks/useUserAccount.ts");
vi.mock("@/features/account-management/hooks/usePatchUserAccount.ts");

const renderWithQueryClient = (component: React.ReactElement) => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    return render(<QueryClientProvider client={queryClient}>{component}</QueryClientProvider>);
};

describe("PersonalDataForm", () => {
    const mockUserData: UserAccountData = {
        userId: "test-user-id",
        email: "test@example.com",
        firstName: "John",
        lastName: "Doe",
        language: "en",
        currency: "EUR",
        unitSystem: "METRIC",
        showUnassessedOrSensitiveContent: false,
        role: "USER",
        subscriptionType: "free",
    };

    let mockMutate: ReturnType<typeof vi.fn>;

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    beforeEach(async () => {
        vi.clearAllMocks();
        mockMutate = vi.fn();
        // From 768px: the preference pickers open as popovers.
        stubMatchMedia(() => true);

        const { useUserAccount } = await import(
            "@/features/account-management/hooks/useUserAccount.ts"
        );
        const { useUpdateUserAccount } = await import(
            "@/features/account-management/hooks/usePatchUserAccount.ts"
        );

        vi.mocked(useUserAccount).mockReturnValue({
            data: mockUserData,
            isLoading: false,
            isError: false,
            error: null,
        } as UseQueryResult<UserAccountData>);

        vi.mocked(useUpdateUserAccount).mockReturnValue({
            mutate: mockMutate,
            isPending: false,
        } as unknown as UseMutationResult<UserAccountData, Error, UserAccountPatchData>);
    });

    it("should render form with pre-filled user data", () => {
        renderWithQueryClient(<PersonalDataForm />);

        const emailInput = screen.getByLabelText("E-Mail");
        expect(emailInput).toHaveValue("test@example.com");
        expect(emailInput).toHaveAttribute("readonly");
        expect(screen.getByDisplayValue("John")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Doe")).toBeInTheDocument();
    });

    it("shows an international domain in its Unicode form", async () => {
        const { useUserAccount } = await import(
            "@/features/account-management/hooks/useUserAccount.ts"
        );
        vi.mocked(useUserAccount).mockReturnValue({
            data: { ...mockUserData, email: "info@xn--mller-antiquitten-3qb65b.de" },
            isLoading: false,
            isError: false,
            error: null,
        } as UseQueryResult<UserAccountData>);

        renderWithQueryClient(<PersonalDataForm />);

        expect(screen.getByLabelText("E-Mail")).toHaveValue("info@müller-antiquitäten.de");
    });

    it("should validate firstName minimum length", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<PersonalDataForm />);

        const firstNameInput = screen.getByLabelText("Vorname");
        await user.clear(firstNameInput);
        await user.type(firstNameInput, "A");
        await user.click(screen.getByRole("button", { name: /änderungen speichern/i }));

        await waitFor(() => {
            expect(screen.getByText(/mindestens 2 zeichen/i)).toBeInTheDocument();
        });

        expect(mockMutate).not.toHaveBeenCalled();
    });

    it("should validate firstName invalid characters", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<PersonalDataForm />);

        const firstNameInput = screen.getByLabelText("Vorname");
        await user.clear(firstNameInput);
        await user.type(firstNameInput, "John123");
        await user.click(screen.getByRole("button", { name: /änderungen speichern/i }));

        await waitFor(() => {
            expect(screen.getByText(/nur buchstaben.*erlaubt/i)).toBeInTheDocument();
        });

        expect(mockMutate).not.toHaveBeenCalled();
    });

    it("should submit form with updated data", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<PersonalDataForm />);

        const firstNameInput = screen.getByLabelText("Vorname");
        await user.clear(firstNameInput);
        await user.type(firstNameInput, "Jane");

        await user.click(screen.getByRole("button", { name: /änderungen speichern/i }));

        await waitFor(() => {
            expect(mockMutate).toHaveBeenCalledWith(
                {
                    firstName: "Jane",
                    lastName: "Doe",
                    language: "en",
                    currency: "EUR",
                    unitSystem: "METRIC",
                },
                expect.objectContaining({
                    onSuccess: expect.any(Function),
                }),
            );
        });
    });

    it("offers every supported currency and submits a newly supported one", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<PersonalDataForm />);

        await user.click(screen.getByRole("button", { name: /^Währung/ }));
        expect(screen.getAllByRole("option")).toHaveLength(30);
        await user.click(screen.getByRole("option", { name: /Schwedische Krone/ }));
        await user.click(screen.getByRole("button", { name: /änderungen speichern/i }));

        await waitFor(() =>
            expect(mockMutate).toHaveBeenCalledWith(
                expect.objectContaining({ currency: "SEK" }),
                expect.any(Object),
            ),
        );
    });

    it("sends an explicit visibility change", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<PersonalDataForm />);
        await user.click(screen.getByRole("checkbox"));
        await user.click(screen.getByRole("button", { name: /änderungen speichern/i }));
        await waitFor(() =>
            expect(mockMutate).toHaveBeenCalledWith(
                expect.objectContaining({ showUnassessedOrSensitiveContent: true }),
                expect.any(Object),
            ),
        );
    });

    it("should show success toast after successful update", async () => {
        const user = userEvent.setup();

        mockMutate.mockImplementation((_data, options) => {
            options?.onSuccess?.(mockUserData);
        });

        renderWithQueryClient(<PersonalDataForm />);

        await user.click(screen.getByRole("button", { name: /änderungen speichern/i }));

        await waitFor(() => {
            expect(mockToast.success).toHaveBeenCalledWith(
                "Persönliche Daten erfolgreich aktualisiert",
            );
        });
    });

    it("should show spinner and disable button while submitting", async () => {
        const { useUpdateUserAccount } = await import(
            "@/features/account-management/hooks/usePatchUserAccount.ts"
        );

        vi.mocked(useUpdateUserAccount).mockReturnValue({
            mutate: mockMutate,
            isPending: true,
        } as unknown as UseMutationResult<UserAccountData, Error, UserAccountPatchData>);

        renderWithQueryClient(<PersonalDataForm />);

        const submitButton = screen.getByRole("button", { name: /änderungen speichern/i });
        expect(submitButton).toBeDisabled();
    });
});

import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

type MutateOptions = {
    onSuccess?: (value: unknown) => void;
    onError?: (error: Error) => void;
    onSettled?: () => void;
};

const mockCreate = vi.hoisted(() => vi.fn());
const mockSetDestination = vi.hoisted(() => vi.fn());
const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const destinationQuery = vi.hoisted(() => ({
    current: { data: { version: 4, destination: { kind: "NONE" } } } as {
        data?: { version: number; destination: { kind: string } };
        refetch?: () => Promise<{ data?: { version: number } }>;
    },
}));

vi.mock("@/features/authentication/hooks/useResolvedAuth.ts", () => ({
    useResolvedAuth: () => ({
        user: { userId: "user-1" },
        isResolved: true,
        isAuthenticated: true,
    }),
}));

vi.mock("@/features/account-management/hooks/useUserAddresses.ts", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useCreateUserAddress: () => ({
        mutate: mockCreate,
        isPending: false,
        error: null,
        reconciliation: { status: "idle" },
        refresh: vi.fn(),
    }),
}));

vi.mock("@/features/account-management/hooks/useBrowsingDestination.ts", () => ({
    useBrowsingDestination: () => destinationQuery.current,
    useSetBrowsingDestination: () => ({ mutate: mockSetDestination }),
}));

vi.mock("@/features/account-management/hooks/useAddressSuggestions.ts", () => ({
    ADDRESS_SUGGESTION_DEBOUNCE_MS: 300,
    useAddressSuggestions: () => ({ status: "idle" }),
}));

vi.mock("sonner", () => ({ toast: mockToast }));

import { AddressStep } from "../AddressStep";
import { renderWithRouter } from "@/test/utils";

const SAVED_ADDRESS = { addressId: "address-1", label: "Zuhause", version: 1 };

async function renderStep(onDone = vi.fn()) {
    await act(async () => {
        renderWithRouter(<AddressStep onDone={onDone} />);
    });
    return onDone;
}

async function typeAddress(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByRole("combobox", { name: "Adresse" }), "Torstraße 12, Berlin");
}

describe("AddressStep", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        destinationQuery.current = { data: { version: 4, destination: { kind: "NONE" } } };
        mockCreate.mockImplementation((_input, options: MutateOptions) =>
            options.onSuccess?.(SAVED_ADDRESS),
        );
        mockSetDestination.mockImplementation((_input, options: MutateOptions) =>
            options.onSettled?.(),
        );
    });

    it("shows the last step with a prefilled name and the search location on", async () => {
        await renderStep();

        expect(screen.getByRole("list", { name: "Registrierung, Schritt 5 von 5" })).toBeVisible();
        expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Zuhause");
        expect(screen.getByRole("switch", { name: "Als Suchstandort verwenden" })).toBeChecked();
    });

    it("asks for the address before saving", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByRole("button", { name: "Speichern und abschließen" }));

        expect(mockCreate).not.toHaveBeenCalled();
        expect(screen.getByRole("combobox", { name: "Adresse" })).toHaveFocus();
    });

    it("saves the address, makes it the search location and finishes", async () => {
        const user = userEvent.setup();
        const onDone = await renderStep();

        await typeAddress(user);
        await user.click(screen.getByRole("button", { name: "Speichern und abschließen" }));

        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(mockCreate.mock.calls[0][0]).toMatchObject({ label: "Zuhause" });
        expect(mockSetDestination).toHaveBeenCalledWith(
            { destination: { kind: "ADDRESS", addressId: "address-1" }, expectedVersion: 4 },
            expect.anything(),
        );
        expect(mockToast.success).toHaveBeenCalledWith("Adresse gespeichert");
    });

    it("keeps the search location as it is when switched off", async () => {
        const user = userEvent.setup();
        const onDone = await renderStep();

        await user.click(screen.getByRole("switch", { name: "Als Suchstandort verwenden" }));
        await typeAddress(user);
        await user.click(screen.getByRole("button", { name: "Speichern und abschließen" }));

        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(mockSetDestination).not.toHaveBeenCalled();
    });

    it("finishes with a notice when the search location cannot be read", async () => {
        const user = userEvent.setup();
        destinationQuery.current = {
            data: undefined,
            refetch: vi.fn().mockResolvedValue({ data: undefined }),
        };
        const onDone = await renderStep();

        await typeAddress(user);
        await user.click(screen.getByRole("button", { name: "Speichern und abschließen" }));

        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(mockSetDestination).not.toHaveBeenCalled();
        expect(mockToast.error).toHaveBeenCalledWith(
            "Der Suchstandort konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.",
        );
    });

    it("waits for a pending search location read before setting it", async () => {
        const user = userEvent.setup();
        destinationQuery.current = {
            data: undefined,
            refetch: vi.fn().mockResolvedValue({ data: { version: 7 } }),
        };
        const onDone = await renderStep();

        await typeAddress(user);
        await user.click(screen.getByRole("button", { name: "Speichern und abschließen" }));

        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(mockSetDestination).toHaveBeenCalledWith(
            { destination: { kind: "ADDRESS", addressId: "address-1" }, expectedVersion: 7 },
            expect.anything(),
        );
        expect(mockToast.error).not.toHaveBeenCalled();
    });

    it("finishes without saving when skipped", async () => {
        const user = userEvent.setup();
        const onDone = await renderStep();

        await user.click(screen.getByRole("button", { name: "Vorerst überspringen" }));

        expect(onDone).toHaveBeenCalled();
        expect(mockCreate).not.toHaveBeenCalled();
    });
});

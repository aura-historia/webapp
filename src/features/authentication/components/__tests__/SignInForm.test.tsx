import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSignIn = vi.hoisted(() => vi.fn());
const mockResendSignUpCode = vi.hoisted(() => vi.fn());
const mockSignInWithRedirect = vi.hoisted(() => vi.fn());

vi.mock("aws-amplify/auth", () => ({
    signIn: mockSignIn,
    resendSignUpCode: mockResendSignUpCode,
    signInWithRedirect: mockSignInWithRedirect,
}));

import { SignInForm } from "../SignInForm";
import { renderWithRouter } from "@/test/utils";

type ConfirmationRequiredCallback = (email: string, password: string) => void;

function createConfirmationRequiredMock() {
    return vi.fn<ConfirmationRequiredCallback>();
}

function renderSignInForm(overrides?: {
    onConfirmationRequired?: ReturnType<typeof createConfirmationRequiredMock>;
}) {
    const onConfirmationRequired =
        overrides?.onConfirmationRequired ?? createConfirmationRequiredMock();
    const onSuccess = vi.fn();

    return {
        onConfirmationRequired,
        onSuccess,
        result: renderWithRouter(
            <SignInForm
                onSwitchToSignUp={vi.fn()}
                onSwitchToResetPassword={vi.fn()}
                onConfirmationRequired={onConfirmationRequired}
                onSuccess={onSuccess}
                locale="de"
            />,
        ),
    };
}

async function submitCredentials(email = "user@example.com") {
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("E-Mail"), email);
    await user.type(screen.getByLabelText("Passwort"), "Password1!");
    await user.click(screen.getByRole("button", { name: "Anmelden" }));
}

describe("SignInForm", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockResendSignUpCode.mockResolvedValue(undefined);
    });

    it("tabs from the email to the password before the reset link", async () => {
        const user = userEvent.setup();

        await act(async () => {
            renderSignInForm();
        });

        await user.click(screen.getByLabelText("E-Mail"));
        await user.tab();
        expect(screen.getByLabelText("Passwort")).toHaveFocus();

        await user.tab();
        expect(screen.getByRole("button", { name: "Passwort anzeigen" })).toHaveFocus();

        await user.tab();
        expect(screen.getByRole("button", { name: "Passwort vergessen?" })).toHaveFocus();

        await user.tab();
        expect(screen.getByRole("button", { name: "Anmelden" })).toHaveFocus();
    });

    it("signs in with the address normalized to the registered form", async () => {
        // The user pool is case sensitive on the email username, so a capitalised address
        // is a different, nonexistent user to Cognito.
        mockSignIn.mockResolvedValue({ nextStep: { signInStep: "DONE" } });

        await act(async () => {
            renderSignInForm();
        });
        await submitCredentials(" User@Example.COM ");

        await waitFor(() => {
            expect(mockSignIn).toHaveBeenCalledWith({
                username: "user@example.com",
                password: "Password1!",
            });
        });
    });

    it("signs in with an international domain in the punycode form it was registered with", async () => {
        mockSignIn.mockResolvedValue({ nextStep: { signInStep: "DONE" } });

        await act(async () => {
            renderSignInForm();
        });
        await submitCredentials("Info@Müller.de");

        await waitFor(() => {
            expect(mockSignIn).toHaveBeenCalledWith({
                username: "info@xn--mller-kva.de",
                password: "Password1!",
            });
        });
    });

    it("resends the code and requests confirmation for an unconfirmed Amplify user", async () => {
        const error = new Error("User is not confirmed.");
        error.name = "UserNotConfirmedException";
        mockSignIn.mockRejectedValue(error);
        const onConfirmationRequired = createConfirmationRequiredMock();

        await act(async () => {
            renderSignInForm({ onConfirmationRequired });
        });
        await submitCredentials();

        await waitFor(() => {
            expect(mockResendSignUpCode).toHaveBeenCalledWith({
                username: "user@example.com",
            });
        });
        expect(onConfirmationRequired).toHaveBeenCalledWith("user@example.com", "Password1!");
    });

    it("recognizes the raw Cognito UserNotConfirmedException response shape", async () => {
        mockSignIn.mockRejectedValue({
            __type: "UserNotConfirmedException",
            message: "User is not confirmed.",
        });
        const onConfirmationRequired = createConfirmationRequiredMock();

        await act(async () => {
            renderSignInForm({ onConfirmationRequired });
        });
        await submitCredentials();

        await waitFor(() => {
            expect(onConfirmationRequired).toHaveBeenCalledWith("user@example.com", "Password1!");
        });
    });

    it("requests confirmation even when automatically resending the code fails", async () => {
        const error = new Error("User is not confirmed.");
        error.name = "UserNotConfirmedException";
        mockSignIn.mockRejectedValue(error);
        mockResendSignUpCode.mockRejectedValue(
            Object.assign(new Error("Attempt limit exceeded."), {
                name: "LimitExceededException",
            }),
        );
        const onConfirmationRequired = createConfirmationRequiredMock();

        await act(async () => {
            renderSignInForm({ onConfirmationRequired });
        });
        await submitCredentials();

        await waitFor(() => {
            expect(onConfirmationRequired).toHaveBeenCalledWith("user@example.com", "Password1!");
        });
    });

    it("handles the Amplify CONFIRM_SIGN_UP next step", async () => {
        mockSignIn.mockResolvedValue({
            isSignedIn: false,
            nextStep: { signInStep: "CONFIRM_SIGN_UP" },
        });
        const onConfirmationRequired = createConfirmationRequiredMock();

        await act(async () => {
            renderSignInForm({ onConfirmationRequired });
        });
        await submitCredentials();

        await waitFor(() => {
            expect(onConfirmationRequired).toHaveBeenCalledWith("user@example.com", "Password1!");
        });
    });

    it("starts the Google redirect without submitting the native form", async () => {
        mockSignInWithRedirect.mockResolvedValue(undefined);
        const user = userEvent.setup();

        let onSuccess: ReturnType<typeof vi.fn> | undefined;
        await act(async () => {
            ({ onSuccess } = renderSignInForm());
        });
        await user.click(screen.getByRole("button", { name: "Mit Google fortfahren" }));

        await waitFor(() => {
            expect(mockSignInWithRedirect).toHaveBeenCalledWith(
                expect.objectContaining({ provider: "Google" }),
            );
        });
        expect(mockSignIn).not.toHaveBeenCalled();
        expect(onSuccess).not.toHaveBeenCalled();
    });
});

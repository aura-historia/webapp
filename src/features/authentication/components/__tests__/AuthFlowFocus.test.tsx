import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthFormHeader } from "../AuthFormHeader";

vi.mock("@/features/authentication/components/SignInForm.tsx", () => ({
    SignInForm: ({ onSwitchToSignUp }: { onSwitchToSignUp: () => void }) => (
        <>
            <AuthFormHeader eyebrow="Sign in" titleKey="auth.signIn.title" lead="Lead" />
            <button type="button" onClick={onSwitchToSignUp}>
                to sign-up
            </button>
        </>
    ),
}));

vi.mock("@/features/authentication/components/SignUpForm.tsx", () => ({
    SignUpForm: () => <AuthFormHeader eyebrow="Sign up" titleKey="auth.signUp.title" lead="Lead" />,
}));

import { AuthFlow, type AuthStep } from "../AuthFlow";

function Harness() {
    const [step, setStep] = useState<AuthStep>("sign-in");
    return <AuthFlow step={step} onStepChange={setStep} onComplete={vi.fn()} locale="de" />;
}

describe("AuthFlow focus", () => {
    // Strict Mode runs mount effects twice, as the dev server does; the first step must still
    // leave focus alone so the skip link stays the first Tab stop.
    it("leaves focus alone on the first step, even when effects run twice", () => {
        render(
            <StrictMode>
                <Harness />
            </StrictMode>,
        );
        expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
        expect(document.body).toHaveFocus();
    });

    it("focuses the headline of the step the reader moves to", async () => {
        render(
            <StrictMode>
                <Harness />
            </StrictMode>,
        );
        await act(async () => {
            await userEvent.click(screen.getByRole("button", { name: "to sign-up" }));
        });
        expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    });
});

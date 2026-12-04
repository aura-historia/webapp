import { useMemo, useState } from "react";
import { AuthStepFocusContext } from "@/features/authentication/components/authStepFocus.ts";
import { SignInForm } from "@/features/authentication/components/SignInForm.tsx";
import { SignUpForm } from "@/features/authentication/components/SignUpForm.tsx";
import { ConfirmSignUpForm } from "@/features/authentication/components/ConfirmSignUpForm.tsx";
import { UserDetailsForm } from "@/features/authentication/components/UserDetailsForm.tsx";
import { SearchFilterStep } from "@/features/authentication/components/SearchFilterStep.tsx";
import { AddressStep } from "@/features/authentication/components/AddressStep.tsx";
import { ResetPasswordForm } from "@/features/authentication/components/ResetPasswordForm.tsx";
import {
    getStoredPendingEmail,
    storePendingEmail,
} from "@/features/authentication/components/pendingSignUpEmail.ts";

export type AuthStep =
    | "sign-in"
    | "sign-up"
    | "confirm"
    | "search-filter"
    | "user-details"
    | "address"
    | "reset-password";

type AuthFlowProps = {
    readonly step: AuthStep;
    readonly onStepChange: (step: AuthStep) => void;
    readonly locale: string;
    readonly redirect?: string;
    /** Called when the entire flow is complete (sign-in done, or the last onboarding step left). */
    readonly onComplete: () => void;
};

export function AuthFlow({
    step,
    onStepChange: requestStep,
    onComplete,
    locale,
    redirect,
}: AuthFlowProps) {
    // Stored between sign-up and confirm steps so we can auto-sign-in after confirm
    const [pendingEmail, setPendingEmail] = useState(getStoredPendingEmail);
    const [pendingPassword, setPendingPassword] = useState("");
    // Set when the reader moves to another step: every step header mounted after that takes focus.
    // State rather than a mount effect, so a remount (Strict Mode, a hydration retry) never counts.
    const [stepChanged, setStepChanged] = useState(false);
    const stepFocus = useMemo(
        () => ({ stepChanged, markStepChange: () => setStepChanged(true) }),
        [stepChanged],
    );
    const onStepChange = (next: AuthStep) => {
        setStepChanged(true);
        requestStep(next);
    };

    return (
        <AuthStepFocusContext.Provider value={stepFocus}>
            <div className="w-full">
                {step === "sign-in" && (
                    <SignInForm
                        onSwitchToSignUp={() => onStepChange("sign-up")}
                        onSwitchToResetPassword={() => onStepChange("reset-password")}
                        onConfirmationRequired={(email, password) => {
                            setPendingEmail(email);
                            storePendingEmail(email);
                            setPendingPassword(password);
                            onStepChange("confirm");
                        }}
                        onSuccess={onComplete}
                        locale={locale}
                        redirect={redirect}
                    />
                )}

                {step === "sign-up" && (
                    <SignUpForm
                        onSwitchToSignIn={() => onStepChange("sign-in")}
                        onSuccess={(email, password) => {
                            setPendingEmail(email);
                            storePendingEmail(email);
                            setPendingPassword(password);
                            onStepChange("confirm");
                        }}
                        locale={locale}
                        redirect={redirect}
                    />
                )}

                {step === "confirm" && (
                    <ConfirmSignUpForm
                        email={pendingEmail}
                        password={pendingPassword}
                        onSuccess={() => onStepChange("search-filter")}
                        onSignInRequired={() => onStepChange("sign-in")}
                    />
                )}

                {step === "search-filter" && (
                    <SearchFilterStep onDone={() => onStepChange("user-details")} />
                )}

                {step === "user-details" && (
                    <UserDetailsForm onSuccess={() => onStepChange("address")} />
                )}

                {step === "address" && (
                    <AddressStep
                        onDone={() => {
                            storePendingEmail("");
                            onComplete();
                        }}
                    />
                )}

                {step === "reset-password" && (
                    <ResetPasswordForm
                        onSwitchToSignIn={() => onStepChange("sign-in")}
                        onSuccess={() => onStepChange("sign-in")}
                    />
                )}
            </div>
        </AuthStepFocusContext.Provider>
    );
}

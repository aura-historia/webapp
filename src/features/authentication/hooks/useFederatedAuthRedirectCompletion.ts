import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { storePendingEmail } from "@/features/authentication/components/pendingSignUpEmail.ts";
import {
    type FederatedAuthRedirectResult,
    federatedAuthRedirect,
} from "@/features/authentication/lib/federatedAuthRedirect.ts";
import type { PreSignUpRefusal } from "@/features/authentication/lib/preSignUpRefusal.ts";
import { readFederatedIdentity } from "@/features/authentication/lib/federatedIdentity.ts";
import { localizeHref } from "@/i18n/routing.ts";
import { ONBOARDING_STEPS } from "@/features/authentication/lib/onboardingSteps.ts";

type CompletionContext = {
    navigate: ReturnType<typeof useNavigate>;
    t: ReturnType<typeof useTranslation>["t"];
    language: string;
};

/**
 * A refused address gets its reason; everything else, including an international domain the
 * provider did not convert (an existing account can still sign in with its email address),
 * gets the generic message.
 */
function failureMessageKey(refusal: PreSignUpRefusal | null) {
    switch (refusal) {
        case "localPartNotAscii":
            return "auth.federated.emailLocalPartNotAscii";
        case "invalid":
            return "auth.federated.emailInvalid";
        default:
            return "auth.federated.redirectFailure";
    }
}

async function completeFederatedAuthRedirect(
    result: FederatedAuthRedirectResult,
    { navigate, t, language }: CompletionContext,
) {
    if (result.status === "failure") {
        // Every failure asks the user to act, so it stays long enough to read.
        toast.error(t(failureMessageKey(result.refusal)), { duration: 10_000 });
        await navigate({ href: `/${language}/login`, replace: true });
        return;
    }

    const { state } = result;
    const locale = state?.locale ?? language;

    // New users continue with the onboarding step shared with native sign-up, whichever
    // button they used. Without a mapped email that step cannot run, so continue straight
    // to the destination.
    const identity = await readFederatedIdentity();
    if (identity?.email && (identity.isNewUser || state?.intent === "sign-up")) {
        storePendingEmail(identity.email);
        const search = new URLSearchParams({ mode: ONBOARDING_STEPS[0] });
        if (state?.redirectPath) {
            search.set("redirect", state.redirectPath);
        }
        await navigate({ href: `/${locale}/login?${search}`, replace: true });
        return;
    }

    await navigate({
        href: state?.redirectPath ? localizeHref(state.redirectPath, locale) : `/${locale}`,
        replace: true,
    });
}

/** Routes the user after a Cognito federated sign-in redirect. Mount once in the app shell. */
export function useFederatedAuthRedirectCompletion() {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const contextRef = useRef<CompletionContext>({ navigate, t, language: i18n.language });
    contextRef.current = { navigate, t, language: i18n.language };

    useEffect(
        () =>
            federatedAuthRedirect.subscribe((result) => {
                void completeFederatedAuthRedirect(result, contextRef.current);
            }),
        [],
    );
}

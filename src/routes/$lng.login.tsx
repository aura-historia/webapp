import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { hasStoredPendingEmail } from "@/features/authentication/components/pendingSignUpEmail.ts";
import { LoginPage } from "@/features/authentication/pages/LoginPage.tsx";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import type { AuthStep } from "@/features/authentication/components/AuthFlow.tsx";
import {
    type AddressRefusal,
    isAddressRefusal,
} from "@/features/authentication/lib/preSignUpRefusal.ts";
import { isOnboardingStep } from "@/features/authentication/lib/onboardingSteps.ts";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";
import { env } from "@/env";
import "../amplify-config";
import { localizeHref, stripLanguageFromPathname } from "@/i18n/routing.ts";

const AUTH_STEPS: ReadonlySet<string> = new Set<AuthStep>([
    "sign-in",
    "sign-up",
    "confirm",
    "search-filter",
    "user-details",
    "address",
    "reset-password",
]);

type LoginSearch = {
    redirect?: string;
    mode?: AuthStep;
    /** Why a federated sign-up was refused, explained beside the sign-up options. */
    refused?: AddressRefusal;
};

export const Route = createFileRoute("/$lng/login")({
    validateSearch: (search: Record<string, unknown>): LoginSearch => {
        const redirect = typeof search.redirect === "string" ? search.redirect : undefined;
        const mode = AUTH_STEPS.has(String(search.mode)) ? (search.mode as AuthStep) : undefined;
        const refused = isAddressRefusal(search.refused) ? search.refused : undefined;

        if (
            redirect &&
            stripLanguageFromPathname(
                new URL(redirect, "https://aura-historia.invalid").pathname,
            ).startsWith("/login")
        ) {
            return { redirect: undefined, mode, refused };
        }

        return { redirect, mode, refused };
    },
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "login",
            language: params.lng,
            url: `${env.VITE_APP_URL}/login`,
            noIndex: true,
        }),
    component: LoginRoutePage,
});

function LoginRoutePage() {
    const { redirect: redirectParam, mode } = Route.useSearch();
    const { lng } = Route.useParams();
    const navigate = Route.useNavigate();
    const { isAuthenticated, isResolved } = useResolvedAuth();

    useEffect(() => {
        const isHandoffStep = mode === "confirm" || isOnboardingStep(mode);
        const canContinueOnboarding = isHandoffStep && hasStoredPendingEmail();

        // Redirect existing sessions away from login unless they are still
        // finishing the post-signup onboarding handoff in this browser session.
        if (isResolved && isAuthenticated && !canContinueOnboarding) {
            navigate({
                href: redirectParam ? localizeHref(redirectParam, lng) : `/${lng}`,
                viewTransition: true,
            });
        }
    }, [isAuthenticated, isResolved, lng, mode, navigate, redirectParam]);

    const step: AuthStep = mode || "sign-in";

    return (
        <LoginPage
            step={step}
            locale={lng}
            redirect={redirectParam}
            onStepChange={(newStep) => {
                navigate({
                    from: "/$lng/login",
                    // The refusal belongs to the step it was shown on.
                    search: (prev) => ({ ...prev, mode: newStep, refused: undefined }),
                    replace: true,
                });
            }}
            onComplete={() => {
                navigate({
                    href: redirectParam ? localizeHref(redirectParam, lng) : `/${lng}`,
                    viewTransition: true,
                });
            }}
        />
    );
}

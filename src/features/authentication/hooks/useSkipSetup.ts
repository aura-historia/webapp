import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { storePendingEmail } from "@/features/authentication/components/pendingSignUpEmail.ts";
import { localizeHref } from "@/i18n/routing.ts";

/**
 * Leaves the registration onboarding in one step: ends the post-sign-up handoff and continues
 * to the page the person came from, or the home page, as finishing the last step does.
 */
export function useSkipSetup() {
    const navigate = useNavigate();
    const { i18n } = useTranslation();
    const { lng: routeLanguage } = useParams({ strict: false });
    const { redirect } = useSearch({ strict: false }) as { redirect?: unknown };
    const lng = routeLanguage ?? i18n.language;

    return useCallback(() => {
        storePendingEmail("");
        void navigate({
            href: typeof redirect === "string" ? localizeHref(redirect, lng) : `/${lng}`,
            viewTransition: true,
        });
    }, [navigate, redirect, lng]);
}

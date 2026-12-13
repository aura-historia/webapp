import { useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { signInWithRedirect } from "aws-amplify/auth";
import { Button } from "@/components/ui/button.tsx";
import { useTranslation } from "react-i18next";
import {
    FEDERATED_AUTH_PROVIDERS,
    type FederatedAuthProvider,
} from "@/features/authentication/config/federatedAuthProviders.ts";
import {
    createFederatedAuthState,
    type FederatedAuthIntent,
    isFederatedRedirectPathTooLong,
} from "@/features/authentication/lib/federatedAuthState.ts";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";
import {
    type AddressRefusal,
    isAddressRefusal,
} from "@/features/authentication/lib/preSignUpRefusal.ts";

const REFUSAL_KEYS = {
    localPartNotAscii: "auth.federated.emailLocalPartNotAscii",
    invalid: "auth.federated.emailInvalid",
    disposableEmail: "auth.federated.emailDisposable",
} as const satisfies Record<AddressRefusal, string>;

type FederatedAuthOptionsProps = {
    readonly intent: FederatedAuthIntent;
    readonly locale: string;
    readonly redirect?: string;
};

export function FederatedAuthOptions({ intent, locale, redirect }: FederatedAuthOptionsProps) {
    const { t } = useTranslation();
    const [pendingProviderId, setPendingProviderId] = useState<string | null>(null);
    const [errorKey, setErrorKey] = useState<
        "auth.federated.redirectFailure" | "auth.federated.redirectTooLong" | null
    >(null);
    // A refusal the backend sent the user back with, until they try a provider again.
    const { refused } = useSearch({ strict: false });
    const [refusalDismissed, setRefusalDismissed] = useState(false);
    const refusalKey =
        !refusalDismissed && isAddressRefusal(refused) ? REFUSAL_KEYS[refused] : null;
    const shownKey = errorKey ?? refusalKey;

    const startRedirect = async (provider: FederatedAuthProvider) => {
        // Signing in without the destination would silently lose it, e.g. an OAuth request.
        if (isFederatedRedirectPathTooLong(redirect)) {
            setErrorKey("auth.federated.redirectTooLong");
            return;
        }

        setPendingProviderId(provider.id);
        setErrorKey(null);
        setRefusalDismissed(true);

        try {
            await signInWithRedirect({
                provider: provider.signInProvider,
                customState: createFederatedAuthState({
                    intent,
                    locale,
                    redirectPath: redirect,
                }),
            });
        } catch {
            setErrorKey("auth.federated.redirectFailure");
        } finally {
            // Also reset on success so the button is usable after a back navigation.
            setPendingProviderId(null);
        }
    };

    return (
        <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-2.5">
                {FEDERATED_AUTH_PROVIDERS.map((provider) => {
                    const Icon = provider.icon;

                    return (
                        <Button
                            key={provider.id}
                            variant="secondary"
                            size="lg"
                            className="w-full"
                            disabled={pendingProviderId !== null}
                            pending={pendingProviderId === provider.id}
                            pendingLabel={t(provider.labelKey)}
                            onClick={() => startRedirect(provider)}
                        >
                            <Icon className="size-[18px]" />
                            {t(provider.labelKey)}
                        </Button>
                    );
                })}
            </div>

            {shownKey && <InlineAlert ground="raised">{t(shownKey)}</InlineAlert>}

            <div className="flex items-center gap-3 font-mono text-kicker text-ink-muted uppercase">
                <div aria-hidden="true" className="h-px flex-1 bg-line" />
                <span>{t("auth.federated.or")}</span>
                <div aria-hidden="true" className="h-px flex-1 bg-line" />
            </div>
        </div>
    );
}

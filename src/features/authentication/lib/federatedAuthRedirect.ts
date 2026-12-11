import { Hub } from "aws-amplify/utils";
import {
    type FederatedAuthState,
    parseFederatedAuthState,
} from "@/features/authentication/lib/federatedAuthState.ts";
import {
    getPreSignUpRefusal,
    type PreSignUpRefusal,
} from "@/features/authentication/lib/preSignUpRefusal.ts";

export type FederatedAuthRedirectResult =
    | { status: "success"; state: FederatedAuthState | null }
    | { status: "failure"; refusal: PreSignUpRefusal | null };

type FederatedAuthRedirectSubscriber = (result: FederatedAuthRedirectResult) => void;

/**
 * Amplify reports a failed redirect as `{ error }`, whose message is the redirect's
 * `error_description`. Only a pre-sign-up refusal is kept: the rest of the text is
 * Cognito's English and never reaches the user.
 */
function readRefusal(data: unknown): PreSignUpRefusal | null {
    if (typeof data !== "object" || data === null || !("error" in data)) {
        return null;
    }
    const { error } = data;
    return error instanceof Error ? getPreSignUpRefusal(error.message) : null;
}

/**
 * Collects Amplify's redirect-completion Hub events into a single result and holds
 * it until the app shell subscribes, since Amplify may finish the callback before
 * React has mounted.
 */
export function createFederatedAuthRedirectTracker() {
    // undefined: not received yet; null: received but invalid
    let returnedState: FederatedAuthState | null | undefined;
    let redirectCompleted = false;
    let pendingResult: FederatedAuthRedirectResult | null = null;
    let subscriber: FederatedAuthRedirectSubscriber | null = null;

    const flush = () => {
        if (pendingResult && subscriber) {
            const result = pendingResult;
            pendingResult = null;
            subscriber(result);
        }
    };

    const settle = (result: FederatedAuthRedirectResult) => {
        returnedState = undefined;
        redirectCompleted = false;
        pendingResult = result;
        flush();
    };

    return {
        handleAuthEvent(event: string, data?: unknown) {
            switch (event) {
                case "customOAuthState":
                    returnedState = parseFederatedAuthState(data);
                    break;
                case "signInWithRedirect":
                    redirectCompleted = true;
                    break;
                case "signInWithRedirect_failure":
                    settle({ status: "failure", refusal: readRefusal(data) });
                    return;
                default:
                    return;
            }

            // Settle once both events arrived, regardless of their order.
            if (redirectCompleted && returnedState !== undefined) {
                settle({ status: "success", state: returnedState });
            }
        },

        subscribe(listener: FederatedAuthRedirectSubscriber): () => void {
            subscriber = listener;
            flush();

            return () => {
                if (subscriber === listener) {
                    subscriber = null;
                }
            };
        },
    };
}

export const federatedAuthRedirect = createFederatedAuthRedirectTracker();

if (!import.meta.env.SSR) {
    Hub.listen("auth", ({ payload }) => {
        federatedAuthRedirect.handleAuthEvent(
            payload.event,
            "data" in payload ? payload.data : undefined,
        );
    });
}

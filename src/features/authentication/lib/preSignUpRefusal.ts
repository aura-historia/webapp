/**
 * Why the backend's Cognito pre-sign-up trigger refused an address (aura-historia/backend#3306).
 *
 * - `localPartNotAscii`: the part before the `@` has non-ASCII characters; our email provider
 *   cannot send to it at all.
 * - `invalid`: the address is not a valid email address.
 * - `domainNotPunycode`: an international domain was not converted to punycode. A native
 *   sign-up converts it in `normalizeEmail`, so only a federated sign-in whose provider
 *   reports the Unicode form still meets it.
 * - `disposableEmail`: the domain, or a parent domain, is on the backend's list of disposable
 *   email providers (aura-historia/backend#3360). The list is the backend's alone and refreshed
 *   there, so the webapp never checks the domain itself.
 */
export type PreSignUpRefusal =
    | "localPartNotAscii"
    | "invalid"
    | "domainNotPunycode"
    | "disposableEmail";

const REFUSAL_MESSAGES: ReadonlyArray<readonly [string, PreSignUpRefusal]> = [
    ["email address must use only ascii characters before the @", "localPartNotAscii"],
    ["email address is invalid", "invalid"],
    ["email address domain must be in punycode form", "domainNotPunycode"],
    ["disposable email addresses are not accepted", "disposableEmail"],
];

/**
 * Reads the refusal out of an error message. Cognito wraps the trigger's text: a native
 * sign-up reports it in a `UserLambdaValidationException`, a federated one in the redirect's
 * `error_description`, both prefixed with `PreSignUp failed with error`.
 */
export function getPreSignUpRefusal(message: string | undefined): PreSignUpRefusal | null {
    if (!message) {
        return null;
    }

    const text = message.toLowerCase();
    for (const [fragment, refusal] of REFUSAL_MESSAGES) {
        if (text.includes(fragment)) {
            return refusal;
        }
    }
    return null;
}

/** A refusal the user resolves by using another address, which the UI explains. */
export type AddressRefusal = Extract<
    PreSignUpRefusal,
    "localPartNotAscii" | "invalid" | "disposableEmail"
>;

export function isAddressRefusal(value: unknown): value is AddressRefusal {
    return value === "localPartNotAscii" || value === "invalid" || value === "disposableEmail";
}

/** Whether a native Cognito call failed because the trigger refused the address itself. */
export function isAddressRefusalError(err: unknown): boolean {
    return (
        err instanceof Error &&
        err.name === "UserLambdaValidationException" &&
        isAddressRefusal(getPreSignUpRefusal(err.message))
    );
}

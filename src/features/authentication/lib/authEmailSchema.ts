import type { TFunction } from "i18next";
import { z } from "zod";
import { hasNonAscii, normalizeEmail } from "@/features/authentication/lib/normalizeEmail.ts";

/**
 * Zod's default email pattern, except that the top-level domain may also be in punycode
 * (`xn--p1ai` for `.рф`), the form `normalizeEmail` converts an international domain to.
 */
const EMAIL_PATTERN =
    /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+(?:[A-Za-z]{2,}|xn--[A-Za-z0-9-]+)$/;

function hasNonAsciiLocalPart(email: string): boolean {
    const at = email.lastIndexOf("@");
    return at > 0 && hasNonAscii(email.slice(0, at));
}

type AuthEmailSchemaOptions = {
    /**
     * Explain a non-ASCII local part (`jürgen@…`) instead of calling it invalid. Sign-up
     * sets it: our email provider cannot send to such an address, so the user needs to
     * pick another one rather than fix a typo.
     */
    readonly explainNonAsciiLocalPart?: boolean;
};

/**
 * The email field of the authentication forms. It validates the address `normalizeEmail`
 * produces, the one sent to Cognito, so an international domain typed in Unicode is
 * accepted and the parsed value is already normalised.
 */
export function authEmailSchema(
    t: TFunction,
    { explainNonAsciiLocalPart = false }: AuthEmailSchemaOptions = {},
) {
    const normalized = z.string().transform(normalizeEmail);
    const checked = explainNonAsciiLocalPart
        ? normalized.refine((email) => !hasNonAsciiLocalPart(email), {
              error: t("auth.errors.emailLocalPartNotAscii"),
          })
        : normalized;

    return checked.pipe(z.email({ pattern: EMAIL_PATTERN, error: t("validation.email.invalid") }));
}

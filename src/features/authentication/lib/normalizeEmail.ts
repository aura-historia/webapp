/**
 * Characters that are invisible when an address is pasted but still part of the string:
 * zero-width space, word joiner, byte order mark and soft hyphen. Left in, they make an
 * address that looks right fail validation or reach Cognito as a different username.
 */
const INVISIBLE_CHARACTERS = /[\u200B\u2060\uFEFF\u00AD]/g;

/**
 * Zero-width non-joiner and joiner. Invisible too, but part of some valid international
 * domains (Persian, Indic scripts), so they are removed only where they cannot belong: the
 * local part, which must be ASCII anyway, and an otherwise ASCII domain. In an international
 * domain the host parser keeps a valid one and refuses a stray one, as the backend does.
 * An alternation, not a character class: a joiner in a class reads as joining its neighbours
 * (Biome `noMisleadingCharacterClass`).
 */
const JOINERS = /\u200C|\u200D/g;

/** Characters that would make the URL parser read the domain as something else. */
const UNSAFE_DOMAIN_CHARACTERS = /[/\\?#:@%\s]/;

const NON_ASCII = /[^\p{ASCII}]/u;

/** Whether a string contains any character outside ASCII. */
export function hasNonAscii(value: string): boolean {
    return NON_ASCII.test(value);
}

/**
 * Converts an international domain to its punycode (IDNA) form with the WHATWG host
 * parser, the same one the backend's `url` crate implements, so both produce the same
 * string. `punycode.toASCII` is not equivalent: it skips the IDNA mapping (fullwidth
 * letters, invisible characters) and keeps upper case.
 *
 * Returns `null` when the domain cannot be converted safely, so the caller keeps the
 * input and validation refuses it.
 */
function toAsciiDomain(domain: string): string | null {
    if (UNSAFE_DOMAIN_CHARACTERS.test(domain)) {
        return null;
    }

    try {
        return new URL(`http://${domain}`).hostname;
    } catch {
        return null;
    }
}

/**
 * Canonicalises an address typed into an authentication form.
 *
 * The user pool signs in by email with `UsernameConfiguration.CaseSensitive: true`, which is
 * fixed when the pool is created and cannot be changed afterwards. Cognito therefore treats
 * `User@example.com` and `user@example.com` as two different usernames: one of them exists
 * and the other reports incorrect credentials. Every account is registered from the
 * normalised form, so normalising again on sign-in and password reset keeps a user from
 * being locked out by how their keyboard happened to capitalise the address.
 *
 * Our email provider accepts ASCII addresses only, so an international domain (the part
 * after the last `@`) is converted to punycode: `info@müller.de` becomes
 * `info@xn--mller-kva.de`. Cognito keeps the address exactly as submitted, so the
 * conversion has to happen here. A non-ASCII local part cannot be converted and is left for
 * validation to refuse.
 */
export function normalizeEmail(value: string): string {
    const email = value.replace(INVISIBLE_CHARACTERS, "").trim();
    const at = email.lastIndexOf("@");
    if (at === -1) {
        return email.replace(JOINERS, "").toLowerCase();
    }

    const localPart = email.slice(0, at).replace(JOINERS, "").toLowerCase();
    const domain = email.slice(at + 1);
    const asciiCandidate = domain.replace(JOINERS, "");
    // An ASCII domain only needs lowercasing; the URL parser would do nothing else.
    if (!hasNonAscii(asciiCandidate)) {
        return `${localPart}@${asciiCandidate.toLowerCase()}`;
    }

    // The host parser lowercases by the IDNA mapping itself, which differs from
    // `toLowerCase()` for a few letters (final sigma, capital sharp s), so it gets the domain
    // as typed.
    const asciiDomain = toAsciiDomain(domain);
    return `${localPart}@${asciiDomain ?? domain.toLowerCase()}`;
}

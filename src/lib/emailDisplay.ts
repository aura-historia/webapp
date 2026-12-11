import { toUnicode } from "punycode/";

/**
 * Shows an email address with an international domain in its Unicode form, as the person
 * typed it: `info@xn--mller-kva.de` reads `info@müller.de`.
 *
 * The account keeps the punycode form, because our email provider accepts ASCII addresses
 * only, and browsers offer no conversion back. Use it wherever the person reads their own
 * address; send and compare the stored form.
 */
export function formatEmailForDisplay(email: string): string {
    const at = email.lastIndexOf("@");
    const domain = email.slice(at + 1).toLowerCase();
    if (at === -1 || !domain.includes("xn--")) {
        return email;
    }

    try {
        const unicodeDomain = toUnicode(domain);
        // Show the Unicode form only when it leads back to the stored domain, so an invalid
        // or unusual label never reads as a different address.
        if (new URL(`http://${unicodeDomain}`).hostname !== domain) {
            return email;
        }
        return `${email.slice(0, at)}@${unicodeDomain}`;
    } catch {
        return email;
    }
}

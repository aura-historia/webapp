import { CONTACT_EMAIL } from "@/lib/contact.ts";

/**
 * A `mailto:` link to the contact address with a prefilled subject and text: how "Suggest a
 * dealer" works until the suggestion form exists (aura-historia/backend#3290).
 */
export function suggestionMailto(subject: string, body: string): string {
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

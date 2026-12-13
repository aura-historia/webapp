/** Anchors for Markdown headings: legal documents, careers roles. */

export interface HeadingAnchor {
    /** Stable fragment id, shared by the heading and its contents link. */
    readonly id: string;
    /** The heading's own numbering ("01", "7.1"), shown apart from its title. */
    readonly number?: string;
    readonly title: string;
}

const NUMBERED_HEADING = /^(\d+(?:\.\d+)*)\.?\s+(.+)$/;

function slugify(value: string): string {
    return value
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

/**
 * Splits a heading such as "1. Controller" into its number and title. Top-level section numbers
 * are padded to two digits ("01") to line up in the contents list.
 */
export function getHeadingAnchor(text: string, padNumber = true): HeadingAnchor {
    const heading = text.trim();
    const match = NUMBERED_HEADING.exec(heading);
    if (!match) {
        return { id: `section-${slugify(heading)}`, title: heading };
    }
    const [, rawNumber, title] = match;
    const number = padNumber && !rawNumber.includes(".") ? rawNumber.padStart(2, "0") : rawNumber;
    return { id: `section-${rawNumber.replaceAll(".", "-")}`, number, title };
}

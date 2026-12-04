/**
 * Parses an absolute `http:` or `https:` URL, or returns `undefined`. Use it for every URL a provider
 * or another third party sends that can reach an `href` or `src`, so a `javascript:`, `data:` or other
 * scheme never does.
 */
export function parseHttpUrl(value: string | null | undefined): URL | undefined {
    if (!value) return undefined;
    const url = URL.parse(value);
    return url && (url.protocol === "https:" || url.protocol === "http:") ? url : undefined;
}

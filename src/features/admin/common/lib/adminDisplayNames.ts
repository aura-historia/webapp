/** A language or currency code in the reader's language; the code itself when unknown. */
function displayName(type: "language" | "currency", code: string, language: string): string {
    try {
        return new Intl.DisplayNames([language], { type, fallback: "code" }).of(code) ?? code;
    } catch {
        return code;
    }
}

export function languageName(code: string, language: string): string {
    return displayName("language", code, language);
}

export function currencyName(code: string, language: string): string {
    return displayName("currency", code, language);
}

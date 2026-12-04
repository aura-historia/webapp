/**
 * Site-wide security headers. Worker-rendered responses get them from `applySecurityHeaders`
 * (called in `src/server.ts`); prerendered pages and static files get the same values from the
 * `/*` rule in `public/_headers`, which a test keeps in sync with `SECURITY_HEADERS`.
 */

/**
 * No other site may frame the app. The Shopify embedded app runs on its own origin and opens the
 * OAuth consent page at the top level, so Shopify Admin needs no allowance here.
 */
const FRAME_ANCESTORS_DIRECTIVE = "frame-ancestors 'self'";

export const SECURITY_HEADERS = {
    "Content-Security-Policy": FRAME_ANCESTORS_DIRECTIVE,
    // Kept in step with `frame-ancestors 'self'` for clients that only read X-Frame-Options.
    "X-Frame-Options": "SAMEORIGIN",
    // Every subdomain serves HTTPS, and any new one must from its first day (docs/web-platform-guidelines.md).
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    // The browser default, stated explicitly: other sites see our origin, never a path or query.
    "Referrer-Policy": "strict-origin-when-cross-origin",
    // Search reads the visitor's location on request; nothing uses the camera or microphone.
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
} as const;

type SecurityHeaderName = keyof typeof SECURITY_HEADERS;

/** Headers a response may set more strictly itself, e.g. `Referrer-Policy: no-referrer`. */
const RESPONSE_OVERRIDABLE_HEADERS: readonly SecurityHeaderName[] = [
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
];

export function applySecurityHeaders(headers: Headers): Headers {
    applyFramingPolicy(headers);

    for (const name of RESPONSE_OVERRIDABLE_HEADERS) {
        if (!headers.has(name)) {
            headers.set(name, SECURITY_HEADERS[name]);
        }
    }

    return headers;
}

/**
 * Adds `frame-ancestors` to the response's CSP unless it already has one. X-Frame-Options follows
 * only our own directive: next to a response's own framing policy it could contradict it.
 */
function applyFramingPolicy(headers: Headers): void {
    const currentPolicy = headers.get("Content-Security-Policy");

    if (!currentPolicy) {
        headers.set("Content-Security-Policy", FRAME_ANCESTORS_DIRECTIVE);
        headers.set("X-Frame-Options", SECURITY_HEADERS["X-Frame-Options"]);
        return;
    }

    if (hasDirective(currentPolicy, "frame-ancestors")) {
        return;
    }

    const separator = currentPolicy.trim().endsWith(";") ? " " : "; ";
    headers.set(
        "Content-Security-Policy",
        `${currentPolicy}${separator}${FRAME_ANCESTORS_DIRECTIVE}`,
    );
    headers.set("X-Frame-Options", SECURITY_HEADERS["X-Frame-Options"]);
}

function hasDirective(policy: string, directiveName: string): boolean {
    return policy
        .split(";")
        .some((directive) => directive.trim().toLowerCase().split(/\s+/)[0] === directiveName);
}

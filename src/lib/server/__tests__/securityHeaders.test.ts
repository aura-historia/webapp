import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { applySecurityHeaders, SECURITY_HEADERS } from "../securityHeaders.ts";

/** The header lines Cloudflare's `_headers` file attaches to one path pattern. */
function staticAssetHeaders(pathPattern: string): string[] {
    const lines = readFileSync(resolve(process.cwd(), "public/_headers"), "utf8").split("\n");
    const start = lines.indexOf(pathPattern);
    if (start === -1) {
        return [];
    }
    const end = lines.findIndex((line, index) => index > start && !/^\s+\S/.test(line));
    return lines.slice(start + 1, end === -1 ? undefined : end).map((line) => line.trim());
}

describe("applySecurityHeaders", () => {
    it("sets every site-wide security header on a response without any", () => {
        const headers = applySecurityHeaders(new Headers());

        for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
            expect(headers.get(name)).toBe(value);
        }
    });

    it("allows the site itself and Shopify Admin to frame its pages", () => {
        const headers = applySecurityHeaders(new Headers());

        expect(headers.get("Content-Security-Policy")).toBe(
            "frame-ancestors 'self' https://admin.shopify.com https://*.myshopify.com",
        );
    });

    it("removes X-Frame-Options because it would block Shopify Admin embedding", () => {
        const headers = applySecurityHeaders(new Headers({ "X-Frame-Options": "DENY" }));

        expect(headers.has("X-Frame-Options")).toBe(false);
    });

    it("sends HSTS for a year including subdomains, without preload", () => {
        const hsts = applySecurityHeaders(new Headers()).get("Strict-Transport-Security");

        expect(hsts).toBe("max-age=31536000; includeSubDomains");
    });

    it("lets search ask for the location and blocks camera and microphone", () => {
        const policy = applySecurityHeaders(new Headers()).get("Permissions-Policy");

        expect(policy).toContain("geolocation=(self)");
        expect(policy).toContain("camera=()");
        expect(policy).toContain("microphone=()");
    });

    it("keeps a stricter referrer policy a response sets itself", () => {
        const headers = applySecurityHeaders(new Headers({ "Referrer-Policy": "no-referrer" }));

        expect(headers.get("Referrer-Policy")).toBe("no-referrer");
    });

    it("does not duplicate headers a response already carries", () => {
        const headers = applySecurityHeaders(new Headers({ "X-Content-Type-Options": "nosniff" }));

        expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    });

    it("appends frame-ancestors to an existing CSP that has no frame policy", () => {
        const headers = applySecurityHeaders(
            new Headers({
                "Content-Security-Policy": "default-src 'self'",
            }),
        );

        expect(headers.get("Content-Security-Policy")).toBe(
            `default-src 'self'; ${SECURITY_HEADERS["Content-Security-Policy"]}`,
        );
    });

    it("preserves an existing frame-ancestors directive", () => {
        const existingPolicy = "default-src 'self'; frame-ancestors 'none'";
        const headers = applySecurityHeaders(
            new Headers({
                "Content-Security-Policy": existingPolicy,
            }),
        );

        expect(headers.get("Content-Security-Policy")).toBe(existingPolicy);
    });

    it("does not mistake a directive with a longer name for frame-ancestors", () => {
        const headers = applySecurityHeaders(
            new Headers({
                "Content-Security-Policy": "frame-ancestors-x 'none'",
            }),
        );

        expect(headers.get("Content-Security-Policy")).toBe(
            `frame-ancestors-x 'none'; ${SECURITY_HEADERS["Content-Security-Policy"]}`,
        );
    });

    it("keeps Cloudflare static asset headers in sync", () => {
        expect(staticAssetHeaders("/*")).toEqual(
            Object.entries(SECURITY_HEADERS).map(([name, value]) => `${name}: ${value}`),
        );
    });
});

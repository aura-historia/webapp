import { describe, it, expect, vi, beforeEach } from "vitest";
import ReactGA from "react-ga4";

vi.mock("react-ga4", () => ({
    default: {
        initialize: vi.fn(),
        gtag: vi.fn(),
        send: vi.fn(),
        isInitialized: false,
    },
}));

vi.mock("@/env.ts", () => ({
    env: {
        VITE_APP_URL: "https://test.com",
    },
}));

/**
 * Re-imports the module fresh so each test gets a clean singleton and
 * ReactGA.isInitialized is reset to false.
 */
async function freshGA() {
    vi.resetModules();
    (ReactGA as unknown as { isInitialized: boolean }).isInitialized = false;
    const mod = await import("@/lib/tracking/googleAnalytics.ts");
    return mod.googleAnalytics;
}

describe("GoogleAnalytics.init", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("sets default consent to denied and initialises ReactGA when consent is false", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.init(false);

        expect(ReactGA.gtag).toHaveBeenCalledWith("consent", "default", {
            ad_storage: "denied",
            analytics_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
        });
        expect(ReactGA.initialize).toHaveBeenCalledTimes(1);
    });

    it("sets default consent to granted and initialises ReactGA when consent is true", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.init(true);

        expect(ReactGA.gtag).toHaveBeenCalledWith("consent", "default", {
            ad_storage: "granted",
            analytics_storage: "granted",
            ad_user_data: "granted",
            ad_personalization: "granted",
        });
        expect(ReactGA.initialize).toHaveBeenCalledTimes(1);
    });

    it("is idempotent — a second init call does nothing", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.init(false);
        (ReactGA as unknown as { isInitialized: boolean }).isInitialized = true;
        ga.init(true);

        expect(ReactGA.initialize).toHaveBeenCalledTimes(1);
    });

    it("does nothing when SSR is true", async () => {
        import.meta.env.SSR = true;
        const ga = await freshGA();

        ga.init(true);

        expect(ReactGA.gtag).not.toHaveBeenCalled();
        expect(ReactGA.initialize).not.toHaveBeenCalled();
    });
});

describe("GoogleAnalytics.setConsent", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("queues consent received before initialisation and applies it after setup", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.setConsent(true);
        expect(ReactGA.gtag).not.toHaveBeenCalled();

        ga.init();

        expect(ReactGA.gtag).toHaveBeenNthCalledWith(1, "consent", "default", {
            ad_storage: "denied",
            analytics_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
        });
        expect(ReactGA.initialize).toHaveBeenCalledTimes(1);
        expect(ReactGA.gtag).toHaveBeenNthCalledWith(2, "consent", "update", {
            ad_storage: "granted",
            analytics_storage: "granted",
            ad_user_data: "granted",
            ad_personalization: "granted",
        });
        expect(vi.mocked(ReactGA.gtag).mock.invocationCallOrder[0]).toBeLessThan(
            vi.mocked(ReactGA.initialize).mock.invocationCallOrder[0],
        );
        expect(vi.mocked(ReactGA.initialize).mock.invocationCallOrder[0]).toBeLessThan(
            vi.mocked(ReactGA.gtag).mock.invocationCallOrder[1],
        );
    });

    it("sends a consent update with granted after initialisation", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.init(false);
        vi.clearAllMocks();

        ga.setConsent(true);

        expect(ReactGA.gtag).toHaveBeenCalledWith("consent", "update", {
            ad_storage: "granted",
            analytics_storage: "granted",
            ad_user_data: "granted",
            ad_personalization: "granted",
        });
    });

    it("sends a consent update with denied when called with false", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.init(false);
        vi.clearAllMocks();

        ga.setConsent(false);

        expect(ReactGA.gtag).toHaveBeenCalledWith("consent", "update", {
            ad_storage: "denied",
            analytics_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
        });
    });

    it("does nothing when SSR is true", async () => {
        import.meta.env.SSR = true;
        const ga = await freshGA();

        ga.setConsent(true);

        expect(ReactGA.gtag).not.toHaveBeenCalled();
    });
});

describe("GoogleAnalytics.sendPageView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("sends a basic pageview with path and language", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/", "en", {});

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/",
            language: "en",
        });
    });

    it("includes safe search parameters in the payload", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/search", "de", { q: "table", sortField: "RELEVANCE" });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/search",
            language: "de",
            q: "table",
            sortField: "RELEVANCE",
        });
    });

    it("strips forbidden parameters from the payload", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/reset-password", "en", {
            token: "12345abc",
            password: "my_secret_password",
            email: "user@example.com",
        });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/reset-password",
            language: "en",
            location: `${globalThis.location.origin}/reset-password`,
        });
    });

    it.each([
        "/en/newsletter/confirm",
        "/de/newsletter/confirm/",
        "/xx/newsletter/confirm",
        "/en/xx/newsletter/confirm",
    ])("sends no page view for the newsletter confirmation page %s", async (path) => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView(path, "en", {});

        expect(ReactGA.send).not.toHaveBeenCalled();
    });

    it("omits all search parameters from admin page views", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/de/admin/users", "de", {
            userId: "opaque/user+01",
            email: "ada@example.test",
            query: "Ada Lovelace",
            firstName: "Ada",
            role: ["ADMIN"],
        });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/de/admin/users",
            language: "de",
            location: `${globalThis.location.origin}/de/admin/users`,
        });
    });

    it("strips OAuth callback parameters from the payload", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/en", "en", {
            code: "authorization-code",
            state: "opaque-state",
            error: "access_denied",
            error_description: "denied",
        });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/en",
            language: "en",
            location: `${globalThis.location.origin}/en`,
        });
    });

    it("strips OAuth authorization request parameters and the sign-in return target", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/en/oauth/authorize", "en", {
            client_id: "client-1",
            redirect_uri: "https://client.example/callback",
            response_type: "code",
            scope: "openid",
            resource: "https://api.example",
            nonce: "opaque-nonce",
            code_challenge: "challenge",
            code_challenge_method: "S256",
            state: "opaque-state",
        });
        ga.sendPageView("/en/login", "en", { redirect: "/en/oauth/authorize?client_id=client-1" });

        expect(ReactGA.send).toHaveBeenNthCalledWith(1, {
            hitType: "pageview",
            page: "/en/oauth/authorize",
            language: "en",
            location: `${globalThis.location.origin}/en/oauth/authorize`,
        });
        expect(ReactGA.send).toHaveBeenNthCalledWith(2, {
            hitType: "pageview",
            page: "/en/login",
            language: "en",
            location: `${globalThis.location.origin}/en/login`,
        });
    });

    it("leaves the page location to gtag when no parameter was dropped", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/en/search", "en", { q: "table" });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/en/search",
            language: "en",
            q: "table",
        });
    });

    it("strips forbidden parameters case-insensitively while keeping safe ones", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/checkout", "fr", {
            SESSION_ID: "xyz987",
            PassWord: "secret_password",
            Reset_Key: "key123",
            sortField: "RELEVANCE",
            sortOrder: "DESC",
        });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/checkout",
            language: "fr",
            location: `${globalThis.location.origin}/checkout`,
            sortField: "RELEVANCE",
            sortOrder: "DESC",
        });
    });

    it("strips address and coordinate parameters, including nested ones", async () => {
        import.meta.env.SSR = false;
        const ga = await freshGA();

        ga.sendPageView("/de/search", "de", {
            q: "chair",
            lat: 51.34,
            LONGITUDE: 12.37,
            postal_code: "04275",
            addressId: "address-1",
            filter: { geography: { origin: { latitude: 51.34, longitude: 12.37 } } },
            radiusFilter: [{ kind: "RADIUS", origin: { lat: 51.34, lng: 12.37 } }],
            near: "address:useraddress_01",
            radiusKm: 25,
        });

        expect(ReactGA.send).toHaveBeenCalledWith({
            hitType: "pageview",
            page: "/de/search",
            language: "de",
            location: `${globalThis.location.origin}/de/search`,
            q: "chair",
            radiusKm: 25,
        });
    });

    it("does nothing when SSR is true", async () => {
        import.meta.env.SSR = true;
        const ga = await freshGA();

        ga.sendPageView("/", "en", {});

        expect(ReactGA.send).not.toHaveBeenCalled();
    });
});

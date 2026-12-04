import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
    serializePreferencesCookie,
    UserPreferencesProvider,
    useUserPreferences,
} from "../useUserPreferences.tsx";
import { googleAnalytics } from "@/lib/tracking/googleAnalytics.ts";
import type React from "react";
import { renderToString } from "react-dom/server";

const wrapper = ({ children }: { children: React.ReactNode }) => (
    <UserPreferencesProvider locale="de-DE">{children}</UserPreferencesProvider>
);

vi.mock("@/lib/tracking/googleAnalytics", () => ({
    googleAnalytics: {
        setConsent: vi.fn(),
    },
}));

describe("useUserPreferences", () => {
    let originalEnvSSR: boolean;

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        // biome-ignore lint/suspicious/noDocumentCookie: Test cleanup uses direct cookie API
        document.cookie = "user-preferences=; max-age=0";
        originalEnvSSR = import.meta.env.SSR;
        import.meta.env.SSR = false;
    });

    afterEach(() => {
        import.meta.env.SSR = originalEnvSSR;
    });

    it("should throw error if used outside of provider", () => {
        // Suppress console.error for expected thrown error
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderHook(() => useUserPreferences())).toThrow(
            "useUserPreferences must be used within a UserPreferencesProvider",
        );
        spy.mockRestore();
    });

    it("should return default preferences if localStorage is empty", () => {
        renderHook(() => useUserPreferences(), {
            wrapper,
        });

        expect(googleAnalytics.setConsent).not.toHaveBeenCalled();
    });

    it("should return persisted preferences from localStorage and sync tracking consent", () => {
        localStorage.setItem("user-preferences", JSON.stringify({ trackingConsent: true }));

        renderHook(() => useUserPreferences(), {
            wrapper,
        });

        expect(googleAnalytics.setConsent).toHaveBeenCalledWith(true);
    });

    it("uses server preferences instead of localStorage for prerendered markup", () => {
        localStorage.setItem("user-preferences", JSON.stringify({ currency: "USD" }));

        function PreferenceValue() {
            return <span>{useUserPreferences().preferences.currency}</span>;
        }

        const html = renderToString(
            <UserPreferencesProvider initialPreferences={{ currency: "GBP" }} locale="de-DE">
                <PreferenceValue />
            </UserPreferencesProvider>,
        );

        expect(html).toContain("GBP");
        expect(html).not.toContain("USD");
    });

    it("should update preferences, persist to localStorage and sync GA on change", async () => {
        const { result } = renderHook(() => useUserPreferences(), {
            wrapper,
        });

        expect(result.current.preferences.trackingConsent).toBeUndefined();
        expect(googleAnalytics.setConsent).not.toHaveBeenCalled();

        await act(async () => {
            result.current.updatePreferences({ trackingConsent: true });
        });

        expect(result.current.preferences.trackingConsent).toBe(true);
        const storedRaw = localStorage.getItem("user-preferences");
        expect(storedRaw).not.toBeNull();
        const stored = JSON.parse(storedRaw ?? "{}");
        expect(stored.trackingConsent).toBe(true);
        expect(stored.currency).toBeDefined();
        expect(stored.unitSystem).toBeDefined();
        expect(googleAnalytics.setConsent).toHaveBeenCalledWith(true);
    });

    it("should write a cookie when preferences are updated", async () => {
        const { result } = renderHook(() => useUserPreferences(), {
            wrapper,
        });

        await act(async () => {
            result.current.updatePreferences({ trackingConsent: true });
        });

        expect(document.cookie).toContain("user-preferences");
    });

    it("marks the fallback cookie Secure on HTTPS and keeps SameSite=Lax", () => {
        expect(serializePreferencesCookie("v", true)).toBe(
            "user-preferences=v; path=/; max-age=31536000; SameSite=Lax; Secure",
        );
        expect(serializePreferencesCookie("v", false)).not.toContain("Secure");
    });

    it("sets the cookie through the Cookie Store API with SameSite=Lax when available", async () => {
        const set = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal("cookieStore", { set });
        try {
            const { result } = renderHook(() => useUserPreferences(), { wrapper });

            await act(async () => {
                result.current.updatePreferences({ trackingConsent: true });
            });

            expect(set).toHaveBeenCalledWith(
                expect.objectContaining({ name: "user-preferences", path: "/", sameSite: "lax" }),
            );
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("should initialise with initialPreferences overriding defaults", () => {
        const wrapper = ({ children }: { children: React.ReactNode }) => (
            <UserPreferencesProvider initialPreferences={{ trackingConsent: true }} locale="de-DE">
                {children}
            </UserPreferencesProvider>
        );

        const { result } = renderHook(() => useUserPreferences(), { wrapper });

        expect(result.current.preferences.trackingConsent).toBe(true);
    });

    it("should merge initialPreferences on top of localStorage values", () => {
        localStorage.setItem("user-preferences", JSON.stringify({ trackingConsent: false }));

        const wrapper = ({ children }: { children: React.ReactNode }) => (
            <UserPreferencesProvider initialPreferences={{ trackingConsent: true }} locale="de-DE">
                {children}
            </UserPreferencesProvider>
        );

        const { result } = renderHook(() => useUserPreferences(), { wrapper });

        // initialPreferences (from server/cookie) wins over localStorage
        expect(result.current.preferences.trackingConsent).toBe(true);
    });

    it("should return default preferences and do nothing else if SSR is true", () => {
        import.meta.env.SSR = true;

        // Let's set something in local-storage to insure it is not read on SSR
        localStorage.setItem("user-preferences", JSON.stringify({ trackingConsent: true }));

        const { result } = renderHook(() => useUserPreferences(), {
            wrapper,
        });

        expect(result.current.preferences.trackingConsent).toBeUndefined();
        expect(googleAnalytics.setConsent).not.toHaveBeenCalled();

        act(() => {
            result.current.updatePreferences({ trackingConsent: true });
        });

        // Even though hook's internal react state might update, we ensure LS and GA are untouched.
        expect(localStorage.getItem("user-preferences")).toBe(
            JSON.stringify({ trackingConsent: true }),
        ); // Unchanged
        expect(googleAnalytics.setConsent).not.toHaveBeenCalled();
    });

    describe("extended currencies", () => {
        function readPreferencesCookie(): Record<string, unknown> {
            const entry = document.cookie
                .split("; ")
                .find((part) => part.startsWith("user-preferences="));
            if (!entry) return {};
            return JSON.parse(decodeURIComponent(entry.slice("user-preferences=".length)));
        }

        function makeWrapper(
            initialPreferences?: React.ComponentProps<
                typeof UserPreferencesProvider
            >["initialPreferences"],
            locale = "de-DE",
        ) {
            return ({ children }: { children: React.ReactNode }) => (
                <UserPreferencesProvider initialPreferences={initialPreferences} locale={locale}>
                    {children}
                </UserPreferencesProvider>
            );
        }

        it.each(["SEK", "KRW"] as const)(
            "persists %s to localStorage and the cookie and restores it after reload",
            async (currency) => {
                const first = renderHook(() => useUserPreferences(), { wrapper });

                await act(async () => {
                    first.result.current.updatePreferences({ currency });
                });

                expect(first.result.current.preferences.currency).toBe(currency);
                expect(JSON.parse(localStorage.getItem("user-preferences") ?? "{}").currency).toBe(
                    currency,
                );
                expect(readPreferencesCookie().currency).toBe(currency);

                first.unmount();

                const reloaded = renderHook(() => useUserPreferences(), { wrapper });

                expect(reloaded.result.current.preferences.currency).toBe(currency);
            },
        );

        it("restores a stored new currency instead of the locale-inferred one", () => {
            localStorage.setItem("user-preferences", JSON.stringify({ currency: "KRW" }));

            const { result } = renderHook(() => useUserPreferences(), {
                wrapper: makeWrapper(undefined, "de-DE"),
            });

            expect(result.current.preferences.currency).toBe("KRW");
        });

        it("lets server (cookie) preferences win over localStorage for new currencies", () => {
            localStorage.setItem("user-preferences", JSON.stringify({ currency: "KRW" }));

            const { result } = renderHook(() => useUserPreferences(), {
                wrapper: makeWrapper({ currency: "SEK" }),
            });

            expect(result.current.preferences.currency).toBe("SEK");
        });

        it.each([
            ["sv-SE", "SEK"],
            ["ko-KR", "KRW"],
        ] as const)("infers %s to %s when nothing is stored", (locale, currency) => {
            const { result } = renderHook(() => useUserPreferences(), {
                wrapper: makeWrapper(undefined, locale),
            });

            expect(result.current.preferences.currency).toBe(currency);
        });
    });
});

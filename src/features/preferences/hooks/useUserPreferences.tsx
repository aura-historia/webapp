import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import type { UserPreferences } from "@/features/preferences/types/UserPreferences.ts";
import { inferCurrencyFromLocale } from "@/data/internal/common/Currency.ts";
import { inferUnitSystemFromLocale } from "@/data/internal/common/UnitSystem.ts";
import { googleAnalytics } from "@/lib/tracking/googleAnalytics.ts";

const PREFERENCES_STORAGE_KEY = "user-preferences";
const PREFERENCES_COOKIE_MAX_AGE = 365 * 24 * 60 * 60; // 1 year in seconds

const DEFAULT_PREFERENCES: UserPreferences = {
    currency: "EUR",
    unitSystem: "METRIC",
};

type UserPreferencesContextValue = {
    preferences: UserPreferences;
    updatePreferences: (updates: Partial<UserPreferences>) => void;
};

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

function loadClientPreferences(locale: string): UserPreferences {
    try {
        const stored = localStorage.getItem(PREFERENCES_STORAGE_KEY);
        if (stored) {
            return {
                ...DEFAULT_PREFERENCES,
                currency: inferCurrencyFromLocale(locale),
                unitSystem: inferUnitSystemFromLocale(locale),
                ...JSON.parse(stored),
            };
        }
    } catch (e) {
        console.error("Failed to load user preferences from localStorage", e);
    }
    return {
        ...DEFAULT_PREFERENCES,
        currency: inferCurrencyFromLocale(locale),
        unitSystem: inferUnitSystemFromLocale(locale),
    };
}

/**
 * The `document.cookie` fallback, with the attributes the Cookie Store API path gets: `Secure` on
 * HTTPS (left out on `http://localhost` in development, where a browser would drop the cookie) and
 * `SameSite=Lax`.
 */
export function serializePreferencesCookie(encodedValue: string, secure: boolean): string {
    const secureAttribute = secure ? "; Secure" : "";
    return `${PREFERENCES_STORAGE_KEY}=${encodedValue}; path=/; max-age=${PREFERENCES_COOKIE_MAX_AGE}; SameSite=Lax${secureAttribute}`;
}

async function syncPreferencesCookie(preferences: UserPreferences) {
    const rawValue = JSON.stringify(preferences);
    const encodedValue = encodeURIComponent(rawValue);
    if ("cookieStore" in globalThis) {
        // Cookies set through the Cookie Store API are always Secure. Its default SameSite is
        // Strict, which would keep the cookie off links from other sites, so set Lax as below.
        await globalThis.cookieStore.set({
            name: PREFERENCES_STORAGE_KEY,
            value: encodedValue,
            path: "/",
            sameSite: "lax",
            expires: Date.now() + PREFERENCES_COOKIE_MAX_AGE * 1000,
        });
    } else {
        // biome-ignore lint/suspicious/noDocumentCookie: Not all browsers support cookieStore API yet
        document.cookie = serializePreferencesCookie(
            encodedValue,
            globalThis.location.protocol === "https:",
        );
    }
}

export function UserPreferencesProvider({
    children,
    initialPreferences,
    locale,
}: {
    readonly children: ReactNode;
    readonly initialPreferences?: Partial<UserPreferences>;
    readonly locale: string;
}) {
    const [preferences, setPreferences] = useState<UserPreferences>(() => ({
        ...DEFAULT_PREFERENCES,
        ...initialPreferences,
    }));

    useEffect(() => {
        if (import.meta.env.SSR) return;

        const restoredPreferences = {
            ...loadClientPreferences(locale),
            ...initialPreferences,
        };

        setPreferences(restoredPreferences);

        if (initialPreferences?.trackingConsent !== restoredPreferences.trackingConsent) {
            googleAnalytics.setConsent(restoredPreferences.trackingConsent ?? false);
        }
    }, [initialPreferences, locale]);

    const updatePreferences = useCallback((updates: Partial<UserPreferences>) => {
        setPreferences((prev) => {
            const next = { ...prev, ...updates };

            if (!import.meta.env.SSR) {
                try {
                    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
                } catch (e) {
                    console.error("Failed to save user preferences to localStorage", e);
                }

                syncPreferencesCookie(next).catch((e) => {
                    console.error("Failed to sync user preferences cookie", e);
                });

                if (prev.trackingConsent !== next.trackingConsent) {
                    googleAnalytics.setConsent(next.trackingConsent ?? false);
                }
            }

            return next;
        });
    }, []);

    const contextValue = useMemo(
        () => ({ preferences, updatePreferences }),
        [preferences, updatePreferences],
    );

    return (
        <UserPreferencesContext.Provider value={contextValue}>
            {children}
        </UserPreferencesContext.Provider>
    );
}

export function useUserPreferences(): UserPreferencesContextValue {
    const context = useContext(UserPreferencesContext);
    if (!context) {
        throw new Error("useUserPreferences must be used within a UserPreferencesProvider");
    }
    return context;
}

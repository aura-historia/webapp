import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import i18next from "i18next";
import type { ReactNode } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { describe, expect, it } from "vitest";
import { useSubdivisionNames } from "@/features/geography/hooks/useSubdivisionNames.ts";

function renderNames(language: string, enabled = true, withLocalNames = false) {
    const i18n = i18next.createInstance();
    i18n.use(initReactI18next).init({ lng: language, resources: {}, initAsync: false });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
        <I18nextProvider i18n={i18n}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </I18nextProvider>
    );
    return renderHook(() => useSubdivisionNames(enabled, { withLocalNames }), { wrapper });
}

describe("useSubdivisionNames", () => {
    it.each([
        ["de", "Bayern"],
        ["en", "Bavaria"],
        ["es", "Baviera"],
        ["fr", "Bavière"],
        ["it", "Baviera"],
    ])("names regions in %s", async (language, bavaria) => {
        const { result } = renderNames(language);
        await waitFor(() => expect(result.current.formatSubdivisionName("DE-BY")).toBe(bavaria));
    });

    it("falls back to English for a language without names", async () => {
        const { result } = renderNames("pt-BR");
        await waitFor(() => expect(result.current.formatSubdivisionName("IT-52")).toBe("Tuscany"));
    });

    it("returns the code until the names have loaded, and while disabled", () => {
        const { result } = renderNames("en", false);
        expect(result.current.names).toBeUndefined();
        expect(result.current.formatSubdivisionName("DE-BY")).toBe("DE-BY");
    });

    it("loads the official local names only when asked", async () => {
        const without = renderNames("en");
        await waitFor(() => expect(without.result.current.names).toBeDefined());
        expect(without.result.current.localNames).toBeUndefined();

        const { result } = renderNames("en", true, true);
        await waitFor(() => expect(result.current.localNames?.["DE-BY"]).toBe("Bayern"));
        expect(result.current.formatSubdivisionName("DE-BY")).toBe("Bavaria");
    });
});

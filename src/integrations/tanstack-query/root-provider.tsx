import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type React from "react";
import type { i18n as I18nInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { createRouterI18n } from "@/i18n/routerI18n.ts";
import { SearchQueryProvider } from "@/features/search/common/hooks/useSearchQueryContext.tsx";

export function getContext() {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 1000 * 60 * 5,
            },
        },
    });
    return {
        queryClient,
        i18n: createRouterI18n(),
    };
}

export function Provider({
    children,
    queryClient,
    i18n,
}: {
    readonly children: React.ReactNode;
    readonly queryClient: QueryClient;
    /** This request's i18next instance on the server; the global one in the browser. */
    readonly i18n: I18nInstance;
}) {
    return (
        <QueryClientProvider client={queryClient}>
            <SearchQueryProvider>
                <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
            </SearchQueryProvider>
        </QueryClientProvider>
    );
}

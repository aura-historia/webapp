import { useLocation, useNavigate, useRouterState, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { serializeSearchParams } from "@/features/search/products/lib/searchValidation.ts";
import { stripLanguageFromPathname } from "@/i18n/routing.ts";

/**
 * Shared submit behaviour of the global search fields: reads the current query from the
 * object search and navigates to it, keeping active filters.
 */
export function useGlobalSearchSubmit() {
    const navigate = useNavigate({ from: "/$lng" });
    const pathname = useLocation({
        select: (location) => location.pathname,
    });
    const isNavigating = useRouterState({ select: (s) => s.isLoading });
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Reset isSubmitting when navigation completes
    useEffect(() => {
        if (!isNavigating && isSubmitting) {
            setIsSubmitting(false);
        }
    }, [isNavigating, isSubmitting]);

    const searchParams = useSearch({ strict: false });
    const currentQuery =
        stripLanguageFromPathname(pathname) === "/search" ? (searchParams.q as string) || "" : "";

    function submit(query: string) {
        setIsSubmitting(true);
        navigate({
            to: "/$lng/search",
            search: serializeSearchParams({
                ...searchParams,
                q: query,
            }),
        });
    }

    return {
        currentQuery,
        isPending: isSubmitting && isNavigating,
        submit,
    };
}

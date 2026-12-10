import { createFileRoute, redirect } from "@tanstack/react-router";
import { validateProviderDirectorySearch } from "@/features/provider-directory/lib/providerDirectorySearch.ts";

// The provider search was retired for the provider directory (#1478). Old links and bookmarks
// move there for good, keeping the name they searched for.
export const Route = createFileRoute("/$lng/search_/shops")({
    beforeLoad: ({ params, location }) => {
        const { q } = validateProviderDirectorySearch(location.search as Record<string, unknown>);
        throw redirect({
            to: "/$lng/providers",
            params: { lng: params.lng },
            search: q ? { q } : {},
            replace: true,
            statusCode: 301,
        });
    },
});

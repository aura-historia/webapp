import { createFileRoute, redirect } from "@tanstack/react-router";
import { validateShopProfileSearch } from "@/features/shop/profile/lib/shopProfileSearch.ts";

// Provider pages moved from `/shops/:slug` to `/providers/:slug` (#1488). Old links and bookmarks
// move there for good, keeping the search within the provider.
export const Route = createFileRoute("/$lng/shops/$shopSlugId/")({
    validateSearch: validateShopProfileSearch,
    beforeLoad: ({ params, search }) => {
        throw redirect({
            to: "/$lng/providers/$shopSlugId",
            params: { lng: params.lng, shopSlugId: params.shopSlugId },
            search,
            replace: true,
            statusCode: 301,
        });
    },
});

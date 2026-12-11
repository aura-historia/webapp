import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { parsePlaceSegments } from "@/features/provider-directory/lib/placeDirectory.ts";
import { legacyPlacePath } from "@/features/provider-directory/lib/placeSlugRedirect.ts";

// Region pages moved from `/providers/{country}/{region}` to `/providers/in/{country}/{region}`
// (#1488). Old links move there for good, in the page language's slugs, with their search. A
// single segment reaches the provider page instead, which redirects old country pages itself.
export const Route = createFileRoute("/$lng/providers/$")({
    beforeLoad: async ({ params: { lng, _splat }, location }) => {
        const segments = parsePlaceSegments(_splat);
        const place = segments && (await legacyPlacePath(segments, lng));
        if (!place) throw notFound();
        throw redirect({
            to: "/$lng/providers/in/$",
            params: { lng, _splat: place },
            search: location.search,
            replace: true,
            statusCode: 301,
        });
    },
});

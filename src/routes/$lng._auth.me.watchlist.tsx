import { createFileRoute } from "@tanstack/react-router";
import { WatchlistPage } from "@/features/watchlist/pages/WatchlistPage.tsx";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

export const Route = createFileRoute("/$lng/_auth/me/watchlist")({
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "watchlist",
            language: params.lng,
            noIndex: true,
        }),
    component: WatchlistPage,
});

import { createFileRoute, redirect } from "@tanstack/react-router";

// The watchlist has only statistics so far; a directory would take this path.
export const Route = createFileRoute("/$lng/_auth/admin/watchlist/")({
    beforeLoad: ({ params }) => {
        throw redirect({
            to: "/$lng/admin/watchlist/statistics",
            params: { lng: params.lng },
            replace: true,
        });
    },
});

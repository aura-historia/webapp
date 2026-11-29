import { createFileRoute, redirect } from "@tanstack/react-router";

// Saved searches have only statistics so far; a directory would take this path.
export const Route = createFileRoute("/$lng/_auth/admin/saved-searches/")({
    beforeLoad: ({ params }) => {
        throw redirect({
            to: "/$lng/admin/saved-searches/statistics",
            params: { lng: params.lng },
            replace: true,
        });
    },
});

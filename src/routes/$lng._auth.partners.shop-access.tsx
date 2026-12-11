import { createFileRoute, redirect } from "@tanstack/react-router";

// The partner dashboard's provider list moved from `/partners/shop-access` to
// `/partners/providers` (#1488).
export const Route = createFileRoute("/$lng/_auth/partners/shop-access")({
    beforeLoad: ({ params }) => {
        throw redirect({
            to: "/$lng/partners/providers",
            params: { lng: params.lng },
            replace: true,
            statusCode: 301,
        });
    },
});

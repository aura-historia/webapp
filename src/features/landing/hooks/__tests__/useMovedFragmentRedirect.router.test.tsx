import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    Outlet,
    RouterProvider,
} from "@tanstack/react-router";
import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useMovedFragmentRedirect } from "../useMovedFragmentRedirect.ts";

function Landing() {
    useMovedFragmentRedirect();
    return <p>Landing</p>;
}

/** A router with the landing page and the pages its moved sections went to. */
function renderLandingAt(path: string) {
    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const languageRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "$lng",
        component: () => <Outlet />,
    });
    const routes = [
        createRoute({ getParentRoute: () => languageRoute, path: "/", component: Landing }),
        createRoute({
            getParentRoute: () => languageRoute,
            path: "pricing",
            component: () => <p>Pricing</p>,
        }),
        createRoute({
            getParentRoute: () => languageRoute,
            path: "partner-program",
            component: () => <p>Partner program</p>,
        }),
    ];
    const history = createMemoryHistory({ initialEntries: [path] });
    const router = createRouter({
        routeTree: rootRoute.addChildren([languageRoute.addChildren(routes)]),
        history,
    });
    // The hook reads the fragment the browser kept, as on a fresh page load.
    window.history.replaceState(null, "", path);
    render(<RouterProvider router={router} />);
    return { router, history };
}

describe("useMovedFragmentRedirect in the router", () => {
    afterEach(() => {
        window.history.replaceState(null, "", "/");
    });

    it("opens the pricing page in the visitor's language, replacing the landing entry", async () => {
        const { router, history } = renderLandingAt("/fr#pricing");

        await waitFor(() => expect(router.state.location.pathname).toBe("/fr/pricing"));
        expect(history).toHaveLength(1);
    });

    it("opens the partner program for the old dealers section", async () => {
        const { router } = renderLandingAt("/de#dealers");

        await waitFor(() => expect(router.state.location.pathname).toBe("/de/partner-program"));
    });
});

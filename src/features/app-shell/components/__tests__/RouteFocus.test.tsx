import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    Link,
    Outlet,
    RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { RouteFocus } from "../RouteFocus";

/** `Link` for this test's own routes; the registered app routes do not include them. */
const TestLink = Link as unknown as (props: {
    readonly to: string;
    readonly search?: Record<string, string>;
    readonly children: ReactNode;
}) => ReactNode;

function renderApp() {
    const rootRoute = createRootRoute({
        component: () => (
            <>
                <RouteFocus />
                <a href="#main-content">Skip</a>
                <main id="main-content">
                    <Outlet />
                </main>
                {/* Stays mounted across pages, like the footer. */}
                <footer>
                    <TestLink to="/b">Page B</TestLink>
                    <TestLink to="/a" search={{ q: "x" }}>
                        Same page, new query
                    </TestLink>
                </footer>
            </>
        ),
    });
    const a = createRoute({
        getParentRoute: () => rootRoute,
        path: "/a",
        component: () => <h1>Page A</h1>,
    });
    const b = createRoute({
        getParentRoute: () => rootRoute,
        path: "/b",
        component: () => <h1>Page B heading</h1>,
    });
    const router = createRouter({
        routeTree: rootRoute.addChildren([a, b]),
        history: createMemoryHistory({ initialEntries: ["/a"] }),
    });
    render(<RouterProvider router={router} />);
    return router;
}

describe("RouteFocus", () => {
    it("moves focus to the top after a navigation to another page", async () => {
        renderApp();
        const link = await screen.findByRole("link", { name: "Page B" });
        link.focus();
        await act(async () => {
            await userEvent.keyboard("{Enter}");
        });

        await screen.findByRole("heading", { name: "Page B heading" });
        await waitFor(() => expect(link).not.toHaveFocus());
        // The hidden line at the top holds focus; the next Tab reaches the skip link.
        await userEvent.tab();
        expect(screen.getByRole("link", { name: "Skip" })).toHaveFocus();
    });

    it("keeps focus where it is when only the query changes", async () => {
        renderApp();
        const link = await screen.findByRole("link", { name: "Same page, new query" });
        link.focus();
        await act(async () => {
            await userEvent.keyboard("{Enter}");
        });

        await new Promise((resolve) => requestAnimationFrame(resolve));
        expect(link).toHaveFocus();
    });
});

import { QueryClient } from "@tanstack/react-query";
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    countryPlacesQueryOptions,
    subdivisionPlacesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import { PlaceBreadcrumb } from "@/features/provider-directory/components/place/PlaceHeader.tsx";
import type { PlaceTrail } from "@/features/provider-directory/lib/placeDirectory.ts";

async function parisTrail(): Promise<PlaceTrail> {
    const queryClient = new QueryClient();
    const countries = await queryClient.fetchQuery(countryPlacesQueryOptions("de"));
    const regions = await queryClient.fetchQuery(
        subdivisionPlacesQueryOptions("de", "FR" as CountryCode),
    );
    const find = (code: string) => regions.find((region) => region.code === code);
    return {
        country: countries.find((place) => place.code === "FR") as PlaceTrail["country"],
        regions: [find("FR-IDF"), find("FR-75C")] as PlaceTrail["regions"],
    };
}

/** The real router on the place's own URL, so link state is the router's, not a mock's. */
async function renderAt(path: string, trail: PlaceTrail) {
    const root = createRootRoute();
    const language = createRoute({ getParentRoute: () => root, path: "$lng" });
    const directory = createRoute({ getParentRoute: () => language, path: "providers/" });
    const place = createRoute({
        getParentRoute: () => language,
        path: "providers/in/$",
        component: () => <PlaceBreadcrumb trail={trail} />,
    });
    const router = createRouter({
        routeTree: root.addChildren([language.addChildren([directory, place])]),
        history: createMemoryHistory({ initialEntries: [path] }),
    });
    render(<RouterProvider router={router as never} />);
    return within(await screen.findByRole("navigation", { name: "Brotkrümelnavigation" }));
}

describe("PlaceBreadcrumb", () => {
    it("marks only the place itself as the current page, not its ancestors", async () => {
        const breadcrumb = await renderAt(
            "/de/providers/in/frankreich/ile-de-france/paris",
            await parisTrail(),
        );

        const links = breadcrumb.getAllByRole("link");
        expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Anbieterverzeichnis", "/de/providers"],
            ["Frankreich", "/de/providers/in/frankreich"],
            ["Île-de-France", "/de/providers/in/frankreich/ile-de-france"],
            ["Paris", "/de/providers/in/frankreich/ile-de-france/paris"],
        ]);
        expect(links.filter((link) => link.getAttribute("aria-current") === "page")).toEqual([
            links[3],
        ]);
    });
});

import { SearchFilters } from "@/features/search/products/components/SearchFilters.tsx";
import { NavSearchField } from "@/features/app-shell/components/navigation/NavSearchField.tsx";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expandFilterCard, renderWithRouter } from "@/test/utils.tsx";
import { SEARCHABLE_LISTING_AVAILABILITIES } from "@/data/internal/product/ListingAvailability.ts";
import {
    Outlet,
    RouterProvider,
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SearchQueryProvider } from "@/features/search/common/hooks/useSearchQueryContext.tsx";
import { UserPreferencesProvider } from "@/features/preferences/hooks/useUserPreferences.tsx";
import {
    validateSearchParams,
    validateSearchUrlParams,
} from "@/features/search/products/lib/searchValidation.ts";
import { DEBOUNCE_DELAY_MS } from "@/features/search/common/lib/filterForm.ts";
import { useSearchOrigin } from "@/features/search/products/hooks/useSearchOrigin.ts";

async function renderSearchPage(entry: string) {
    const root = createRootRoute({ component: Outlet });
    const search = createRoute({
        getParentRoute: () => root,
        path: "/$lng/search",
        validateSearch: validateSearchUrlParams,
        component: function SearchRoute() {
            const searchFilters = validateSearchParams(search.useSearch());
            const origin = useSearchOrigin(searchFilters.location);
            return (
                <>
                    <NavSearchField variant="compact" />
                    <SearchFilters searchFilters={searchFilters} origin={origin} />
                </>
            );
        },
    });
    const router = createRouter({
        routeTree: root.addChildren([search]),
        history: createMemoryHistory({ initialEntries: [entry] }),
    });
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    await act(async () => {
        render(
            <SearchQueryProvider>
                <UserPreferencesProvider locale="de-DE">
                    <QueryClientProvider client={queryClient}>
                        <RouterProvider router={router} />
                    </QueryClientProvider>
                </UserPreferencesProvider>
            </SearchQueryProvider>,
        );
        await router.load();
    });
    return router;
}

describe("SearchFilters", () => {
    let user: ReturnType<typeof userEvent.setup>;

    beforeEach(() => {
        user = userEvent.setup();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("clears dirty filters from both the form and URL and keeps them cleared on the next edit", async () => {
        const router = await renderSearchPage(
            "/de/search?q=chair&priceFrom=100&priceTo=500&listingSourceId=ls_1&creationDateFrom=1900-01-01&auctionDateTo=2026-04-01&excludeProductId=pl_1",
        );
        const min = screen.getByPlaceholderText("Min");
        expandFilterCard("Hinzugefügt");
        expandFilterCard("Auktionsdatum");
        expect(screen.getAllByText("Beliebig")).toHaveLength(2);
        fireEvent.change(min, { target: { value: "200" } });
        await user.click(screen.getAllByRole("checkbox")[0]);
        await waitFor(() => expect(router.state.location.search.priceFrom).toBe(200));

        await user.click(screen.getByRole("button", { name: "Alle Filter zurücksetzen" }));

        await waitFor(() => {
            expect(screen.getByPlaceholderText("Min")).toHaveValue("");
            expect(screen.getByPlaceholderText("Max")).toHaveValue("");
            expect(screen.getAllByText("Beliebig")).toHaveLength(4);
            const pickup = screen.getByRole("checkbox", { name: /Abholung angeboten/ });
            expect(pickup).not.toBeChecked();
            for (const checkbox of screen.getAllByRole("checkbox")) {
                if (checkbox !== pickup) expect(checkbox).toBeChecked();
            }
            expect(router.state.location.search).toEqual({
                q: "chair",
                sortField: "RELEVANCE",
                sortOrder: "DESC",
            });
        });

        await user.click(screen.getAllByRole("checkbox")[0]);
        await waitFor(() => {
            expect(router.state.location.search.availability).toHaveLength(
                SEARCHABLE_LISTING_AVAILABILITIES.length - 1,
            );
            expect(router.state.location.search.priceFrom).toBeUndefined();
            expect(router.state.location.search.listingSourceId).toBeUndefined();
            expect(router.state.location.search.creationDateFrom).toBeUndefined();
            expect(router.state.location.search.auctionDateTo).toBeUndefined();
        });
    });

    it.each(["/de/search?q=chair", "/de/search?q=chair&priceFrom=100"])(
        "cancels a pending debounced price update when resetting all filters on %s",
        async (entry) => {
            const router = await renderSearchPage(entry);
            vi.useFakeTimers();
            fireEvent.change(screen.getByPlaceholderText("Min"), { target: { value: "250" } });
            fireEvent.click(screen.getByRole("button", { name: "Alle Filter zurücksetzen" }));

            await act(async () => {
                await vi.advanceTimersByTimeAsync(DEBOUNCE_DELAY_MS + 100);
            });
            expect(screen.getByPlaceholderText("Min")).toHaveValue("");
            expect(router.state.location.search.priceFrom).toBeUndefined();
            expect(router.state.location.search.q).toBe("chair");
        },
    );

    it("preserves date ranges when submitting an updated search query", async () => {
        const router = await renderSearchPage(
            "/de/search?q=chair&creationDateFrom=1900-01-01&updateDateTo=2026-02-01&auctionDateFrom=2026-03-01&auctionDateTo=2026-04-01",
        );
        const input = screen.getByRole("searchbox");
        await user.clear(input);
        await user.type(input, "antique vase");
        fireEvent.submit(input.closest("form") as HTMLFormElement);

        await waitFor(() => {
            expect(router.state.location.search).toMatchObject({
                q: "antique vase",
                creationDateFrom: "1900-01-01",
                updateDateTo: "2026-02-01",
                auctionDateFrom: "2026-03-01",
                auctionDateTo: "2026-04-01",
            });
        });
    });

    describe("Apply filters with updated search query", () => {
        it("should use the current search bar query when applying filters", async () => {
            await act(async () => {
                renderWithRouter(
                    <>
                        <NavSearchField variant="compact" />
                        <SearchFilters
                            searchFilters={{
                                q: "original query",
                            }}
                        />
                    </>,
                    { initialEntries: ["/search?q=original+query"] },
                );
            });

            const searchInput = screen.getByRole("searchbox") as HTMLInputElement;
            expect(searchInput.value).toBe("original query");

            await user.clear(searchInput);
            await user.type(searchInput, "new search query");
            expect(searchInput.value).toBe("new search query");

            // Toggle a filter checkbox to trigger auto-apply with the new query
            const checkboxes = screen.getAllByRole("checkbox");
            await user.click(checkboxes[0]);

            await waitFor(() => {
                const currentSearchInput = screen.getByRole("searchbox") as HTMLInputElement;
                expect(currentSearchInput.value).toBe("new search query");
            });
        }, 10000);

        it("should use the current search bar query when resetting filters", async () => {
            await act(async () => {
                renderWithRouter(
                    <>
                        <NavSearchField variant="compact" />
                        <SearchFilters
                            searchFilters={{
                                q: "original query",
                                priceFrom: 100,
                                priceTo: 500,
                            }}
                        />
                    </>,
                    { initialEntries: ["/search?q=original+query&priceFrom=100&priceTo=500"] },
                );
            });

            const searchInput = screen.getByRole("searchbox") as HTMLInputElement;
            await user.clear(searchInput);
            await user.type(searchInput, "updated query");

            const resetButton = screen.getByRole("button", { name: "Alle Filter zurücksetzen" });
            await user.click(resetButton);

            await waitFor(() => {
                const currentSearchInput = screen.getByRole("searchbox") as HTMLInputElement;
                expect(currentSearchInput.value).toBe("updated query");
            });
        }, 10000);

        it("should fall back to URL query when search bar input is empty", async () => {
            await act(async () => {
                renderWithRouter(
                    <>
                        <NavSearchField variant="compact" />
                        <SearchFilters
                            searchFilters={{
                                q: "original query",
                            }}
                        />
                    </>,
                    { initialEntries: ["/search?q=original+query"] },
                );
            });

            const searchInput = screen.getByRole("searchbox") as HTMLInputElement;
            await user.clear(searchInput);

            // Toggle a filter checkbox to trigger auto-apply with empty search bar
            const checkboxes = screen.getAllByRole("checkbox");
            await user.click(checkboxes[0]);

            expect(
                screen.getByRole("button", { name: "Alle Filter zurücksetzen" }),
            ).toBeInTheDocument();
        }, 10000);

        it("should fall back to URL query when search bar input has less than 3 characters", async () => {
            await act(async () => {
                renderWithRouter(
                    <>
                        <NavSearchField variant="compact" />
                        <SearchFilters
                            searchFilters={{
                                q: "original query",
                            }}
                        />
                    </>,
                    { initialEntries: ["/search?q=original+query"] },
                );
            });

            const searchInput = screen.getByRole("searchbox") as HTMLInputElement;
            await user.clear(searchInput);
            await user.type(searchInput, "ab");

            // Toggle a filter checkbox to trigger auto-apply with short query
            const checkboxes = screen.getAllByRole("checkbox");
            await user.click(checkboxes[0]);

            expect(
                screen.getByRole("button", { name: "Alle Filter zurücksetzen" }),
            ).toBeInTheDocument();
        }, 10000);
    });

    describe("location", () => {
        it("starts by distance with Near set to Everywhere and the distance controls greyed out", async () => {
            await renderSearchPage("/de/search?q=commode");

            expect(screen.getByRole("radio", { name: "Nach Entfernung" })).toHaveAttribute(
                "aria-checked",
                "true",
            );
            expect(screen.getByRole("button", { name: /In der Nähe von: Überall/ })).toBeVisible();
            expect(
                screen.getByLabelText("Im Umkreis von").closest("[aria-disabled]"),
            ).toHaveAttribute("aria-disabled", "true");
        });

        it("searches by region through the URL and drops the region when switching back", async () => {
            const user = userEvent.setup();
            const router = await renderSearchPage("/de/search?q=commode");

            await user.click(screen.getByRole("radio", { name: "Nach Region" }));
            await user.type(
                screen.getByRole("combobox", { name: "Länder und Regionen" }),
                "österr",
            );
            await user.click(
                within(await screen.findByRole("listbox")).getByRole("option", {
                    name: /^Österreich/,
                }),
            );

            await waitFor(() =>
                expect(router.state.location.search).toMatchObject({ countries: ["AT"] }),
            );
            expect(screen.getByRole("button", { name: "Österreich entfernen" })).toBeVisible();

            await user.click(screen.getByRole("radio", { name: "Nach Entfernung" }));
            await waitFor(() =>
                expect(router.state.location.search).not.toHaveProperty("countries"),
            );
        });

        it("explains that the current location is not kept after a reload", async () => {
            await renderSearchPage("/de/search?q=commode&near=current&radius=25&unit=KILOMETERS");

            expect(
                await screen.findByText(/Ihr Standort wird nur für die Suche verwendet/),
            ).toBeVisible();
            expect(screen.getByLabelText("Im Umkreis von")).toHaveValue("25");
        });
    });
    describe("delivery and pick-up", () => {
        it("waits for a country before the maximum and service, then sends the country", async () => {
            const router = await renderSearchPage("/de/search?q=commode");

            expect(
                screen.getByLabelText("Höchstens pro Objekt").closest("[aria-disabled]"),
            ).toHaveAttribute("aria-disabled", "true");

            await user.selectOptions(screen.getByLabelText("Liefert nach"), "FR");

            await waitFor(() =>
                expect(router.state.location.search).toMatchObject({ shipTo: "FR" }),
            );
            expect(screen.getByLabelText("Höchstens pro Objekt").closest("[inert]")).toBeNull();
        });

        it("keeps an authored maximum in its own currency and comparison", async () => {
            const router = await renderSearchPage("/de/search?q=commode&shipTo=FR");

            await user.selectOptions(
                screen.getByRole("combobox", { name: "Währung des Höchstbetrags" }),
                "GBP",
            );
            await user.click(
                screen.getByRole("radio", { name: /Jede Währung, umgerechnet in GBP/ }),
            );
            await user.type(screen.getByLabelText("Höchstens pro Objekt"), "40,5");
            await user.tab();

            await waitFor(() =>
                expect(router.state.location.search).toMatchObject({
                    shipTo: "FR",
                    shipMax: 40.5,
                    shipCurrency: "GBP",
                    shipCompare: "converted",
                }),
            );
        });

        it("explains a malformed maximum and sends nothing", async () => {
            const router = await renderSearchPage("/de/search?q=commode&shipTo=FR");

            await user.type(screen.getByLabelText("Höchstens pro Objekt"), "12.345");
            await user.tab();

            expect(await screen.findByText("Für EUR höchstens 2 Nachkommastellen.")).toBeVisible();
            expect(screen.getByLabelText("Höchstens pro Objekt")).toHaveAttribute(
                "aria-invalid",
                "true",
            );
            expect(router.state.location.search.shipMax).toBeUndefined();
        });

        it("restores a direct link and clears the offer but keeps pick-up for any country", async () => {
            const router = await renderSearchPage(
                "/de/search?q=commode&shipTo=FR&shipService=standard&shipMax=40&shipCurrency=EUR&pickup=true",
            );

            expect(screen.getByLabelText("Liefert nach")).toHaveValue("FR");
            expect(screen.getByLabelText("Höchstens pro Objekt")).toHaveValue("40");
            expect(screen.getByLabelText(/^Versandart/)).toHaveValue("standard");
            expect(screen.getByRole("radio", { name: /In EUR angegeben/ })).toBeChecked();
            expect(screen.getByRole("checkbox", { name: /Abholung angeboten/ })).toBeChecked();

            await user.selectOptions(screen.getByLabelText("Liefert nach"), "");

            await waitFor(() => {
                const search = router.state.location.search;
                expect(search.pickup).toBe(true);
                expect(search.shipTo).toBeUndefined();
                expect(search.shipService).toBeUndefined();
                expect(search.shipMax).toBeUndefined();
            });
        });

        it("filters by pick-up alone", async () => {
            const router = await renderSearchPage("/de/search?q=commode");

            await user.click(screen.getByRole("checkbox", { name: /Abholung angeboten/ }));

            await waitFor(() =>
                expect(router.state.location.search).toMatchObject({ pickup: true }),
            );
            expect(router.state.location.search.shipTo).toBeUndefined();
        });
    });
});

import { describe, expect, it } from "vitest";
import type { UserSearchFilterData } from "@/client";
import {
    ADMIN_SEARCH_FILTER_PAGE_SIZE,
    mapToAdminSearchFilterPage,
    mapToAdminSearchFilterSearchQuery,
} from "../AdminSearchFilter.ts";

const item: UserSearchFilterData = {
    userId: "usr_owner",
    userSearchFilterId: "sf_1",
    name: "Biedermeier secretaries",
    notifications: true,
    state: "INACTIVE_BY_RESTRICTED_PLAN",
    search: { productQuery: ["Biedermeier secretary"], listingSourceId: ["ls_1"] },
    created: "2026-10-14T09:21:00Z",
    updated: "2026-12-06T14:02:00Z",
    listingSources: [
        {
            listingSourceId: "ls_1",
            listingSourceSlugId: "galerie-lenbach",
            name: "Galerie Lenbach",
            type: "DEALER",
        } as NonNullable<UserSearchFilterData["listingSources"]>[number],
    ],
};

describe("mapToAdminSearchFilterSearchQuery", () => {
    it("sends the API defaults explicitly when no filter is set", () => {
        expect(mapToAdminSearchFilterSearchQuery({})).toEqual({
            size: ADMIN_SEARCH_FILTER_PAGE_SIZE,
            sort: "updated",
            order: "desc",
        });
    });

    it("sends the owner, state, sort and the unchanged cursor", () => {
        expect(
            mapToAdminSearchFilterSearchQuery(
                { userId: "usr_owner", state: "INACTIVE_BY_USER", sort: "created", order: "asc" },
                "eyJ2ZXJzaW9uIjox",
            ),
        ).toEqual({
            size: ADMIN_SEARCH_FILTER_PAGE_SIZE,
            userId: "usr_owner",
            state: "INACTIVE_BY_USER",
            sort: "created",
            order: "asc",
            searchAfter: "eyJ2ZXJzaW9uIjox",
        });
    });
});

describe("mapToAdminSearchFilterPage", () => {
    it("maps items like the owner's own filters and keeps the cursor", () => {
        const page = mapToAdminSearchFilterPage({ items: [item], size: 1, searchAfter: "next" });

        expect(page.searchAfter).toBe("next");
        expect(page.items).toHaveLength(1);
        expect(page.items[0]).toMatchObject({
            id: "sf_1",
            userId: "usr_owner",
            name: "Biedermeier secretaries",
            state: "INACTIVE_BY_RESTRICTED_PLAN",
            notifications: true,
            created: new Date("2026-10-14T09:21:00Z"),
            updated: new Date("2026-12-06T14:02:00Z"),
        });
        expect(page.items[0]?.search.listingSourceLabels).toEqual(["Galerie Lenbach"]);
    });

    it("has no cursor on the last page and never a total", () => {
        const page = mapToAdminSearchFilterPage({ items: [], size: 0 });
        expect(page).toEqual({ items: [] });
    });
});

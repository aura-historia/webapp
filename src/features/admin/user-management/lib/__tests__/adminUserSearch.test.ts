import { describe, expect, it } from "vitest";
import {
    ADMIN_USER_SORT_FIELDS,
    ADMIN_USER_SORT_OPTIONS,
    clearAdminUserFilters,
    DEFAULT_ADMIN_USER_FILTERS,
    findAdminUserSortOption,
    hasActiveAdminUserFilters,
    mapToAdminUserSearchQuery,
    validateAdminUserSearch,
} from "../adminUserSearch.ts";

describe("admin user search", () => {
    it("maps only declared filters and keeps the continuation cursor as an opaque string", () => {
        expect(
            mapToAdminUserSearchQuery(
                {
                    query: " ada ",
                    email: " example.test ",
                    firstName: "Ada",
                    lastName: "Lovelace",
                    tier: ["PRO", "ULTIMATE"],
                    role: ["ADMIN"],
                    createdFrom: "2026-01-02",
                    createdTo: "2026-02-03",
                    updatedFrom: "2026-03-04",
                    updatedTo: "2026-04-05",
                    sort: "name",
                    order: "desc",
                },
                "cursor/with+opaque-characters",
            ),
        ).toEqual({
            size: 21,
            query: "ada",
            email: "example.test",
            firstName: "Ada",
            lastName: "Lovelace",
            tier: ["PRO", "ULTIMATE"],
            role: ["ADMIN"],
            "created[min]": "2026-01-02T00:00:00.000Z",
            "created[max]": "2026-02-03T23:59:59.999Z",
            "updated[min]": "2026-03-04T00:00:00.000Z",
            "updated[max]": "2026-04-05T23:59:59.999Z",
            sort: "name",
            order: "desc",
            searchAfter: "cursor/with+opaque-characters",
        });
    });

    it("defaults to the most recently created accounts first", () => {
        expect(DEFAULT_ADMIN_USER_FILTERS).toMatchObject({ sort: "created", order: "desc" });
        expect(validateAdminUserSearch({})).toMatchObject({ sort: "created", order: "desc" });
        expect(mapToAdminUserSearchQuery(DEFAULT_ADMIN_USER_FILTERS)).toEqual({
            size: 21,
            sort: "created",
            order: "desc",
        });
    });

    it("drops malformed filter values without parsing opaque IDs", () => {
        const search = validateAdminUserSearch({
            userId: "usr_custom/id+part",
            sort: "score",
            order: "sideways",
            createdFrom: "2026-02-30",
            role: ["ADMIN", "OWNER"],
        });

        expect(search.userId).toBe("usr_custom/id+part");
        expect(search.sort).toBe("created");
        expect(search.order).toBe("desc");
        expect(search.createdFrom).toBeUndefined();
        expect(search.role).toEqual(["ADMIN"]);
    });

    it("honours an explicit sort and direction, and reads a field without a direction as ascending", () => {
        expect(validateAdminUserSearch({ sort: "name", order: "desc" })).toMatchObject({
            sort: "name",
            order: "desc",
        });
        expect(validateAdminUserSearch({ sort: "created", order: "asc" })).toMatchObject({
            sort: "created",
            order: "asc",
        });
        // Links written before the default changed name a field alone and meant ascending.
        expect(validateAdminUserSearch({ sort: "email" })).toMatchObject({
            sort: "email",
            order: "asc",
        });
        expect(validateAdminUserSearch({ order: "asc" })).toMatchObject({
            sort: "created",
            order: "asc",
        });
    });

    it("offers every sort field in both directions as one combined choice", () => {
        for (const field of ADMIN_USER_SORT_FIELDS) {
            expect(findAdminUserSortOption(`${field}:asc`)).toMatchObject({
                sort: field,
                order: "asc",
            });
            expect(findAdminUserSortOption(`${field}:desc`)).toMatchObject({
                sort: field,
                order: "desc",
            });
        }
        expect(ADMIN_USER_SORT_OPTIONS).toHaveLength(ADMIN_USER_SORT_FIELDS.length * 2);
        expect(findAdminUserSortOption("score:asc")).toBeUndefined();
    });

    it("treats only filters beyond the sort order as active and clears them keeping the order", () => {
        expect(hasActiveAdminUserFilters(DEFAULT_ADMIN_USER_FILTERS)).toBe(false);
        const filtered = {
            ...DEFAULT_ADMIN_USER_FILTERS,
            order: "asc" as const,
            tier: ["PRO" as const],
        };
        expect(hasActiveAdminUserFilters(filtered)).toBe(true);
        expect(clearAdminUserFilters(filtered)).toEqual({ sort: "created", order: "asc" });
    });
});

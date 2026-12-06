import { describe, expect, it } from "vitest";
import {
    adminSearchFilterFiltersOf,
    adminSearchFilterSortValue,
    validateAdminSearchFilterSearch,
} from "../adminSearchFilterSearch.ts";

describe("validateAdminSearchFilterSearch", () => {
    it("keeps known values and the open saved search", () => {
        expect(
            validateAdminSearchFilterSearch({
                userId: " usr_1 ",
                state: "INACTIVE_BY_USER",
                sort: "created",
                order: "asc",
                searchFilter: "sf_1",
            }),
        ).toEqual({
            userId: "usr_1",
            state: "INACTIVE_BY_USER",
            sort: "created",
            order: "asc",
            searchFilter: "sf_1",
        });
    });

    it("drops unknown values, overlong IDs and the API defaults", () => {
        expect(
            validateAdminSearchFilterSearch({
                userId: "x".repeat(129),
                state: "DELETED",
                sort: "updated",
                order: "desc",
                searchFilter: ["sf_1"],
                searchAfter: "cursor",
            }),
        ).toEqual({});
    });
});

describe("adminSearchFilterFiltersOf", () => {
    it("leaves the open saved search out of the list filters", () => {
        expect(adminSearchFilterFiltersOf({ state: "ACTIVE", searchFilter: "sf_1" })).toEqual({
            state: "ACTIVE",
        });
    });
});

describe("adminSearchFilterSortValue", () => {
    it("names the default and explicit sorts", () => {
        expect(adminSearchFilterSortValue({})).toBe("updated:desc");
        expect(adminSearchFilterSortValue({ order: "asc" })).toBe("updated:asc");
        expect(adminSearchFilterSortValue({ sort: "created", order: "asc" })).toBe("created:asc");
    });
});

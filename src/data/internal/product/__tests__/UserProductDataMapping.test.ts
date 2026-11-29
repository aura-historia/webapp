import type { ProductListingUserStateData } from "@/client";
import { describe, expect, it } from "vitest";
import { mapProductListingUserState } from "../UserProductData.ts";

const state: ProductListingUserStateData = {
    watchlist: { watching: true, notifications: false },
    contentVisibility: { showUnassessedOrSensitiveContent: true },
    notification: { unseenNotificationIds: ["ntf_02", "ntf_01"] },
    searchFilter: { matched: true, hidden: false, userSearchFilterId: "filter_01" },
};

describe("mapProductListingUserState", () => {
    it("maps personalized state and derives unread status from unseen IDs", () => {
        expect(mapProductListingUserState(state)).toEqual({
            watchlist: { watching: true, notifications: false },
            contentVisibility: { showUnassessedOrSensitiveContent: true },
            notification: {
                unseenNotificationIds: ["ntf_02", "ntf_01"],
                hasUnseenNotification: true,
            },
            searchFilter: { matched: true, userSearchFilterId: "filter_01" },
        });
    });

    it("keeps only the match fields the UI reads, dropping the deprecated hidden flag", () => {
        const result = mapProductListingUserState({
            searchFilter: {
                matched: true,
                hidden: false,
                userSearchFilterId: "filter_01",
                userSearchFilterName: "Vases",
                matchFeedback: true,
            },
        });

        expect(result?.searchFilter).toEqual({
            matched: true,
            userSearchFilterId: "filter_01",
            userSearchFilterName: "Vases",
            matchFeedback: true,
        });
        expect(result?.searchFilter).not.toHaveProperty("hidden");
    });

    it("leaves optional match fields absent when the backend omits them", () => {
        expect(
            mapProductListingUserState({ searchFilter: { matched: false, hidden: false } })
                ?.searchFilter,
        ).toEqual({ matched: false });
    });

    it("derives read state from an empty unseen ID array", () => {
        const result = mapProductListingUserState({
            ...state,
            notification: { unseenNotificationIds: [] },
        });

        expect(result?.notification?.hasUnseenNotification).toBe(false);
        expect(result?.notification?.unseenNotificationIds).toEqual([]);
    });

    it("keeps sections the backend omitted absent instead of defaulting them", () => {
        expect(mapProductListingUserState({ watchlist: state.watchlist })).toEqual({
            watchlist: { watching: true, notifications: false },
        });
        expect(mapProductListingUserState({})).toEqual({});
    });

    it("preserves omitted and null personalized wrappers", () => {
        expect(mapProductListingUserState(undefined)).toBeUndefined();
        expect(mapProductListingUserState(null)).toBeNull();
    });
});

import type { ProductListingCollectionUserStateData, ProductListingUserStateData } from "@/client";

/**
 * Viewer-specific listing state after converting the personalized API wrapper. Each section is
 * present only when the backend returns it; an omitted section is unknown, not `false` or empty.
 */
export type ProductListingUserState = {
    readonly watchlist?: {
        readonly watching: boolean;
        readonly notifications: boolean;
    };
    readonly contentVisibility?: {
        readonly showUnassessedOrSensitiveContent: boolean;
    };
    readonly notification?: {
        readonly unseenNotificationIds: readonly string[];
        readonly hasUnseenNotification: boolean;
    };
    readonly searchFilter?: {
        readonly matched: boolean;
        readonly userSearchFilterId?: string;
        readonly userSearchFilterName?: string;
        readonly matchFeedback?: boolean;
    };
};

/** Detail and collection responses share these sections; only their unmapped `shipping` differs. */
type ProductListingUserStateDto = Omit<
    ProductListingUserStateData | ProductListingCollectionUserStateData,
    "shipping"
>;

/**
 * Keeps only the match fields the UI reads. The deprecated `hidden` flag (once set for matches over a
 * monthly quota, now always `false`) and the shipping valuation are not carried over.
 */
function mapSearchFilterUserState(
    searchFilter: NonNullable<ProductListingUserStateDto["searchFilter"]>,
): NonNullable<ProductListingUserState["searchFilter"]> {
    const { matched, userSearchFilterId, userSearchFilterName, matchFeedback } = searchFilter;
    return {
        matched,
        ...(userSearchFilterId === undefined ? {} : { userSearchFilterId }),
        ...(userSearchFilterName === undefined ? {} : { userSearchFilterName }),
        ...(matchFeedback === undefined ? {} : { matchFeedback }),
    };
}

/** Maps the returned viewer-state sections and derives unread status from its ID collection. */
export function mapProductListingUserState(
    apiData: ProductListingUserStateDto | null | undefined,
): ProductListingUserState | null | undefined {
    if (apiData == null) return apiData;

    const { watchlist, contentVisibility, notification, searchFilter } = apiData;
    const unseenNotificationIds = notification ? [...notification.unseenNotificationIds] : [];

    return {
        ...(watchlist
            ? {
                  watchlist: {
                      watching: watchlist.watching,
                      notifications: watchlist.notifications,
                  },
              }
            : {}),
        ...(contentVisibility
            ? {
                  contentVisibility: {
                      showUnassessedOrSensitiveContent:
                          contentVisibility.showUnassessedOrSensitiveContent,
                  },
              }
            : {}),
        ...(notification
            ? {
                  notification: {
                      unseenNotificationIds,
                      hasUnseenNotification: unseenNotificationIds.length > 0,
                  },
              }
            : {}),
        ...(searchFilter ? { searchFilter: mapSearchFilterUserState(searchFilter) } : {}),
    };
}

import { useInfiniteQuery } from "@tanstack/react-query";
import { getMyManagedParties } from "@/client";
import { geographyQueryKeys } from "@/data/internal/geography/GeographyQueryKeys.ts";
import {
    combineManagedPartyPages,
    type ManagedParty,
    mapToManagedPartyPage,
} from "@/data/internal/party/ManagedParty.ts";

/** The backend maximum; most accounts manage one or two organizations. */
const MANAGED_PARTIES_PAGE_SIZE = 100;

const NO_PARTIES: readonly ManagedParty[] = [];

export interface ManagedParties {
    /** Organizations from the loaded pages; empty while pending or after a failed read. */
    readonly parties: readonly ManagedParty[];
    readonly isPending: boolean;
    /** The first page or a refresh failed; previously loaded organizations are withheld. */
    readonly isError: boolean;
    /** Another page exists. */
    readonly hasMore: boolean;
    readonly isLoadingMore: boolean;
    readonly isLoadMoreError: boolean;
    readonly loadMore: () => void;
    /** Reads the organizations again from the first page. */
    readonly retry: () => void;
}

/**
 * The organizations whose locations the viewer may manage (`GET /v1/me/parties`), by partnership
 * membership or a location grant. Context only: the location endpoints decide every read and
 * write, and this list is read again on every visit, private and never cached.
 */
export function useManagedParties(viewerCacheKey: string | undefined): ManagedParties {
    const query = useInfiniteQuery({
        queryKey: geographyQueryKeys.managedParties(viewerCacheKey ?? ""),
        queryFn: async ({ pageParam, signal }) => {
            const response = await getMyManagedParties({
                query: {
                    size: MANAGED_PARTIES_PAGE_SIZE,
                    ...(pageParam ? { after: pageParam } : {}),
                },
                cache: "no-store",
                signal,
            });
            if (response.error || !response.data) {
                // Problem details are not shown; the page has its own fixed copy.
                throw new Error(`Managed parties request failed (${response.response?.status})`);
            }
            return mapToManagedPartyPage(response.data);
        },
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (page, _pages, _param, params) =>
            page.next && !params.includes(page.next) ? page.next : undefined,
        select: (data) => combineManagedPartyPages(data.pages),
        enabled: viewerCacheKey !== undefined,
        retry: false,
        staleTime: 0,
        gcTime: 0,
    });

    const isReadError = query.isError && !query.isFetchNextPageError;
    const hasMore = !isReadError && query.hasNextPage;
    const { fetchNextPage, refetch } = query;

    return {
        parties: isReadError ? NO_PARTIES : (query.data ?? NO_PARTIES),
        isPending: query.isPending,
        isError: isReadError,
        hasMore,
        isLoadingMore: query.isFetchingNextPage,
        isLoadMoreError: query.isFetchNextPageError,
        loadMore: () => {
            if (hasMore && !query.isFetching) void fetchNextPage();
        },
        retry: () => {
            void refetch();
        },
    };
}

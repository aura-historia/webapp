import { useEffect, useRef } from "react";
import { useInView } from "react-intersection-observer";

type InfiniteList = {
    readonly hasNextPage: boolean;
    readonly isFetchingNextPage: boolean;
    /** TanStack Query's flag for a failed next-page fetch; absent where a list cannot fail. */
    readonly isFetchNextPageError?: boolean;
    readonly fetchNextPage: () => unknown;
};

/**
 * Loads the next page of an infinite list when its sentinel scrolls into view. Put the returned
 * `ref` on an element after the last item (`ListLoaderRow`). After a failed next page it stops
 * instead of retrying in a loop, and tries again once the sentinel has left the view and come back,
 * or when the list's own retry calls `fetchNextPage`.
 */
export function useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError = false,
    fetchNextPage,
}: InfiniteList) {
    const { ref, inView } = useInView();
    const blocked = useRef(false);

    useEffect(() => {
        if (!inView) blocked.current = false;
    }, [inView]);

    // Block when a next-page fetch ends in an error. The flag alone is not enough: TanStack Query
    // keeps it true through a retry, so a second failure would not change it.
    const wasFetching = useRef(false);
    useEffect(() => {
        if (!isFetchNextPageError) blocked.current = false;
        else if (wasFetching.current && !isFetchingNextPage) blocked.current = true;
        wasFetching.current = isFetchingNextPage;
    }, [isFetchingNextPage, isFetchNextPageError]);

    useEffect(() => {
        if (inView && hasNextPage && !isFetchingNextPage && !blocked.current) {
            void fetchNextPage();
        }
    }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

    return ref;
}

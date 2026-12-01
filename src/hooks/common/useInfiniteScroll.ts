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

    useEffect(() => {
        if (isFetchNextPageError) blocked.current = true;
    }, [isFetchNextPageError]);

    useEffect(() => {
        if (inView && hasNextPage && !isFetchingNextPage && !blocked.current) {
            void fetchNextPage();
        }
    }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

    return ref;
}

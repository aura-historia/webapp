import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useInfiniteScroll } from "@/hooks/common/useInfiniteScroll.ts";

const view = vi.hoisted(() => ({ inView: false }));
vi.mock("react-intersection-observer", () => ({
    useInView: () => ({ ref: vi.fn(), inView: view.inView }),
}));

type State = {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
};

describe("useInfiniteScroll", () => {
    const fetchNextPage = vi.fn();
    const render = (state: State) =>
        renderHook((props: State) => useInfiniteScroll({ ...props, fetchNextPage }), {
            initialProps: state,
        });
    const idle = { hasNextPage: true, isFetchingNextPage: false, isFetchNextPageError: false };

    beforeEach(() => {
        fetchNextPage.mockClear();
        view.inView = false;
    });

    it("loads the next page when the sentinel comes into view", () => {
        const { rerender } = render(idle);
        expect(fetchNextPage).not.toHaveBeenCalled();

        view.inView = true;
        rerender(idle);

        expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it("does not load past the last page or while a page is loading", () => {
        view.inView = true;
        const { rerender } = render({ ...idle, hasNextPage: false });
        rerender({ ...idle, isFetchingNextPage: true });

        expect(fetchNextPage).not.toHaveBeenCalled();
    });

    it("stops after a failed page and tries again once the sentinel comes back", () => {
        view.inView = true;
        const { rerender } = render({ ...idle, isFetchingNextPage: true });
        rerender({ ...idle, isFetchNextPageError: true });
        rerender({ ...idle, isFetchNextPageError: true });
        expect(fetchNextPage).not.toHaveBeenCalled();

        view.inView = false;
        rerender({ ...idle, isFetchNextPageError: true });
        view.inView = true;
        rerender({ ...idle, isFetchNextPageError: true });

        expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it("stays stopped when the retry after re-entry fails again", () => {
        view.inView = true;
        const { rerender } = render({ ...idle, isFetchingNextPage: true });
        rerender({ ...idle, isFetchNextPageError: true });

        view.inView = false;
        rerender({ ...idle, isFetchNextPageError: true });
        view.inView = true;
        rerender({ ...idle, isFetchNextPageError: true });
        expect(fetchNextPage).toHaveBeenCalledTimes(1);

        // TanStack Query keeps the error flag set while the retry runs and after it fails.
        rerender({ ...idle, isFetchingNextPage: true, isFetchNextPageError: true });
        rerender({ ...idle, isFetchNextPageError: true });
        rerender({ ...idle, isFetchNextPageError: true });

        expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it("loads on again once the list's own retry succeeds, without leaving the view", () => {
        view.inView = true;
        const { rerender } = render({ ...idle, isFetchingNextPage: true });
        rerender({ ...idle, isFetchNextPageError: true });
        expect(fetchNextPage).not.toHaveBeenCalled();

        rerender({ ...idle, isFetchingNextPage: true, isFetchNextPageError: true });
        rerender(idle);

        expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });
});

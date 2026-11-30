import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LoadMoreButton } from "@/components/common/LoadMoreButton.tsx";

describe("LoadMoreButton", () => {
    it("loads the next page while more remain", async () => {
        const user = userEvent.setup();
        const onLoadMore = vi.fn();
        render(
            <LoadMoreButton
                hasNextPage
                isFetchingNextPage={false}
                onLoadMore={onLoadMore}
                label="Load more users"
            />,
        );
        await user.click(screen.getByRole("button", { name: "Load more users" }));
        expect(onLoadMore).toHaveBeenCalledTimes(1);
    });

    it("is pending while the page loads", () => {
        render(
            <LoadMoreButton
                hasNextPage
                isFetchingNextPage
                onLoadMore={vi.fn()}
                label="Load more users"
                pendingLabel="Loading users…"
            />,
        );
        const button = screen.getByRole("button", { name: "Loading users…" });
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute("aria-busy", "true");
    });

    it("renders nothing once every page is loaded", () => {
        const { container } = render(
            <LoadMoreButton
                hasNextPage={false}
                isFetchingNextPage={false}
                onLoadMore={vi.fn()}
                label="Load more users"
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });
});

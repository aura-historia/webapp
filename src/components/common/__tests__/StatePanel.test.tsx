import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Bookmark } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { ErrorState, StatePanel } from "@/components/common/StatePanel.tsx";

describe("StatePanel", () => {
    it("shows an empty state with its icon, headline, copy and actions", () => {
        render(
            <StatePanel icon={Bookmark} title="Nothing saved yet." description="Save objects.">
                <a href="/search">Search objects</a>
            </StatePanel>,
        );

        expect(screen.getByRole("heading", { name: "Nothing saved yet." })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Search objects" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("announces a fixable problem on the neutral disc when asked", () => {
        const { container } = render(
            <StatePanel
                icon={Bookmark}
                alert
                title="Location not found."
                description="Reset it."
            />,
        );

        expect(screen.getByRole("alert")).toHaveTextContent("Location not found.");
        expect(container.querySelector(".bg-oxblood")).toBeNull();
    });
});

describe("ErrorState", () => {
    it("announces the failure and loads again on Try again", async () => {
        const user = userEvent.setup();
        const onRetry = vi.fn();
        render(<ErrorState title="Could not load." description="Try again." onRetry={onRetry} />);

        expect(screen.getByRole("alert")).toHaveTextContent("Could not load.");
        await user.click(screen.getByRole("button", { name: "Erneut versuchen" }));
        expect(onRetry).toHaveBeenCalledTimes(1);
    });
});

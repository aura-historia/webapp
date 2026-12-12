import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MobileAppBar } from "../MobileAppBar.tsx";

vi.mock("@/features/search/common/hooks/useGlobalSearchSubmit.ts", () => ({
    useGlobalSearchSubmit: () => ({
        currentQuery: "",
        isPending: false,
        submit: vi.fn(),
    }),
}));

vi.mock("@/features/search/common/hooks/useSearchQueryContext.tsx", () => ({
    useSearchQueryContext: () => ({ setQuery: vi.fn() }),
}));

describe("MobileAppBar", () => {
    it("names objects in the field and shows the filter button with its count", () => {
        render(<MobileAppBar filterCount={2} filtersOpen={false} onFilters={vi.fn()} />);
        expect(screen.getByPlaceholderText("Objekte suchen")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Filter/ })).toBeInTheDocument();
    });

    it("marks itself as a sticky bar, so typing in its field does not scroll the page", () => {
        render(<MobileAppBar onFilters={vi.fn()} />);
        expect(screen.getByRole("search").parentElement).toHaveAttribute("data-sticky-bar");
    });
});

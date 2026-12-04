import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NavSearchField } from "../NavSearchField.tsx";

const submit = vi.hoisted(() => vi.fn());

vi.mock("@/features/search/common/hooks/useGlobalSearchSubmit.ts", () => ({
    useGlobalSearchSubmit: () => ({
        currentQuery: "",
        isOnShopSearch: false,
        isPending: false,
        submit,
    }),
}));

vi.mock("@/features/search/common/hooks/useSearchQueryContext.tsx", () => ({
    useSearchQueryContext: () => ({ setQuery: vi.fn() }),
}));

describe("NavSearchField", () => {
    it.each(["compact", "bar", "menu"] as const)(
        "releases focus after submitting a query (%s)",
        (variant) => {
            render(<NavSearchField variant={variant} />);
            const input = screen.getByRole("searchbox");
            input.focus();
            fireEvent.change(input, { target: { value: " clock " } });
            fireEvent.submit(input.closest("form") as HTMLFormElement);

            expect(submit).toHaveBeenCalledWith("clock", "products");
            expect(input).not.toHaveFocus();
        },
    );
});

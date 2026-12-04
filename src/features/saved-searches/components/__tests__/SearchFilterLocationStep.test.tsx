import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchFilterLocationStep } from "../SearchFilterLocationStep.tsx";
import { renderWithRouter } from "@/test/utils.tsx";
import type { SearchOrigin } from "@/features/search/products/hooks/useSearchOrigin.ts";

vi.mock("@/features/search/products/components/filters/LocationFilter.tsx", () => ({
    ModeSwitch: () => <button type="button">mode-switch</button>,
    RegionPlaces: () => <div data-testid="region-places" />,
    DistanceControls: () => <button type="button">distance-controls</button>,
    useDefaultSearchRadius: () => ({ amount: 50, unit: "KILOMETERS" }),
}));
vi.mock("@/features/search/products/components/filters/LocationInfo.tsx", () => ({
    LocationInfo: () => <button type="button">location-info</button>,
}));

const NO_ORIGIN: SearchOrigin = { status: "none" };

async function renderStep(props: Partial<Parameters<typeof SearchFilterLocationStep>[0]> = {}) {
    const onChange = vi.fn();
    await act(() =>
        renderWithRouter(
            <SearchFilterLocationStep
                location={undefined}
                onChange={onChange}
                origin={NO_ORIGIN}
                {...props}
            />,
        ),
    );
    return onChange;
}

describe("SearchFilterLocationStep", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("keeps the controls usable by default", async () => {
        await renderStep();
        const controls = screen.getByRole("button", { name: "mode-switch" }).parentElement
            ?.parentElement as HTMLElement;
        expect(controls).not.toHaveAttribute("inert");
        expect(controls).not.toHaveAttribute("aria-disabled");
    });

    it("makes the controls inert but leaves the location info usable when disabled", async () => {
        await renderStep({ disabled: true });
        const controls = screen.getByRole("button", { name: "mode-switch" }).parentElement
            ?.parentElement as HTMLElement;
        expect(controls).toHaveAttribute("inert");
        expect(controls).toHaveAttribute("aria-disabled", "true");
        expect(controls).toHaveClass("opacity-45");
        expect(controls).not.toContainElement(
            screen.getByRole("button", { name: "location-info" }),
        );
    });

    it("offers to remove a location the app cannot show", async () => {
        const user = userEvent.setup();
        const onChange = await renderStep({ location: { kind: "UNSUPPORTED" } });
        await user.click(screen.getByRole("button", { name: /entfernen/i }));
        expect(onChange).toHaveBeenCalledWith(undefined);
    });

    it("does not offer removing it when disabled", async () => {
        await renderStep({ location: { kind: "UNSUPPORTED" }, disabled: true });
        expect(screen.queryByRole("button", { name: /entfernen/i })).toBeNull();
    });
});

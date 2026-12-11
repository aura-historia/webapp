import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/utils.tsx";
import { CoverageEstimateInfo } from "../CoverageEstimateInfo.tsx";

const ORIGINAL_TZ = process.env.TZ;
const GERMANY = { country: "Deutschland", estimatedAt: new Date("2026-12-10T09:00:00Z") };

describe("CoverageEstimateInfo", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        process.env.TZ = ORIGINAL_TZ;
    });

    it("opens the explainer as a popover from 768px and returns focus when closed", async () => {
        stubMatchMedia(() => true);
        render(<CoverageEstimateInfo layout="legend" />);

        const trigger = screen.getByRole("button", { name: "So schätzen wir" });
        expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
        expect(trigger).toHaveAttribute("aria-expanded", "false");
        await userEvent.click(trigger);

        const dialog = screen.getByRole("dialog", { name: "So schätzen wir." });
        expect(trigger).toHaveAttribute("aria-expanded", "true");
        expect(
            within(dialog)
                .getAllByRole("term")
                .map((term) => term.textContent),
        ).toEqual(["Erfasste Händler", "Infrage kommende Händler", "Die Schätzung", "Der Anteil"]);
        expect(
            within(dialog).getByText(/Es ist eine Schätzung, keine Vollerhebung\./),
        ).toBeInTheDocument();
        // From the map no single country is in view, so the note gives no date.
        expect(within(dialog).getByTestId("coverage-estimate-note")).toHaveTextContent(
            /^Wir überarbeiten jede Schätzung, während unsere Recherche weitergeht\.$/,
        );

        await userEvent.click(within(dialog).getByRole("button", { name: "Schließen" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it("closes on Escape", async () => {
        stubMatchMedia(() => true);
        render(<CoverageEstimateInfo layout="legend" />);

        const trigger = screen.getByRole("button", { name: "So schätzen wir" });
        await userEvent.click(trigger);
        expect(screen.getByRole("dialog")).toBeInTheDocument();

        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it("dates a country's estimate by its month, in UTC", async () => {
        // A zone east of UTC, where the last minute of November is already December.
        process.env.TZ = "Pacific/Kiritimati";
        expect(new Date("2026-11-30T23:59:00Z").getDate()).toBe(1);
        stubMatchMedia(() => true);
        render(
            <CoverageEstimateInfo
                layout="inline"
                estimate={{ ...GERMANY, estimatedAt: new Date("2026-11-30T23:59:00Z") }}
            />,
        );

        await userEvent.click(screen.getByRole("button", { name: "So schätzen wir" }));
        expect(screen.getByTestId("coverage-estimate-note")).toHaveTextContent(
            "Deutschland: geschätzt im November 2026.",
        );
    });

    it("opens a bottom sheet on phones", async () => {
        stubMatchMedia(() => false);
        render(<CoverageEstimateInfo layout="inline" estimate={GERMANY} />);

        await userEvent.click(screen.getByRole("button", { name: "So schätzen wir" }));
        const sheet = await screen.findByRole("dialog", { name: "So schätzen wir." });
        expect(within(sheet).getAllByRole("term")).toHaveLength(4);
        expect(within(sheet).getByTestId("coverage-estimate-note")).toHaveTextContent(
            "Deutschland: geschätzt im Dezember 2026.",
        );
        expect(
            within(sheet).getByText(
                "Wir überarbeiten jede Schätzung, während unsere Recherche weitergeht.",
            ),
        ).toBeInTheDocument();
    });

    it("renders only the button until it is opened", () => {
        stubMatchMedia(() => true);
        render(<CoverageEstimateInfo layout="legend" />);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.queryByText("Erfasste Händler")).not.toBeInTheDocument();
    });
});

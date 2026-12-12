import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreate = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());
const wizardProps = vi.hoisted(() => ({
    current: undefined as Record<string, unknown> | undefined,
}));

vi.mock("@/features/saved-searches/api/useCreateUserSearchFilter.ts", () => ({
    useCreateUserSearchFilter: () => ({ mutate: mockCreate, isPending: false }),
}));

vi.mock("@/features/saved-searches/components/SearchFilterPreviewResults.tsx", () => ({
    SearchFilterPreviewResults: ({ search }: { search: { queryTerms?: string[] } }) => (
        <div data-testid="preview">{search.queryTerms?.join(",")}</div>
    ),
}));

vi.mock("@/features/saved-searches/components/CreateSearchFilterWizard.tsx", () => ({
    CreateSearchFilterWizard: (props: Record<string, unknown>) => {
        wizardProps.current = props;
        return props.open ? <div role="dialog">wizard</div> : null;
    },
}));

vi.mock("sonner", () => ({ toast: { success: mockToastSuccess, error: vi.fn() } }));

import { SearchFilterStep } from "../SearchFilterStep";
import { renderWithRouter } from "@/test/utils";

async function renderStep(onDone = vi.fn()) {
    await act(async () => {
        renderWithRouter(<SearchFilterStep onDone={onDone} />);
    });
    return onDone;
}

async function addTerm(user: ReturnType<typeof userEvent.setup>, term: string) {
    await user.type(screen.getByPlaceholderText("Suchbegriff eingeben und Enter drücken"), term);
    await user.keyboard("{Enter}");
}

describe("SearchFilterStep", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        wizardProps.current = undefined;
    });

    it("shows step 3 of 5 with the skip actions", async () => {
        await renderStep();

        expect(screen.getByRole("list", { name: "Registrierung, Schritt 3 von 5" })).toBeVisible();
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Erstellen Sie Ihren ersten Suchauftrag.",
        );
        expect(screen.getByRole("button", { name: "Alle überspringen" })).toBeVisible();
        expect(screen.getByRole("button", { name: "Vorerst überspringen" })).toBeVisible();
    });

    it("names the filter after the first term until the name is edited", async () => {
        const user = userEvent.setup();
        await renderStep();
        const name = screen.getByRole("textbox", { name: "Name des Suchauftrags" });

        await addTerm(user, "Art Deco bronze");
        expect(name).toHaveValue("Art Deco bronze");
        expect(screen.getByTestId("preview")).toHaveTextContent("Art Deco bronze");

        await user.clear(name);
        await user.type(name, "Bronzen");
        await addTerm(user, "Chiparus");
        expect(name).toHaveValue("Bronzen");
    });

    it("keeps password managers from filling the filter name (#1492)", async () => {
        await renderStep();
        const name = screen.getByRole("textbox", { name: "Name des Suchauftrags" });
        expect(name).toHaveAttribute("name", "searchFilterName");
        expect(name).toHaveAttribute("autocomplete", "off");
        expect(name).toHaveAttribute("data-1p-ignore");
        expect(name).toHaveAttribute("data-lpignore", "true");
    });

    it("asks for a search term before saving", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByRole("button", { name: "Suchauftrag erstellen" }));

        expect(
            await screen.findByText("Bitte geben Sie mindestens einen Suchbegriff ein."),
        ).toBeVisible();
        expect(mockCreate).not.toHaveBeenCalled();
    });

    it("creates the filter with email notifications and moves on", async () => {
        const user = userEvent.setup();
        mockCreate.mockImplementation((_data, options) => options.onSuccess());
        const onDone = await renderStep();

        await addTerm(user, "Chiparus");
        await user.click(screen.getByRole("button", { name: "Suchauftrag erstellen" }));

        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(mockCreate).toHaveBeenCalledWith(
            {
                name: "Chiparus",
                notifications: true,
                search: { q: "Chiparus", queryTerms: ["Chiparus"], currency: "EUR" },
            },
            expect.anything(),
        );
        expect(mockToastSuccess).toHaveBeenCalledWith("Suchauftrag erfolgreich gespeichert!");
    });

    it("saves without notifications when they are switched off", async () => {
        const user = userEvent.setup();
        await renderStep();

        await addTerm(user, "Chiparus");
        await user.click(
            screen.getByRole("checkbox", { name: /Per E-Mail über neue Treffer informieren/ }),
        );
        await user.click(screen.getByRole("button", { name: "Suchauftrag erstellen" }));

        await waitFor(() => expect(mockCreate).toHaveBeenCalled());
        expect(mockCreate.mock.calls[0][0]).toMatchObject({ notifications: false });
    });

    it("keeps the values and shows the error when saving fails", async () => {
        const user = userEvent.setup();
        mockCreate.mockImplementation((_data, options) =>
            options.onError(new Error("Limit erreicht")),
        );
        const onDone = await renderStep();

        await addTerm(user, "Chiparus");
        await user.click(screen.getByRole("button", { name: "Suchauftrag erstellen" }));

        expect(await screen.findByText("Limit erreicht")).toBeVisible();
        expect(onDone).not.toHaveBeenCalled();
    });

    it("opens the full wizard at step 2 with the typed values", async () => {
        const user = userEvent.setup();
        const onDone = await renderStep();

        await addTerm(user, "Chiparus");
        await user.click(
            screen.getByRole("button", { name: "Preis, Standort und mehr hinzufügen" }),
        );

        expect(await screen.findByRole("dialog")).toBeVisible();
        expect(wizardProps.current).toMatchObject({
            open: true,
            mode: "create",
            initialStep: 2,
            initialValues: { name: "Chiparus", queryTerms: ["Chiparus"] },
            onSaved: onDone,
        });
    });

    it("skips to the next step", async () => {
        const user = userEvent.setup();
        const onDone = await renderStep();

        await user.click(screen.getByRole("button", { name: "Vorerst überspringen" }));

        expect(onDone).toHaveBeenCalled();
        expect(mockCreate).not.toHaveBeenCalled();
    });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PartyLocationData } from "@/client";
import testI18n from "@/i18n/i18nForTests";
import { PartyLocationWorkspace } from "../PartyLocationWorkspace.tsx";

const api = vi.hoisted(() => ({
    list: vi.fn(),
    create: vi.fn(),
    correct: vi.fn(),
    lifecycle: vi.fn(),
    suggest: vi.fn(),
}));
vi.mock("@/client", () => ({
    listPartyLocations: api.list,
    createPartyLocation: api.create,
    correctPartyLocation: api.correct,
    setPartyLocationLifecycle: api.lifecycle,
    suggestAddresses: api.suggest,
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({ children }: { children: ReactNode }) => <a href="/privacy">{children}</a>,
}));

const t = (key: string) => testI18n.t(key);
const scope = { viewerCacheKey: "user-1", partyId: "pty_1" };
const dto = (patch: Partial<PartyLocationData> = {}): PartyLocationData => ({
    id: "ploc_1",
    partyId: "pty_1",
    label: "Showroom",
    roles: ["BUSINESS_PREMISES"],
    geography: { referenceRelease: "iso-codes-4.20.1", country: "DE" },
    lifecycle: "ACTIVE",
    revision: 3,
    inputRevision: 1,
    ...patch,
});
const ok = (data: unknown, status = 200) => ({ data, response: { status } });
const failure = (status: number) => ({ error: {}, response: { status } });
/** A request whose response was lost: the backend may or may not have committed it. */
const lost = () => ({ error: {}, response: undefined });
/** Serves these locations from now on, as the backend would after a change. */
const serve = (...items: PartyLocationData[]) => api.list.mockResolvedValue(ok({ items }));

function renderWorkspace(props: { readonly showLocationIds?: boolean } = {}) {
    const client = new QueryClient();
    render(
        <QueryClientProvider client={client}>
            <PartyLocationWorkspace scope={scope} {...props} />
        </QueryClientProvider>,
    );
}

/** The value of one card row, found by its label. */
function rowValue(card: HTMLElement, label: string) {
    return within(card).getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
}

function card(label: string) {
    const heading = screen.getByRole("heading", { name: label });
    const article = heading.closest("article");
    if (!article) throw new Error(`No card for ${label}`);
    return article;
}

async function renderLoaded() {
    renderWorkspace();
    return screen.findByRole("heading", { name: "Showroom" });
}

describe("PartyLocationWorkspace", () => {
    beforeEach(() => {
        // Resets one-time implementations too, so a failing test cannot leak them into the next.
        vi.resetAllMocks();
        serve(dto());
        api.suggest.mockResolvedValue(failure(503));
    });

    it("hides locations when the viewer is not authorized", async () => {
        api.list.mockResolvedValue(failure(403));
        renderWorkspace();

        expect(await screen.findByText(t("partyLocations.errors.forbidden"))).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Showroom" })).toBeNull();
    });

    it("retires and restores only after confirmation, at the shown revision", async () => {
        const respond = (patch: Partial<PartyLocationData>) => async () => {
            serve(dto(patch));
            return ok(dto(patch));
        };
        api.lifecycle
            .mockImplementationOnce(respond({ lifecycle: "RETIRED", revision: 4 }))
            .mockImplementationOnce(respond({ lifecycle: "ACTIVE", revision: 5 }));
        await renderLoaded();
        expect(screen.getByText(t("partyLocations.card.public.ACTIVE"))).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.retire") }));
        expect(screen.getByText(t("partyLocations.consequences.retire"))).toBeInTheDocument();
        expect(api.lifecycle).not.toHaveBeenCalled();
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.actions.confirmRetire") }),
        );

        await screen.findByText(t("partyLocations.card.public.RETIRED"));
        expect(api.lifecycle.mock.calls[0][0]).toMatchObject({
            path: { party_id: "pty_1", location_id: "ploc_1" },
            body: { expectedRevision: 3, lifecycle: "RETIRED" },
        });
        expect(screen.queryByRole("button", { name: t("partyLocations.actions.correct") })).toBe(
            null,
        );
        // Focus moves to the action that replaced the retire button, not to the document body.
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: t("partyLocations.actions.restore") }),
            ).toHaveFocus(),
        );

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.restore") }));
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.actions.confirmRestore") }),
        );
        await screen.findByText(t("partyLocations.card.public.ACTIVE"));
        expect(api.lifecycle.mock.calls[1][0].body).toEqual({
            expectedRevision: 4,
            lifecycle: "ACTIVE",
        });
    });

    it("relocates to a new identity only after confirmation", async () => {
        const created = dto({ id: "ploc_2", label: "New showroom", revision: 1 });
        api.create.mockImplementationOnce(async () => {
            serve(dto({ lifecycle: "RETIRED", revision: 4 }), created);
            return ok(created, 201);
        });
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.relocate") }));
        expect(screen.getByText(t("partyLocations.consequences.relocate"))).toBeInTheDocument();
        expect(
            screen.getByText(t("geography.disclosure.publicPartyLocation"), { exact: false }),
        ).toBeInTheDocument();
        const label = screen.getByLabelText(t("partyLocations.fields.label"));
        expect(label).toHaveValue("Showroom");
        // A relocation starts from an empty address, searched as the user types.
        expect(
            screen.getByRole("radio", { name: t("partyLocations.locateBy.address") }),
        ).toBeChecked();
        expect(screen.getByLabelText(t("partyLocations.fields.addressText"))).toHaveValue("");
        fireEvent.change(label, { target: { value: "New showroom" } });
        fireEvent.change(screen.getByLabelText(t("partyLocations.fields.addressText")), {
            target: { value: "Rue 1" },
        });
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.relocate.submit") }),
        );

        const confirm = await screen.findByRole("button", {
            name: t("partyLocations.actions.confirmRelocate"),
        });
        expect(api.create).not.toHaveBeenCalled();
        fireEvent.click(confirm);

        await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
        const request = api.create.mock.calls[0][0];
        expect(request.body).toEqual({
            label: "New showroom",
            roles: ["BUSINESS_PREMISES"],
            geography: { referenceRelease: "iso-codes-4.20.1", addressText: "Rue 1" },
            relocates: { id: "ploc_1", revision: 3 },
        });
        expect(request).not.toHaveProperty("headers");
        expect(await screen.findByRole("heading", { name: "New showroom" })).toBeInTheDocument();
        // The previous location stays listed, retired, next to the new one.
        expect(
            await screen.findByText(t("partyLocations.card.public.RETIRED")),
        ).toBeInTheDocument();
    });

    it("keeps the draft after an unknown create outcome and resubmits only after a refresh", async () => {
        const depot = dto({ id: "ploc_2", label: "Depot", revision: 1 });
        api.create
            .mockImplementationOnce(async () => {
                // The create was committed, but its response never arrived.
                serve(dto(), depot);
                return lost();
            })
            .mockResolvedValueOnce(ok(dto({ id: "ploc_3", label: "Depot", revision: 1 }), 201));
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.create") }));
        const label = screen.getByLabelText(t("partyLocations.fields.label"));
        fireEvent.change(label, { target: { value: "Depot" } });
        const submitButton = screen.getByRole("button", {
            name: t("partyLocations.editor.create.submit"),
        });
        fireEvent.click(submitButton);

        expect(
            await screen.findByText(t("partyLocations.errors.createIndefinite")),
        ).toBeInTheDocument();
        expect(
            await screen.findByText(t("partyLocations.editor.reconciliation.refreshed")),
        ).toBeInTheDocument();
        const refreshed = screen.getByRole("list", {
            name: t("partyLocations.editor.reconciliation.activeLocations"),
        });
        expect(refreshed).toHaveTextContent("Depot");
        expect(label).toHaveValue("Depot");
        expect(api.create).toHaveBeenCalledTimes(1);

        // Another create is a deliberate choice and yields a separate location.
        await waitFor(() => expect(submitButton).toBeEnabled());
        fireEvent.click(submitButton);
        await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
        expect(api.create.mock.calls[1][0]).not.toHaveProperty("headers");
    });

    it("blocks another create while the refresh after an unknown outcome fails", async () => {
        api.create.mockImplementationOnce(async () => {
            api.list.mockResolvedValue(failure(500));
            return lost();
        });
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.create") }));
        fireEvent.change(screen.getByLabelText(t("partyLocations.fields.label")), {
            target: { value: "Depot" },
        });
        const submitButton = screen.getByRole("button", {
            name: t("partyLocations.editor.create.submit"),
        });
        fireEvent.click(submitButton);

        expect(
            await screen.findByText(t("partyLocations.editor.reconciliation.failed")),
        ).toBeInTheDocument();
        expect(submitButton).toBeDisabled();

        serve(dto());
        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.refresh") }));
        expect(
            await screen.findByText(t("partyLocations.editor.reconciliation.refreshed")),
        ).toBeInTheDocument();
        expect(submitButton).toBeEnabled();
        expect(api.create).toHaveBeenCalledTimes(1);
    });

    it("keeps the relocation draft and does not resubmit after a stale-relocation conflict", async () => {
        const replacement = dto({ id: "ploc_2", label: "New showroom", revision: 1 });
        // The same relocation was already committed elsewhere at the expected revision.
        api.create.mockImplementationOnce(async () => {
            serve(dto({ lifecycle: "RETIRED", revision: 4 }), replacement);
            return failure(409);
        });
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.relocate") }));
        const label = screen.getByLabelText(t("partyLocations.fields.label"));
        fireEvent.change(label, { target: { value: "New showroom" } });
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.relocate.submit") }),
        );
        fireEvent.click(
            await screen.findByRole("button", {
                name: t("partyLocations.actions.confirmRelocate"),
            }),
        );

        expect(
            await screen.findByText(t("partyLocations.editor.staleInactive")),
        ).toBeInTheDocument();
        expect(label).toHaveValue("New showroom");
        expect(
            screen.getByRole("button", { name: t("partyLocations.editor.relocate.submit") }),
        ).toBeDisabled();
        expect(api.create).toHaveBeenCalledTimes(1);
        expect(api.create.mock.calls[0][0].body.relocates).toEqual({ id: "ploc_1", revision: 3 });
    });

    it("keeps the draft after a conflict and applies only its changes to the latest revision", async () => {
        // Another manager added a role before this correction reached the backend.
        api.correct
            .mockImplementationOnce(async () => {
                serve(dto({ revision: 5, roles: ["BUSINESS_PREMISES", "WAREHOUSE"] }));
                return failure(409);
            })
            .mockResolvedValueOnce(ok(dto({ label: "Renamed", revision: 6 })));
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.correct") }));
        const label = screen.getByLabelText(t("partyLocations.fields.label"));
        fireEvent.change(label, { target: { value: "Renamed" } });
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        );

        expect(
            await screen.findByText(t("partyLocations.editor.stale.correct")),
        ).toBeInTheDocument();
        expect(label).toHaveValue("Renamed");
        expect(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        ).toBeDisabled();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.editor.keepDraft") }));
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        );

        await waitFor(() => expect(api.correct).toHaveBeenCalledTimes(2));
        expect(api.correct.mock.calls[0][0].body).toEqual({
            expectedRevision: 3,
            correction: "SAME_SITE",
            label: "Renamed",
        });
        // The concurrently added role is not reverted by the kept draft.
        expect(api.correct.mock.calls[1][0].body).toEqual({
            expectedRevision: 5,
            correction: "SAME_SITE",
            label: "Renamed",
        });
    });

    it("discards the draft after a conflict and restarts from the latest revision", async () => {
        api.correct.mockImplementationOnce(async () => {
            serve(dto({ label: "Gallery", revision: 5 }));
            return failure(409);
        });
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.correct") }));
        const label = screen.getByLabelText(t("partyLocations.fields.label"));
        fireEvent.change(label, { target: { value: "Renamed" } });
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        );

        fireEvent.click(
            await screen.findByRole("button", { name: t("partyLocations.editor.discardDraft") }),
        );

        expect(label).toHaveValue("Gallery");
        expect(screen.queryByText(t("partyLocations.editor.stale.correct"))).toBeNull();
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        );
        // The latest version is the new baseline, so an untouched draft has nothing to send.
        expect(await screen.findByText(t("partyLocations.editor.noChanges"))).toBeInTheDocument();
        expect(api.correct).toHaveBeenCalledTimes(1);
    });

    it("blocks a kept draft once the location is no longer active", async () => {
        api.correct.mockImplementationOnce(async () => {
            serve(dto({ lifecycle: "RETIRED", revision: 4 }));
            return failure(409);
        });
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.correct") }));
        fireEvent.change(screen.getByLabelText(t("partyLocations.fields.label")), {
            target: { value: "Renamed" },
        });
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        );

        expect(
            await screen.findByText(t("partyLocations.editor.staleInactive")),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: t("partyLocations.editor.keepDraft") }),
        ).toBeNull();
        expect(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        ).toBeDisabled();
    });

    it("refetches the location instead of retrying a conflicting lifecycle change", async () => {
        api.lifecycle.mockImplementationOnce(async () => {
            serve(dto({ label: "Gallery", revision: 4 }));
            return failure(409);
        });
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.retire") }));
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.actions.confirmRetire") }),
        );

        expect(await screen.findByText(t("partyLocations.errors.conflict"))).toBeInTheDocument();
        expect(await screen.findByRole("heading", { name: "Gallery" })).toBeInTheDocument();
        expect(api.lifecycle).toHaveBeenCalledTimes(1);
        expect(screen.getByText(t("partyLocations.card.public.ACTIVE"))).toBeInTheDocument();
    });

    it("does not send a correction without changes", async () => {
        await renderLoaded();

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.correct") }));
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.editor.correct.submit") }),
        );

        expect(await screen.findByText(t("partyLocations.editor.noChanges"))).toBeInTheDocument();
        expect(api.correct).not.toHaveBeenCalled();
    });

    describe("cards", () => {
        it("says a location is located by its address and leaves out an unrecorded region", async () => {
            serve(
                dto({
                    geography: {
                        referenceRelease: "iso-codes-4.20.1",
                        addressText: "Maximilianstraße 1\n80539 München",
                    },
                }),
            );
            await renderLoaded();

            const showroom = card("Showroom");
            expect(rowValue(showroom, t("partyLocations.card.locatedBy"))).toBe(
                t("partyLocations.card.byAddress"),
            );
            expect(within(showroom).queryByText(t("partyLocations.card.countryRegion"))).toBeNull();
            expect(within(showroom).getByText(/Maximilianstraße 1/)).toBeInTheDocument();
        });

        it("says a location is located by its coordinates with the point", async () => {
            serve(
                dto({
                    geography: undefined,
                    position: {
                        latitudeDegrees: 48.1394,
                        longitudeDegrees: 11.5843,
                        precision: "PREMISES",
                        accuracyMetres: 25,
                    },
                }),
            );
            await renderLoaded();

            const locatedBy = rowValue(card("Showroom"), t("partyLocations.card.locatedBy"));
            expect(locatedBy).toMatch(/^Koordinaten · /);
            expect(locatedBy).toContain(`${t("partyLocations.precisions.PREMISES")}, ±25 m`);
        });

        it("shows a stored country and marks a location without address or point", async () => {
            await renderLoaded();

            const showroom = card("Showroom");
            expect(rowValue(showroom, t("partyLocations.card.locatedBy"))).toBe(
                t("partyLocations.fields.notAsserted"),
            );
            expect(rowValue(showroom, t("partyLocations.card.countryRegion"))).toBe("Deutschland");
        });

        it("hides the location ID unless asked to show it", async () => {
            await renderLoaded();

            expect(screen.queryByText(t("partyLocations.fields.locationId"))).toBeNull();
            expect(screen.queryByText("ploc_1")).toBeNull();
        });

        it("shows the location ID when asked to", async () => {
            renderWorkspace({ showLocationIds: true });
            await screen.findByRole("heading", { name: "Showroom" });

            expect(rowValue(card("Showroom"), t("partyLocations.fields.locationId"))).toBe(
                "ploc_1",
            );
        });
    });

    describe("locating a new location", () => {
        const PICKED = "Maximilianstraße 1, 80539 München";

        beforeEach(() => {
            api.suggest.mockResolvedValue(
                ok({
                    suggestions: [{ placeId: "place-1", label: PICKED, kind: "ADDRESS" }],
                    attribution: { provider: "Esri", attributionUrl: "https://www.esri.com" },
                }),
            );
            api.create.mockImplementation(async () => {
                const created = dto({ id: "ploc_2", label: "Gallery", revision: 1 });
                serve(dto(), created);
                return ok(created, 201);
            });
        });

        async function openCreateAndPick() {
            await renderLoaded();
            fireEvent.click(
                screen.getByRole("button", { name: t("partyLocations.actions.create") }),
            );
            fireEvent.change(screen.getByLabelText(t("partyLocations.fields.label")), {
                target: { value: "Gallery" },
            });
            const address = screen.getByRole("combobox", {
                name: t("partyLocations.fields.addressText"),
            });
            fireEvent.focus(address);
            fireEvent.change(address, { target: { value: "Maximilian" } });
            // Suggestions are requested after the debounce.
            fireEvent.click(
                await screen.findByRole(
                    "option",
                    { name: /Maximilianstraße 1/ },
                    { timeout: 2000 },
                ),
            );
            expect(address).toHaveValue(PICKED);
            expect(api.suggest.mock.calls.at(-1)?.[0].body).toEqual({
                query: "Maximilian",
                language: "de",
            });
        }

        it("sends the picked suggestion's place ID with the address", async () => {
            await openCreateAndPick();

            fireEvent.click(
                screen.getByRole("button", { name: t("partyLocations.editor.create.submit") }),
            );

            await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
            expect(api.create.mock.calls[0][0].body).toEqual({
                label: "Gallery",
                roles: [],
                geography: { referenceRelease: "iso-codes-4.20.1", addressText: PICKED },
                placeId: "place-1",
            });
        });

        it("sends only the position after switching to coordinates", async () => {
            const user = userEvent.setup();
            await openCreateAndPick();

            fireEvent.click(
                screen.getByRole("radio", { name: t("partyLocations.locateBy.coordinates") }),
            );
            expect(
                screen.queryByRole("combobox", { name: t("partyLocations.fields.addressText") }),
            ).toBeNull();
            fireEvent.change(screen.getByLabelText(t("partyLocations.fields.latitude")), {
                target: { value: "48,1394" },
            });
            fireEvent.change(screen.getByLabelText(t("partyLocations.fields.longitude")), {
                target: { value: "11.5843" },
            });
            await user.click(screen.getByLabelText(t("partyLocations.fields.precision")));
            await user.click(
                await screen.findByRole("option", {
                    name: t("partyLocations.precisions.PREMISES"),
                }),
            );
            fireEvent.click(
                screen.getByRole("button", { name: t("partyLocations.editor.create.submit") }),
            );

            await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
            const body = api.create.mock.calls[0][0].body;
            expect(body).toEqual({
                label: "Gallery",
                roles: [],
                position: {
                    latitudeDegrees: 48.1394,
                    longitudeDegrees: 11.5843,
                    precision: "PREMISES",
                },
            });
            expect(body).not.toHaveProperty("geography");
            expect(body).not.toHaveProperty("placeId");
        });
    });
});

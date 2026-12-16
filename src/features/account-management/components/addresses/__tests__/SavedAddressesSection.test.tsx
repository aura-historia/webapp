import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserAddress as UserAddressDto } from "@/client";
import testI18n from "@/i18n/i18nForTests";
import { SavedAddressesSection } from "../SavedAddressesSection.tsx";

const api = vi.hoisted(() => ({
    list: vi.fn(),
    create: vi.fn(),
    get: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    suggest: vi.fn(),
    getDestination: vi.fn(),
    setDestination: vi.fn(),
}));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));
vi.mock("@/client", () => ({
    suggestAddresses: api.suggest,
    listUserAddresses: api.list,
    createUserAddress: api.create,
    getUserAddress: api.get,
    updateUserAddress: api.update,
    deleteUserAddress: api.remove,
    getBrowsingDestination: api.getDestination,
    setBrowsingDestination: api.setDestination,
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({ children }: { children: ReactNode }) => <a href="/login">{children}</a>,
}));
vi.mock("@/features/authentication/hooks/useResolvedAuth.ts", () => ({
    useResolvedAuth: () => ({ user: { userId: "user-1", username: "user" }, isLoading: false }),
}));

const t = (key: string, options: Record<string, unknown> = {}) => testI18n.t(key, options);
const RELEASE = "iso-codes-4.20.1";
const dto = (patch: Partial<UserAddressDto> = {}): UserAddressDto => ({
    addressId: "uaddr_1",
    label: "Home",
    geography: {
        referenceRelease: RELEASE,
        addressText: "Torstraße 12\n10119 Berlin",
        country: "DE",
    },
    inputRevision: 1,
    version: 3,
    preferred: true,
    resolution: {
        status: "ACCEPTED",
        derived: { geography: { referenceRelease: RELEASE, country: "DE", subdivision: "DE-BE" } },
        attribution: {
            provider: "Amazon Location Service",
            attributionUrl: "https://example.com/attr",
        },
    },
    ...patch,
});
const ok = (data: unknown, status = 200) => ({ data, response: { status } });
const failure = (status?: number) => ({
    error: {},
    response: status === undefined ? undefined : { status },
});
const serve = (...items: UserAddressDto[]) => api.list.mockResolvedValue(ok({ items }));
const ATTRIBUTION = {
    provider: "Amazon Location Service",
    attributionUrl: "https://example.com/attr",
};
const suggest = (...suggestions: { placeId: string; label: string; kind: string }[]) =>
    api.suggest.mockResolvedValue(ok({ suggestions, attribution: ATTRIBUTION }));
const FULL = {
    placeId: "pl_full",
    label: "Torstraße 12, 10119 Berlin, Deutschland",
    kind: "ADDRESS",
};
const STREET = {
    placeId: "pl_street",
    label: "Torstraße, 10119 Berlin, Deutschland",
    kind: "STREET",
};

function renderSection() {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <SavedAddressesSection />
        </QueryClientProvider>,
    );
}

describe("SavedAddressesSection", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        suggest();
        api.getDestination.mockResolvedValue(
            ok({ version: 4, destination: { kind: "ADDRESS", addressId: "uaddr_1" } }),
        );
        serve(
            dto(),
            dto({
                addressId: "uaddr_2",
                label: "Storage unit",
                geography: { referenceRelease: RELEASE, addressText: "Unit 4, Mill Lane" },
                preferred: false,
                resolution: { status: "AMBIGUOUS" },
            }),
        );
    });

    it("shows entered text, the user's details and derived location separately", async () => {
        renderSection();
        const home = (await screen.findByRole("heading", { name: "Home" })).closest("li");
        if (!home) throw new Error("row missing");
        const row = within(home);

        expect(
            await row.findByRole("switch", { name: t("account.addresses.searchLocationSwitch") }),
        ).toBeChecked();
        expect(row.getByText(/Torstraße 12/)).toBeInTheDocument();
        expect(row.getByText(t("account.addresses.yourDetails"))).toBeInTheDocument();
        expect(row.getByText(t("account.addresses.location"))).toBeInTheDocument();
        expect(row.getByText(/DE-BE/)).toBeInTheDocument();
        // The terms link the geodata attribution (AWS Service Terms §82.10); no credit here.
        expect(row.queryByText(/Amazon Location Service/)).toBeNull();

        const storage = within(
            screen.getByRole("heading", { name: "Storage unit" }).closest("li") as HTMLElement,
        );
        expect(storage.getByText(t("account.addresses.notLocated.label"))).toBeInTheDocument();
        expect(storage.getByText(t("account.addresses.notLocated.hint"))).toBeInTheDocument();
        // No provider values without an accepted resolution.
        expect(storage.queryByRole("link")).toBeNull();
        expect(storage.queryByText(t("account.addresses.yourDetails"))).toBeNull();
        expect(storage.getByRole("switch")).not.toBeChecked();
    });

    it("shows no location line while the lookup is still running", async () => {
        serve(dto({ resolution: { status: "PENDING" } }));
        renderSection();
        const home = (await screen.findByRole("heading", { name: "Home" })).closest("li");
        if (!home) throw new Error("row missing");
        expect(within(home).queryByText(t("account.addresses.location"))).toBeNull();
        expect(within(home).queryByText(t("account.addresses.notLocated.label"))).toBeNull();
    });

    async function openAddDialog() {
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(screen.getByRole("button", { name: t("account.addresses.add") }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(
            within(dialog).getByLabelText(t("account.addresses.editor.fields.label")),
            {
                target: { value: "Gallery" },
            },
        );
        return dialog;
    }

    it("suggests addresses while typing and sends the picked place", async () => {
        suggest(FULL, STREET);
        api.create.mockResolvedValue(ok(dto({ addressId: "uaddr_new" }), 201));
        const dialog = await openAddDialog();
        const field = within(dialog).getByRole("combobox", {
            name: t("account.addresses.editor.fields.address"),
        });
        fireEvent.focus(field);
        fireEvent.change(field, { target: { value: "Torstr" } });

        const option = await within(dialog).findByRole("option", { name: /Torstraße 12/ });
        expect(api.suggest).toHaveBeenCalledWith(
            expect.objectContaining({
                body: { query: "Torstr", language: "de" },
                cache: "no-store",
                signal: expect.any(AbortSignal),
            }),
        );
        // The privacy disclosure names the service; no credit link with the suggestions.
        expect(within(dialog).queryByRole("link", { name: "Amazon Location Service" })).toBeNull();
        expect(
            within(dialog).getByText(t("account.addresses.search.kinds.STREET")),
        ).toBeInTheDocument();

        fireEvent.click(option);
        expect(field).toHaveValue(FULL.label);
        expect(within(dialog).getByText(t("account.addresses.search.picked"))).toBeInTheDocument();

        fireEvent.click(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.save") }),
        );
        await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
        expect(api.create).toHaveBeenCalledWith(
            expect.objectContaining({
                body: expect.objectContaining({
                    label: "Gallery",
                    placeId: "pl_full",
                    geography: expect.objectContaining({ addressText: FULL.label }),
                }),
            }),
        );
    });

    it("drops the pick when the text is edited afterwards", async () => {
        suggest(FULL);
        api.create.mockResolvedValue(ok(dto({ addressId: "uaddr_new" }), 201));
        const dialog = await openAddDialog();
        const field = within(dialog).getByRole("combobox", {
            name: t("account.addresses.editor.fields.address"),
        });
        fireEvent.focus(field);
        fireEvent.change(field, { target: { value: "Torstr" } });
        fireEvent.click(await within(dialog).findByRole("option", { name: /Torstraße 12/ }));
        fireEvent.change(field, { target: { value: `${FULL.label}, rear building` } });

        fireEvent.click(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.save") }),
        );
        await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
        expect(api.create.mock.calls[0][0].body.placeId).toBeUndefined();
    });

    it("falls back to typing when suggestions are rate limited", async () => {
        api.suggest.mockResolvedValue({
            error: {},
            response: { status: 429, headers: new Headers({ "Retry-After": "30" }) },
        });
        const dialog = await openAddDialog();
        const field = within(dialog).getByRole("combobox", {
            name: t("account.addresses.editor.fields.address"),
        });
        fireEvent.focus(field);
        fireEvent.change(field, { target: { value: "Torstr" } });

        expect(
            await within(dialog).findByText(t("account.addresses.search.limited")),
        ).toBeInTheDocument();
        expect(within(dialog).queryByRole("listbox")).toBeNull();
        // Paused until Retry-After: further typing sends nothing.
        fireEvent.change(field, { target: { value: "Torstra" } });
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(api.suggest).toHaveBeenCalledTimes(1);
    });

    it("does not search a prefilled address until it is edited", async () => {
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(
            screen.getByRole("button", {
                name: t("account.addresses.editNamed", { label: "Home" }),
            }),
        );
        const dialog = await screen.findByRole("dialog");
        const field = within(dialog).getByRole("combobox", {
            name: t("account.addresses.editor.fields.address"),
        });
        // A two-line address is shown on one line and sent unchanged.
        expect(field).toHaveValue("Torstraße 12, 10119 Berlin");
        // The address search locates the address; there are no country, region or postal fields.
        expect(within(dialog).getAllByRole("textbox")).toHaveLength(1);
        expect(within(dialog).queryByRole("button", { expanded: false })).toBeNull();
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(api.suggest).not.toHaveBeenCalled();
    });

    it("shows the empty state", async () => {
        serve();
        renderSection();
        expect(await screen.findByText("Noch keine Adressen gespeichert")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: t("account.addresses.add") })).toBeEnabled();
    });

    it("hides every address once access is lost", async () => {
        api.list.mockResolvedValue(failure(403));
        renderSection();
        expect(
            await screen.findByText(t("account.addresses.accessLost.description")),
        ).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Home" })).toBeNull();
        expect(screen.queryByRole("button", { name: t("account.addresses.add") })).toBeNull();
    });

    it("validates a new address and focuses the first invalid field", async () => {
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(screen.getByRole("button", { name: t("account.addresses.add") }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.click(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.save") }),
        );

        const name = within(dialog).getByLabelText(t("account.addresses.editor.fields.label"));
        await waitFor(() => expect(name).toHaveFocus());
        expect(name).toHaveAttribute("aria-invalid", "true");
        expect(
            within(dialog).getByText(t("account.addresses.validation.addressRequired")),
        ).toBeInTheDocument();
        expect(api.create).not.toHaveBeenCalled();
    });

    it("refreshes after a lost create and offers only a deliberate second save", async () => {
        api.create.mockResolvedValue(failure(undefined));
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(screen.getByRole("button", { name: t("account.addresses.add") }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(
            within(dialog).getByLabelText(t("account.addresses.editor.fields.label")),
            {
                target: { value: "Gallery" },
            },
        );
        fireEvent.change(
            within(dialog).getByLabelText(t("account.addresses.editor.fields.address")),
            { target: { value: "Rue de Seine 12, Paris" } },
        );
        fireEvent.click(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.save") }),
        );

        expect(
            await within(dialog).findByText(t("account.addresses.editor.uncertain.checkedTitle")),
        ).toBeInTheDocument();
        expect(api.create).toHaveBeenCalledTimes(1);
        expect(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.saveAgain") }),
        ).toBeEnabled();
        // The draft is kept.
        expect(
            within(dialog).getByLabelText(t("account.addresses.editor.fields.label")),
        ).toHaveValue("Gallery");
    });

    it("keeps the draft after a conflict and saves again at the current version", async () => {
        api.update.mockResolvedValueOnce(failure(409));
        api.get.mockResolvedValue(ok(dto({ version: 5, label: "Home (phone)" })));
        api.update.mockResolvedValueOnce(ok(dto({ version: 6, label: "My home" })));
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(
            screen.getByRole("button", {
                name: t("account.addresses.editNamed", { label: "Home" }),
            }),
        );
        const dialog = await screen.findByRole("dialog");
        expect(
            within(dialog).getByText(t("account.addresses.editor.preferredNote")),
        ).toBeInTheDocument();

        const name = within(dialog).getByLabelText(t("account.addresses.editor.fields.label"));
        fireEvent.change(name, { target: { value: "My home" } });
        fireEvent.click(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.saveChanges") }),
        );

        expect(await within(dialog).findByText("Home (phone)")).toBeInTheDocument();
        expect(name).toHaveValue("My home");
        expect(api.update).toHaveBeenCalledTimes(1);

        fireEvent.click(
            within(dialog).getByRole("button", {
                name: t("account.addresses.editor.saveMyVersion"),
            }),
        );
        await waitFor(() => expect(api.update).toHaveBeenCalledTimes(2));
        expect(api.update).toHaveBeenLastCalledWith(
            expect.objectContaining({
                body: expect.objectContaining({ expectedVersion: 5, label: "My home" }),
            }),
        );
        // The country asserted earlier is not sent back, so the save clears it.
        expect(api.update.mock.lastCall?.[0].body.geography).toEqual({
            referenceRelease: RELEASE,
            addressText: "Torstraße 12\n10119 Berlin",
        });
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("blocks editing an address with values this app cannot show", async () => {
        serve(
            dto({
                geography: {
                    referenceRelease: "iso-codes-99" as "iso-codes-4.20.1",
                    addressText: "Somewhere",
                },
            }),
        );
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(
            screen.getByRole("button", {
                name: t("account.addresses.editNamed", { label: "Home" }),
            }),
        );
        const dialog = await screen.findByRole("dialog");
        expect(
            within(dialog).getByText(t("account.addresses.editor.unsupported.title")),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByRole("button", { name: t("account.addresses.editor.saveChanges") }),
        ).toBeDisabled();
    });

    it("deletes only after confirmation, naming the browsing location", async () => {
        api.remove.mockImplementation(async () => {
            serve();
            return { data: undefined, response: { status: 204 } };
        });
        renderSection();
        await screen.findByRole("heading", { name: "Home" });
        fireEvent.click(
            screen.getByRole("button", {
                name: t("account.addresses.deleteNamed", { label: "Home" }),
            }),
        );
        const dialog = await screen.findByRole("alertdialog");
        expect(
            within(dialog).getByText(t("account.addresses.delete.preferred")),
        ).toBeInTheDocument();
        expect(api.remove).not.toHaveBeenCalled();

        fireEvent.click(
            within(dialog).getByRole("button", { name: t("account.addresses.delete.confirm") }),
        );
        await waitFor(() =>
            expect(api.remove).toHaveBeenCalledWith(
                expect.objectContaining({ body: { expectedVersion: 3 } }),
            ),
        );
        await waitFor(() => expect(screen.queryByRole("heading", { name: "Home" })).toBeNull());
    });

    describe("search location switch", () => {
        const switchOf = async (label: string) => {
            const heading = await screen.findByRole("heading", { name: label });
            const row = within(heading.closest("li") as HTMLElement);
            const toggle = row.getByRole("switch");
            await waitFor(() => expect(toggle).toBeEnabled());
            return toggle;
        };

        it("explains the search location at the foot of the card, under the list", async () => {
            renderSection();
            const note = await screen.findByText(t("account.addresses.searchLocationNote"));
            const list = screen.getByRole("list");
            expect(
                list.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
        });

        it("moves the search location to another address at the version that was read", async () => {
            api.setDestination.mockResolvedValue(
                ok({ version: 5, destination: { kind: "ADDRESS", addressId: "uaddr_2" } }),
            );
            renderSection();
            const storage = await switchOf("Storage unit");
            fireEvent.click(storage);

            await waitFor(() =>
                expect(api.setDestination).toHaveBeenCalledWith(
                    expect.objectContaining({
                        body: {
                            expectedVersion: 4,
                            destination: { kind: "ADDRESS", addressId: "uaddr_2" },
                        },
                    }),
                ),
            );
            await waitFor(() => expect(storage).toBeChecked());
            expect(await switchOf("Home")).not.toBeChecked();
            expect(toasts.success).toHaveBeenCalledWith(
                t("account.addresses.toasts.searchLocationSet", { label: "Storage unit" }),
            );
        });

        it("clears the search location when the active switch is turned off", async () => {
            api.setDestination.mockResolvedValue(ok({ version: 5, destination: { kind: "NONE" } }));
            renderSection();
            const home = await switchOf("Home");
            fireEvent.click(home);

            await waitFor(() =>
                expect(api.setDestination).toHaveBeenCalledWith(
                    expect.objectContaining({
                        body: { expectedVersion: 4, destination: { kind: "NONE" } },
                    }),
                ),
            );
            await waitFor(() => expect(home).not.toBeChecked());
            expect(toasts.success).toHaveBeenCalledWith(
                t("account.addresses.toasts.searchLocationOff"),
            );
        });

        it("locks every switch while a save runs", async () => {
            let finish: (value: unknown) => void = () => undefined;
            api.setDestination.mockReturnValue(
                new Promise((resolve) => {
                    finish = resolve;
                }),
            );
            renderSection();
            const storage = await switchOf("Storage unit");
            const home = await switchOf("Home");
            fireEvent.click(storage);

            await waitFor(() => expect(storage).toBeChecked());
            expect(storage).toBeDisabled();
            expect(home).toBeDisabled();
            expect(home).not.toBeChecked();
            finish(ok({ version: 5, destination: { kind: "ADDRESS", addressId: "uaddr_2" } }));
            await waitFor(() => expect(home).toBeEnabled());
        });

        it("puts the switch back and says so when the save fails", async () => {
            api.setDestination.mockResolvedValue(failure(500));
            renderSection();
            const storage = await switchOf("Storage unit");
            fireEvent.click(storage);

            await waitFor(() =>
                expect(toasts.error).toHaveBeenCalledWith(
                    t("account.addresses.toasts.searchLocationFailed"),
                ),
            );
            await waitFor(() => expect(storage).not.toBeChecked());
            expect(await switchOf("Home")).toBeChecked();
        });

        it("shows the latest choice after a change on another device", async () => {
            api.setDestination.mockResolvedValue(failure(409));
            renderSection();
            const storage = await switchOf("Storage unit");
            api.getDestination.mockResolvedValue(ok({ version: 6, destination: { kind: "NONE" } }));
            fireEvent.click(storage);

            expect(await screen.findByRole("alert")).toHaveTextContent(
                t("account.addresses.searchLocationConflict.title"),
            );
            await waitFor(async () => expect(await switchOf("Home")).not.toBeChecked());
            expect(storage).not.toBeChecked();
            expect(toasts.error).not.toHaveBeenCalled();
        });

        it("offers to reload when the search location cannot be read", async () => {
            api.getDestination.mockResolvedValue(failure(500));
            renderSection();
            const heading = await screen.findByRole("heading", { name: "Home" });
            const alert = await screen.findByRole("alert");
            expect(alert).toHaveTextContent(t("account.addresses.searchLocationLoadError"));
            expect(within(heading.closest("li") as HTMLElement).getByRole("switch")).toBeDisabled();

            api.getDestination.mockResolvedValue(
                ok({ version: 4, destination: { kind: "ADDRESS", addressId: "uaddr_1" } }),
            );
            fireEvent.click(
                within(alert).getByRole("button", { name: t("account.addresses.retry") }),
            );
            await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
        });
    });
});

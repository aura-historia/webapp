import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PartyLocationData, SourceLocationDefaultData } from "@/client";
import type { OwnListingSource } from "@/data/internal/listing-source/OwnListingSource.ts";
import testI18n from "@/i18n/i18nForTests";
import { ProviderDefaultLocationField } from "../ProviderDefaultLocationField.tsx";

const api = vi.hoisted(() => ({
    get: vi.fn(),
    assign: vi.fn(),
    change: vi.fn(),
    clear: vi.fn(),
    listLocations: vi.fn(),
    adminGet: vi.fn(),
}));
vi.mock("@/client", () => ({
    getSourceLocationDefault: api.get,
    assignSourceLocationDefault: api.assign,
    changeSourceLocationDefaultApplicability: api.change,
    clearSourceLocationDefault: api.clear,
    listPartyLocations: api.listLocations,
    adminGetSourceLocationDefault: api.adminGet,
}));
vi.mock("@tanstack/react-router", () => ({
    Link: ({ children, search }: { children: ReactNode; search?: { organization?: string } }) => (
        <a href={`/en/partners/locations?organization=${search?.organization}`}>{children}</a>
    ),
}));

const KEY = "partnerListingSources.defaultLocation";
const OPERATOR = "pty_11bczr8va9ek4abckdkrqda538";
const t = (key: string, options: Record<string, unknown> = {}) => testI18n.t(key, options);
const source: OwnListingSource = {
    listingSourceId: "ls_1",
    listingSourceSlugId: "galerie",
    name: "Galerie Lenbach",
    operatorPartyId: OPERATOR,
};
const location = (patch: Partial<PartyLocationData> = {}): PartyLocationData => ({
    id: "ploc_1",
    partyId: OPERATOR,
    label: "Gallery, Maximilianstraße",
    roles: ["BUSINESS_PREMISES"],
    lifecycle: "ACTIVE",
    revision: 2,
    inputRevision: 1,
    ...patch,
});
const sourceDefault = (patch: Partial<SourceLocationDefaultData> = {}) =>
    ({ listingSourceId: "ls_1", revision: 1, ...patch }) as SourceLocationDefaultData;
const assigned = (patch: Partial<SourceLocationDefaultData> = {}) =>
    sourceDefault({
        revision: 3,
        assignment: {
            partyLocationId: "ploc_1",
            businessAssociation: { reference: "Impressum", scope: "ASSOCIATED_BUSINESS" },
        },
        eligibility: "ACTIVE",
        ...patch,
    });
const ok = (data: unknown) => ({ data, response: { status: 200 } });
const failure = (status: number, code = "CONFLICT") => ({
    error: { error: code, detail: "evidence Impressum" },
    response: { status },
});
const serve = (data: SourceLocationDefaultData) => api.get.mockResolvedValue(ok(data));

function stubWidth(desktop: boolean) {
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: desktop,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    }));
}

function renderField(item: OwnListingSource = source) {
    const client = new QueryClient();
    render(
        <QueryClientProvider client={client}>
            <ProviderDefaultLocationField source={item} viewerCacheKey="user-1" />
        </QueryClientProvider>,
    );
}

async function openMenu(user: ReturnType<typeof userEvent.setup>, name: RegExp | string) {
    await user.click(await screen.findByRole("button", { name }));
    return screen.findByRole("dialog", { name: t(`${KEY}.menuAria`, { name: source.name }) });
}

describe("ProviderDefaultLocationField", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        stubWidth(true);
        serve(sourceDefault());
        api.listLocations.mockResolvedValue(
            ok({
                items: [
                    location(),
                    location({ id: "ploc_2", label: "Showroom, Paris" }),
                    location({ id: "ploc_3", label: "Old depot", lifecycle: "RETIRED" }),
                ],
            }),
        );
    });
    afterEach(() => vi.unstubAllGlobals());

    it("is left out without an operator Party", () => {
        const { operatorPartyId: _, ...withoutOperator } = source;
        renderField(withoutOperator);
        expect(screen.queryByText(t(`${KEY}.label`))).toBeNull();
        expect(api.get).not.toHaveBeenCalled();
    });

    it("is left out when the viewer may not manage the default", async () => {
        api.get.mockResolvedValue(failure(403, "FORBIDDEN"));
        renderField();
        await waitFor(() => expect(api.get).toHaveBeenCalled());
        await waitFor(() => expect(screen.queryByText(t(`${KEY}.loading`))).toBeNull());
        expect(screen.queryByText(t(`${KEY}.label`))).toBeNull();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("offers a retry when the default cannot be read", async () => {
        api.get.mockResolvedValueOnce(failure(503, "LISTING_SOURCE_TEMPORARILY_UNAVAILABLE"));
        const user = userEvent.setup();
        renderField();
        expect(await screen.findByText(t(`${KEY}.loadError`))).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: t("partnerDashboard.tryAgain") }));
        expect(await screen.findByText(t(`${KEY}.effect.none`))).toBeInTheDocument();
    });

    it("sets a default from the dropdown with statements and scoped evidence at the shown revision", async () => {
        const user = userEvent.setup();
        api.assign.mockImplementationOnce(async () => {
            const next = assigned({
                revision: 2,
                assignment: {
                    partyLocationId: "ploc_2",
                    advertisedInventory: {
                        reference: "galerie.example",
                        scope: "ADVERTISED_INVENTORY",
                    },
                },
            });
            serve(next);
            return ok(next);
        });
        renderField();

        expect(await screen.findByText(t(`${KEY}.effect.none`))).toBeInTheDocument();
        const menu = await openMenu(user, new RegExp(t(`${KEY}.choose`)));
        // Retired locations are never offered, and nothing is current without a default.
        expect(within(menu).queryByRole("button", { name: /Old depot/ })).toBeNull();
        expect(within(menu).queryByText(t(`${KEY}.noDefault`))).toBeNull();
        expect(within(menu).getByRole("link")).toHaveAttribute(
            "href",
            `/en/partners/locations?organization=${OPERATOR}`,
        );
        await user.click(within(menu).getByRole("button", { name: /Showroom, Paris/ }));

        const dialog = await screen.findByRole("dialog", {
            name: t(`${KEY}.dialog.assignTitle`),
        });
        expect(within(dialog).getByText("Showroom, Paris")).toBeInTheDocument();
        expect(within(dialog).getByText(t(`${KEY}.dialog.neither`))).toBeInTheDocument();

        await user.click(
            within(dialog).getByRole("checkbox", {
                name: new RegExp(t(`${KEY}.dialog.advertisedInventoryLabel`)),
            }),
        );
        await user.click(within(dialog).getByRole("button", { name: t(`${KEY}.actions.assign`) }));
        expect(
            await within(dialog).findByText(t(`${KEY}.validation.evidenceRequired`)),
        ).toBeInTheDocument();
        expect(api.assign).not.toHaveBeenCalled();

        await user.type(
            within(dialog).getByLabelText(t(`${KEY}.dialog.evidenceLabel`)),
            "galerie.example",
        );
        await user.click(within(dialog).getByRole("button", { name: t(`${KEY}.actions.assign`) }));

        await waitFor(() => expect(api.assign).toHaveBeenCalledTimes(1));
        expect(api.assign.mock.calls[0][0]).toMatchObject({
            path: { listing_source_id: "ls_1" },
            cache: "no-store",
            body: {
                expectedRevision: 1,
                partyLocationId: "ploc_2",
                advertisedInventory: {
                    reference: "galerie.example",
                    scope: "ADVERTISED_INVENTORY",
                },
                businessAssociation: null,
            },
        });
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(await screen.findByText(t(`${KEY}.effect.inherits`))).toBeInTheDocument();
    });

    it("warns that a business association alone places no listings", async () => {
        const user = userEvent.setup();
        renderField();
        const menu = await openMenu(user, new RegExp(t(`${KEY}.choose`)));
        await user.click(within(menu).getByRole("button", { name: /Gallery, Maximilianstraße/ }));
        const dialog = await screen.findByRole("dialog", {
            name: t(`${KEY}.dialog.assignTitle`),
        });
        await user.click(
            within(dialog).getByRole("checkbox", {
                name: new RegExp(t(`${KEY}.dialog.businessAssociationLabel`)),
            }),
        );
        expect(within(dialog).getByText(t(`${KEY}.dialog.businessOnly`))).toBeInTheDocument();
    });

    it("shows a business-only default's effect and edits only the changed statement", async () => {
        const user = userEvent.setup();
        serve(assigned());
        api.change.mockImplementationOnce(async () => {
            const next = assigned({
                revision: 4,
                assignment: {
                    partyLocationId: "ploc_1",
                    businessAssociation: { reference: "Impressum", scope: "ASSOCIATED_BUSINESS" },
                    advertisedInventory: { reference: "stock page", scope: "ADVERTISED_INVENTORY" },
                },
            });
            serve(next);
            return ok(next);
        });
        renderField();

        expect(await screen.findByText(t(`${KEY}.effect.noInventory`))).toBeInTheDocument();
        await user.click(
            screen.getByRole("button", { name: t(`${KEY}.editAria`, { name: source.name }) }),
        );
        const dialog = await screen.findByRole("dialog", {
            name: t(`${KEY}.dialog.applicabilityTitle`),
        });
        await user.click(
            within(dialog).getByRole("checkbox", {
                name: new RegExp(t(`${KEY}.dialog.advertisedInventoryLabel`)),
            }),
        );
        const [inventoryEvidence] = within(dialog).getAllByLabelText(
            t(`${KEY}.dialog.evidenceLabel`),
        );
        await user.type(inventoryEvidence, "stock page");
        await user.click(
            within(dialog).getByRole("button", { name: t(`${KEY}.actions.saveApplicability`) }),
        );

        await waitFor(() => expect(api.change).toHaveBeenCalledTimes(1));
        // The unchanged business statement is omitted, so evidence the app cannot show is kept.
        expect(api.change.mock.calls[0][0].body).toEqual({
            expectedRevision: 3,
            advertisedInventory: { reference: "stock page", scope: "ADVERTISED_INVENTORY" },
        });
    });

    it("keeps a retired reference visible, offers no edit and clears it at its revision", async () => {
        const user = userEvent.setup();
        serve(
            assigned({
                revision: 5,
                assignment: { partyLocationId: "ploc_3" },
                eligibility: "RETIRED",
            }),
        );
        api.clear.mockImplementationOnce(async () => {
            const next = sourceDefault({ revision: 6 });
            serve(next);
            return ok(next);
        });
        renderField();

        expect(
            await screen.findByText(t(`${KEY}.retiredLabel`, { label: "Old depot" })),
        ).toBeInTheDocument();
        expect(screen.getByText(t(`${KEY}.effect.retired`))).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: t(`${KEY}.editAria`, { name: source.name }) }),
        ).toBeNull();

        const menu = await openMenu(user, /Old depot/);
        // Nothing replaces a retired location automatically: no active option is current.
        expect(
            within(menu).getByRole("button", { name: /Gallery, Maximilianstraße/ }),
        ).not.toHaveAttribute("aria-current");
        await user.click(within(menu).getByRole("button", { name: t(`${KEY}.noDefault`) }));
        const dialog = await screen.findByRole("dialog", {
            name: t(`${KEY}.dialog.clearRetiredTitle`),
        });
        await user.click(within(dialog).getByRole("button", { name: t(`${KEY}.actions.clear`) }));

        await waitFor(() => expect(api.clear).toHaveBeenCalledTimes(1));
        expect(api.clear.mock.calls[0][0]).toMatchObject({
            path: { listing_source_id: "ls_1" },
            body: { expectedRevision: 5 },
        });
        expect(await screen.findByText(t(`${KEY}.effect.none`))).toBeInTheDocument();
    });

    it("shows a reference outside the loaded locations by its ID", async () => {
        serve(assigned({ assignment: { partyLocationId: "ploc_elsewhere" } }));
        renderField();
        expect(await screen.findByText("ploc_elsewhere")).toBeInTheDocument();
        expect(screen.getByText(t(`${KEY}.locationUnavailable`))).toBeInTheDocument();
    });

    it("refetches on a conflict and waits for an explicit choice before saving again", async () => {
        const user = userEvent.setup();
        api.assign.mockImplementationOnce(async () => {
            serve(assigned({ revision: 2 }));
            return failure(409);
        });
        renderField();

        const menu = await openMenu(user, new RegExp(t(`${KEY}.choose`)));
        await user.click(within(menu).getByRole("button", { name: /Showroom, Paris/ }));
        const dialog = await screen.findByRole("dialog", {
            name: t(`${KEY}.dialog.assignTitle`),
        });
        await user.click(within(dialog).getByRole("button", { name: t(`${KEY}.actions.assign`) }));

        expect(
            await within(dialog).findByText(t(`${KEY}.stale.changed`, { revision: 2 })),
        ).toBeInTheDocument();
        // Problem details can echo evidence and are never shown.
        expect(within(dialog).queryByText(/evidence Impressum/)).toBeNull();
        expect(
            within(dialog).getByRole("button", { name: t(`${KEY}.actions.assign`) }),
        ).toBeDisabled();

        await user.click(
            within(dialog).getByRole("button", { name: t(`${KEY}.actions.keepDraft`) }),
        );
        api.assign.mockResolvedValueOnce(ok(assigned({ revision: 3 })));
        await user.click(within(dialog).getByRole("button", { name: t(`${KEY}.actions.assign`) }));
        await waitFor(() => expect(api.assign).toHaveBeenCalledTimes(2));
        expect(api.assign.mock.calls[1][0].body.expectedRevision).toBe(2);
    });

    it("replaces the form with an access-ended notice when a change is forbidden", async () => {
        const user = userEvent.setup();
        api.assign.mockResolvedValueOnce(failure(403, "FORBIDDEN"));
        renderField();

        const menu = await openMenu(user, new RegExp(t(`${KEY}.choose`)));
        await user.click(within(menu).getByRole("button", { name: /Showroom, Paris/ }));
        const dialog = await screen.findByRole("dialog", {
            name: t(`${KEY}.dialog.assignTitle`),
        });
        await user.click(within(dialog).getByRole("button", { name: t(`${KEY}.actions.assign`) }));

        expect(
            await within(dialog).findByText(t(`${KEY}.accessEndedDescription`)),
        ).toBeInTheDocument();
        expect(within(dialog).queryByRole("checkbox")).toBeNull();
    });

    it("opens the dropdown as a bottom sheet on phones", async () => {
        stubWidth(false);
        const user = userEvent.setup();
        renderField();
        await openMenu(user, new RegExp(t(`${KEY}.choose`)));
        expect(
            screen.getByRole("heading", { name: t(`${KEY}.menuAria`, { name: source.name }) }),
        ).toBeInTheDocument();
    });
});

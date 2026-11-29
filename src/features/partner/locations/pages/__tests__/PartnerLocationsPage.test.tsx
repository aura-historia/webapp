import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ManagedPartyData, PartyLocationData } from "@/client";
import testI18n from "@/i18n/i18nForTests";
import { PartnerLocationsPage } from "../PartnerLocationsPage.tsx";

const api = vi.hoisted(() => ({
    parties: vi.fn(),
    list: vi.fn(),
    create: vi.fn(),
    correct: vi.fn(),
    lifecycle: vi.fn(),
    suggest: vi.fn(),
}));
vi.mock("@/client", () => ({
    getMyManagedParties: api.parties,
    listPartyLocations: api.list,
    createPartyLocation: api.create,
    correctPartyLocation: api.correct,
    setPartyLocationLifecycle: api.lifecycle,
    suggestAddresses: api.suggest,
}));

const router = vi.hoisted(() => ({
    search: {} as { organization?: string },
    navigate: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
    useSearch: () => router.search,
    useNavigate: () => router.navigate,
    Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

const auth = vi.hoisted(() => ({
    user: { userId: "user-1", username: "user-1" } as { userId: string; username: string } | null,
    isResolved: true,
}));
vi.mock("@/features/authentication/hooks/useResolvedAuth.ts", () => ({
    useResolvedAuth: () => auth,
}));

const t = (key: string) => testI18n.t(key);
/** A heading's accessible name: its translation without the italic markup. */
const plain = (key: string) => t(key).replaceAll(/<\/?em>/g, "");

const GALLERY_ID = "pty_11bczr8va9ek4abckdkrqda538";
const DEPOT_ID = "pty_01h455vb4pex5vsknk084sn02q";
const LINKED_ID = "pty_01h455vb4pex5vsknk084sn03r";

const gallery: ManagedPartyData = {
    partyId: GALLERY_ID,
    name: "Galerie Aurora",
    access: ["PARTNERSHIP_MEMBER", "LOCATION_GRANT"],
};
const depot: ManagedPartyData = {
    partyId: DEPOT_ID,
    name: "Depot Nord",
    access: ["LOCATION_GRANT"],
};

const LOCATION_LABELS: Record<string, string> = {
    [GALLERY_ID]: "Showroom",
    [DEPOT_ID]: "Lager",
    [LINKED_ID]: "Linked showroom",
};

const location = (partyId: string, patch: Partial<PartyLocationData> = {}): PartyLocationData => ({
    id: "ploc_1",
    partyId,
    label: LOCATION_LABELS[partyId] ?? "Location",
    roles: ["BUSINESS_PREMISES"],
    geography: { referenceRelease: "iso-codes-4.20.1", country: "DE" },
    lifecycle: "ACTIVE",
    revision: 3,
    inputRevision: 1,
    ...patch,
});
const ok = (data: unknown, status = 200) => ({ data, response: { status } });
const failure = (status: number) => ({ error: {}, response: { status } });
const serveParties = (...items: ManagedPartyData[]) => api.parties.mockResolvedValue(ok({ items }));

function renderPage() {
    const client = new QueryClient();
    render(
        <QueryClientProvider client={client}>
            <PartnerLocationsPage />
        </QueryClientProvider>,
    );
}

/** The organization bar's name heading. */
const organizationHeading = (name: string) => screen.findByRole("heading", { level: 2, name });

describe("PartnerLocationsPage", () => {
    beforeEach(() => {
        // Resets one-time implementations too, so a failing test cannot leak them into the next.
        vi.resetAllMocks();
        router.search = {};
        auth.user = { userId: "user-1", username: "user-1" };
        auth.isResolved = true;
        serveParties(gallery);
        api.list.mockImplementation(async ({ path }: { path: { party_id: string } }) =>
            ok({ items: [location(path.party_id)] }),
        );
        api.suggest.mockResolvedValue(failure(503));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("shows a skeleton while the organizations load", async () => {
        api.parties.mockReturnValue(new Promise(() => {}));
        renderPage();

        expect(
            screen.getByRole("heading", { level: 1, name: plain("partnerLocations.heading") }),
        ).toBeInTheDocument();
        expect(screen.getByText(t("partnerLocations.loading"))).toBeInTheDocument();
        await waitFor(() => expect(api.parties).toHaveBeenCalledTimes(1));
        expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
        expect(api.list).not.toHaveBeenCalled();
    });

    it("waits for the signed-in user before reading organizations", () => {
        auth.isResolved = false;
        auth.user = null;
        renderPage();

        expect(screen.getByText(t("partnerLocations.loading"))).toBeInTheDocument();
        expect(api.parties).not.toHaveBeenCalled();
    });

    it("reads the organizations privately, without caching", async () => {
        renderPage();

        await organizationHeading("Galerie Aurora");
        expect(api.parties.mock.calls[0][0]).toMatchObject({
            query: { size: 100 },
            cache: "no-store",
        });
        expect(api.parties.mock.calls[0][0].query).not.toHaveProperty("after");
    });

    it("explains how to get access when there is no organization", async () => {
        serveParties();
        renderPage();

        expect(
            await screen.findByRole("heading", { name: plain("partnerLocations.emptyHeading") }),
        ).toBeInTheDocument();
        expect(screen.getByText(t("partnerLocations.emptyDescription"))).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: t("partnerLocations.viewApplications") }),
        ).toHaveAttribute("href", "/$lng/partners/applications");
        expect(api.list).not.toHaveBeenCalled();
    });

    it("offers to try again after the organizations fail to load", async () => {
        api.parties.mockResolvedValueOnce(failure(500));
        renderPage();

        expect(
            await screen.findByRole("heading", {
                name: plain("partnerLocations.loadErrorHeading"),
            }),
        ).toBeInTheDocument();
        expect(screen.getByText(t("partnerLocations.loadError"))).toBeInTheDocument();
        expect(api.list).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: t("partnerDashboard.tryAgain") }));

        expect(await organizationHeading("Galerie Aurora")).toBeInTheDocument();
        expect(api.parties).toHaveBeenCalledTimes(2);
    });

    it("shows the first organization with its access and no switch for a single one", async () => {
        renderPage();

        expect(await organizationHeading("Galerie Aurora")).toBeInTheDocument();
        const access = screen.getByRole("list", { name: t("partnerLocations.accessLabel") });
        expect(
            within(access)
                .getAllByRole("listitem")
                .map((item) => item.textContent),
        ).toEqual([
            t("partnerLocations.access.PARTNERSHIP_MEMBER"),
            t("partnerLocations.access.LOCATION_GRANT"),
        ]);
        expect(
            screen.queryByRole("button", { name: t("partnerLocations.switchOrganization") }),
        ).toBeNull();
        expect(await screen.findByRole("heading", { name: "Showroom" })).toBeInTheDocument();
        expect(api.list.mock.calls[0][0].path).toEqual({ party_id: GALLERY_ID });
        expect(screen.getByText(t("partnerLocations.accessNote"))).toBeInTheDocument();
    });

    it("switches the organization through the link's search", async () => {
        const user = userEvent.setup();
        // A desktop width shows the picker as a popover.
        vi.stubGlobal("matchMedia", (query: string) => ({
            matches: true,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        }));
        serveParties(gallery, depot);
        renderPage();

        await organizationHeading("Galerie Aurora");
        await user.click(
            screen.getByRole("button", { name: t("partnerLocations.switchOrganization") }),
        );
        const picker = await screen.findByRole("dialog", {
            name: t("partnerLocations.organizationsTitle"),
        });
        expect(within(picker).getByRole("button", { name: /Galerie Aurora/ })).toHaveAttribute(
            "aria-current",
            "true",
        );
        await user.click(within(picker).getByRole("button", { name: /Depot Nord/ }));

        expect(router.navigate).toHaveBeenCalledTimes(1);
        expect(router.navigate).toHaveBeenCalledWith(
            expect.objectContaining({ search: { organization: DEPOT_ID } }),
        );
    });

    it("opens the linked organization", async () => {
        router.search = { organization: DEPOT_ID };
        serveParties(gallery, depot);
        renderPage();

        expect(await organizationHeading("Depot Nord")).toBeInTheDocument();
        expect(await screen.findByRole("heading", { name: "Lager" })).toBeInTheDocument();
        expect(api.list.mock.calls.every(([request]) => request.path.party_id === DEPOT_ID)).toBe(
            true,
        );
    });

    it("shows the ID of a linked organization missing from the list and still reads it", async () => {
        router.search = { organization: LINKED_ID };
        renderPage();

        expect(
            await organizationHeading(t("partnerLocations.nameUnavailable")),
        ).toBeInTheDocument();
        expect(screen.getByText(LINKED_ID)).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Galerie Aurora" })).toBeNull();
        // The listed organization stays one switch away.
        expect(
            screen.getByRole("button", { name: t("partnerLocations.switchOrganization") }),
        ).toBeInTheDocument();
        expect(await screen.findByRole("heading", { name: "Linked showroom" })).toBeInTheDocument();
        expect(api.list.mock.calls[0][0].path).toEqual({ party_id: LINKED_ID });
    });

    it("replaces the organization and its locations once access ends", async () => {
        renderPage();
        await screen.findByRole("heading", { name: "Showroom" });

        // Access ended in the meantime: the next write and every read are refused.
        api.list.mockResolvedValue(failure(403));
        api.lifecycle.mockResolvedValue(failure(403));
        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.retire") }));
        fireEvent.click(
            screen.getByRole("button", { name: t("partyLocations.actions.confirmRetire") }),
        );

        expect(
            await screen.findByRole("heading", {
                name: plain("partnerLocations.accessEndedHeading"),
            }),
        ).toBeInTheDocument();
        expect(screen.getByText(t("partnerLocations.accessEndedDescription"))).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Galerie Aurora" })).toBeNull();
        expect(screen.queryByText(t("partnerLocations.organization"))).toBeNull();
        expect(screen.queryByRole("heading", { name: "Showroom" })).toBeNull();
        expect(screen.queryByText("Showroom")).toBeNull();
        expect(
            screen.queryByRole("button", { name: t("partyLocations.actions.create") }),
        ).toBeNull();
    });

    it("shows the access-ended panel when the first read is refused and returns to the list", async () => {
        router.search = { organization: LINKED_ID };
        api.list.mockResolvedValue(failure(403));
        renderPage();

        expect(
            await screen.findByText((_content, element) =>
                element?.tagName === "H2"
                    ? element.textContent === plain("partnerLocations.accessEndedHeading")
                    : false,
            ),
        ).toBeInTheDocument();
        expect(screen.queryByText(LINKED_ID)).toBeNull();

        api.list.mockImplementation(async ({ path }: { path: { party_id: string } }) =>
            ok({ items: [location(path.party_id)] }),
        );
        fireEvent.click(
            screen.getByRole("button", { name: t("partnerLocations.backToOrganizations") }),
        );

        expect(router.navigate).toHaveBeenCalledWith({ search: {}, replace: true });
        await waitFor(() => expect(api.parties).toHaveBeenCalledTimes(2));
    });

    it("says what becomes public and what stays private", async () => {
        renderPage();
        await organizationHeading("Galerie Aurora");

        const publicList = screen
            .getByRole("heading", { name: t("partnerLocations.public.title") })
            .parentElement?.querySelector("ul");
        const privateList = screen
            .getByRole("heading", { name: t("partnerLocations.private.title") })
            .parentElement?.querySelector("ul");
        if (!publicList || !privateList) throw new Error("Missing public note lists");
        expect(
            within(publicList)
                .getAllByRole("listitem")
                .map((item) => item.textContent),
        ).toEqual([
            t("partnerLocations.public.point"),
            t("partnerLocations.public.region"),
            t("partnerLocations.public.search"),
        ]);
        expect(
            within(privateList)
                .getAllByRole("listitem")
                .map((item) => item.textContent),
        ).toEqual([
            t("partnerLocations.private.address"),
            t("partnerLocations.private.evidence"),
            t("partnerLocations.private.managers"),
        ]);
    });

    it("shows location cards without the location ID", async () => {
        renderPage();

        const heading = await screen.findByRole("heading", { name: "Showroom" });
        const card = heading.closest("article");
        if (!card) throw new Error("Missing location card");
        expect(within(card).getByText(t("partyLocations.card.locatedBy"))).toBeInTheDocument();
        expect(within(card).queryByText(t("partyLocations.fields.locationId"))).toBeNull();
        expect(screen.queryByText("ploc_1")).toBeNull();
    });

    it("explains an organization without locations", async () => {
        api.list.mockResolvedValue(ok({ items: [] }));
        renderPage();

        expect(
            await screen.findByRole("heading", {
                name: plain("partnerLocations.noLocationsHeading"),
            }),
        ).toBeInTheDocument();
        expect(screen.getByText(t("partnerLocations.noLocationsDescription"))).toBeInTheDocument();
    });

    it("names the organization in the editor", async () => {
        renderPage();
        await screen.findByRole("heading", { name: "Showroom" });

        fireEvent.click(screen.getByRole("button", { name: t("partyLocations.actions.create") }));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Galerie Aurora")).toBeInTheDocument();
    });
});

import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    UserPreferencesProvider,
    useUserPreferences,
} from "@/features/preferences/hooks/useUserPreferences.tsx";
import { ShopLocationMap } from "../ShopLocationMap.tsx";

const hydration = vi.hoisted(() => ({ hydrated: true }));

vi.mock("@tanstack/react-router", () => ({
    useHydrated: () => hydration.hydrated,
    Link: ({ children, className }: { children?: ReactNode; className?: string }) => (
        <a href="/de/consent-settings" className={className}>
            {children}
        </a>
    ),
}));

const POINT = { latitude: 48.13725, longitude: 11.5754 };

/** Stands in for the cookie settings: withdraws external-maps consent. */
function WithdrawConsent() {
    const { updatePreferences } = useUserPreferences();
    return (
        <button type="button" onClick={() => updatePreferences({ externalMapConsent: false })}>
            withdraw
        </button>
    );
}

function renderMap(externalMapConsent?: boolean, attribution = false) {
    return render(
        <UserPreferencesProvider locale="de" initialPreferences={{ externalMapConsent }}>
            <WithdrawConsent />
            <ShopLocationMap
                point={POINT}
                embedKey="browser-key"
                providerName="Hartley & Finch"
                attribution={
                    attribution
                        ? {
                              provider: "Amazon Location Service",
                              url: "https://docs.aws.amazon.com/location/latest/developerguide/data-attribution.html",
                          }
                        : undefined
                }
            />
        </UserPreferencesProvider>,
    );
}

describe("ShopLocationMap", () => {
    beforeEach(() => {
        hydration.hydrated = true;
        localStorage.clear();
    });

    it("loads nothing from Google before consent and offers to load the map", () => {
        renderMap(undefined);

        expect(
            screen.getByRole("heading", { level: 2, name: "Geschäftsräume" }),
        ).toBeInTheDocument();
        expect(document.querySelector("iframe")).toBeNull();
        expect(
            screen.getByText(
                "Lädt eingebettete Karten von Google Maps. Dabei können Daten wie Ihre IP-Adresse an Google übermittelt werden.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Cookie-Einstellungen" })).toHaveAttribute(
            "href",
            "/de/consent-settings",
        );
    });

    it("keeps the placeholder for a visitor who declined external maps", () => {
        renderMap(false);

        expect(document.querySelector("iframe")).toBeNull();
        expect(screen.getByRole("button", { name: "Karte laden" })).toBeInTheDocument();
    });

    it("saves the external-maps consent and shows the map when the visitor loads it", () => {
        renderMap(undefined);

        fireEvent.click(screen.getByRole("button", { name: "Karte laden" }));

        const mapFrame = screen.getByTitle("Karte: Standort von Hartley & Finch");
        expect(mapFrame.getAttribute("src")).toContain(
            "https://www.google.com/maps/embed/v1/place?",
        );
        expect(mapFrame.getAttribute("src")).toContain("q=48.13725%2C11.5754");
        expect(mapFrame.getAttribute("loading")).toBe("lazy");
        expect(JSON.parse(localStorage.getItem("user-preferences") ?? "{}")).toMatchObject({
            externalMapConsent: true,
        });
    });

    it("moves focus to the map that replaces the Load map button", () => {
        renderMap(undefined);

        fireEvent.click(screen.getByRole("button", { name: "Karte laden" }));

        expect(document.activeElement).toBe(
            screen.getByTitle("Karte: Standort von Hartley & Finch"),
        );
    });

    it("does not take focus when the map shows from consent given before", () => {
        renderMap(true);

        expect(document.activeElement).toBe(document.body);
    });

    it("removes the map when the visitor withdraws external-maps consent", () => {
        renderMap(true);
        fireEvent.load(screen.getByTitle("Karte: Standort von Hartley & Finch"));

        fireEvent.click(screen.getByRole("button", { name: "withdraw" }));

        expect(document.querySelector("iframe")).toBeNull();
        expect(screen.getByRole("button", { name: "Karte laden" })).toBeInTheDocument();

        // Allowed again, the new map shows its placeholder until it has loaded.
        fireEvent.click(screen.getByRole("button", { name: "Karte laden" }));
        expect(document.querySelector("iframe")).not.toBeNull();
        expect(screen.getByTestId("shop-location-map-loading")).toBeInTheDocument();
    });

    it("shows the map with consent, with a placeholder until it has loaded", () => {
        renderMap(true);

        const mapFrame = screen.getByTitle("Karte: Standort von Hartley & Finch");
        expect(screen.getByTestId("shop-location-map-loading")).toBeInTheDocument();
        fireEvent.load(mapFrame);
        expect(screen.queryByTestId("shop-location-map-loading")).not.toBeInTheDocument();
    });

    it("renders the placeholder until hydration, whatever the visitor chose", () => {
        hydration.hydrated = false;
        renderMap(true);

        expect(document.querySelector("iframe")).toBeNull();
        expect(screen.getByRole("button", { name: "Karte laden" })).toBeInTheDocument();
    });

    it("links Google Maps at the point without consent", () => {
        renderMap(undefined);

        expect(screen.getByRole("link", { name: /^In Google Maps öffnen/ })).toHaveAttribute(
            "href",
            "https://www.google.com/maps/search/?api=1&query=48.13725%2C11.5754",
        );
    });

    it("names the source and, for derived geography, its attribution", () => {
        const { unmount } = renderMap(undefined);
        expect(screen.getByText("Wie vom Anbieter veröffentlicht.")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Amazon Location Service" })).toBeNull();
        unmount();

        renderMap(undefined, true);
        expect(screen.getByRole("link", { name: "Amazon Location Service" })).toBeInTheDocument();
    });
});

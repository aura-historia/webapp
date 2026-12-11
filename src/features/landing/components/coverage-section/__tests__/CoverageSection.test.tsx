import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import type React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicListingSourceCoverageData } from "@/client";
import { client } from "@/client/client.gen.ts";
import { providerDirectoryQueryKeys } from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import { CoverageSection } from "../CoverageSection.tsx";

vi.mock("@tanstack/react-router", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@tanstack/react-router")>();
    return {
        ...actual,
        Link: ({
            children,
            to,
            params: _params,
            from: _from,
            ...props
        }: {
            children: React.ReactNode;
            to?: string;
            params?: unknown;
            from?: string;
        } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
            <a href={to?.replace("$lng", "de")} {...props}>
                {children}
            </a>
        ),
    };
});

const counts = (dealers: number, auctionHouses = 0) => ({
    dealers,
    auctionHouses,
    marketplaces: 0,
    auctionPlatforms: 0,
});

function country(code: string, dealers: number, auctionHouses = 0, estimate?: number) {
    return {
        country: code,
        sources: counts(dealers, auctionHouses),
        withoutSubdivision: counts(dealers, auctionHouses),
        bySubdivision: [],
        ...(estimate !== undefined && {
            estimatedEligible: { dealers: estimate },
            estimatedAt: "2026-12-01T09:00:00Z",
        }),
    };
}

function coverageBody(auctionHouses = 0): PublicListingSourceCoverageData {
    return {
        asOf: "2026-12-08T12:00:00Z",
        total: counts(1480, auctionHouses),
        withoutCountry: counts(28),
        byCountry: [
            // An estimate without a monitored dealer: not a country we monitor.
            country("AT", 0, 0, 30),
            country("CH", 56, 0, 40),
            country("DE", 1200, auctionHouses, 1000),
            country("FR", 149, 0, 1100),
            country("JP", 47),
        ],
    };
}

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": status < 400 ? "application/json" : "application/problem+json" },
    });
}

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
const originalConfig = client.getConfig();
let queryClient: QueryClient;

function respond(response: () => Response) {
    fetchMock.mockImplementation(async (request) => {
        const url = new URL(request.url);
        if (url.pathname === "/v1/listing-sources/coverage") return response();
        return json({ status: 404, title: "Not found", type: "about:blank" }, 404);
    });
}

function section(ui = <CoverageSection />) {
    return <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>;
}

function figureFor(label: string) {
    return screen.getByText(label).closest("dt")?.nextElementSibling;
}

beforeEach(() => {
    fetchMock.mockReset();
    client.setConfig({ baseUrl: "https://api.test", fetch: fetchMock as typeof fetch });
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
    client.setConfig({ baseUrl: originalConfig.baseUrl, fetch: originalConfig.fetch });
    queryClient.clear();
});

describe("CoverageSection", () => {
    it("introduces chapter IV with a lead that names no figure and links to the directory", () => {
        respond(() => json(coverageBody()));
        render(section());

        const chapter = screen.getByRole("region", { name: "Wo Aura Historia heute sucht." });
        expect(within(chapter).getByText("IV — Abdeckung")).toBeInTheDocument();
        expect(
            within(chapter).getByText(
                /^Wir indexieren das Online-Angebot von Kunst- und Antiquitäten-Händlern/,
            ),
        ).not.toHaveTextContent(/\d/);
        expect(within(chapter).getByRole("link", { name: "Anbieter durchsuchen" })).toHaveAttribute(
            "href",
            "/de/providers",
        );
        expect(
            within(chapter).getByRole("link", { name: "Zahlen und alle Länder im Überblick" }),
        ).toHaveAttribute("href", "/de/providers");
        // The teaser is hidden from assistive technology, so the caption carries the explainer.
        expect(within(chapter).getByRole("button", { name: "So schätzen wir" })).toHaveAttribute(
            "aria-haspopup",
            "dialog",
        );
        expect(chapter.querySelector("#coverage")).not.toBeNull();
    });

    it("shows the monitored figures from the coverage snapshot once it loads", async () => {
        respond(() => json(coverageBody()));
        const { container } = render(section());

        expect(container.querySelector("dl")).toBeNull();
        expect(container.querySelector("[aria-hidden] .animate-pulse")).not.toBeNull();
        expect(await screen.findByText("Erfasste Händler")).toBeInTheDocument();
        expect(container.querySelector("[aria-hidden] .animate-pulse")).toBeNull();
        expect(figureFor("Erfasste Händler")).toHaveTextContent("1.480");
        // Countries with at least one monitored dealer.
        expect(figureFor("Erfasste Länder")).toHaveTextContent("4");
        const auctionHouses = figureFor("Auktionshäuser · noch nicht erfasst");
        expect(auctionHouses).toHaveTextContent("0");
        expect(auctionHouses).toHaveClass("text-ink-muted");
        // The teaser gets the snapshot: its footnote, held hidden while loading, now shows.
        expect(
            within(container.querySelector("figure") as HTMLElement).getByText(
                "Gezählt werden nur Händler, deren Angebote wir derzeit erfassen",
            ),
        ).not.toHaveClass("invisible");
    });

    it("labels auction houses as monitored once there are some", async () => {
        respond(() => json(coverageBody(12)));
        render(section());

        expect(await screen.findByText("Erfasste Auktionshäuser")).toBeInTheDocument();
        expect(figureFor("Erfasste Auktionshäuser")).toHaveTextContent("12");
        expect(figureFor("Erfasste Auktionshäuser")).not.toHaveClass("text-ink-muted");
    });

    it("leaves the figures out when the snapshot cannot be read, never showing zeros", async () => {
        respond(() => json({ status: 503, title: "Unavailable", type: "about:blank" }, 503));
        const { container } = render(section());

        expect(container.querySelector("[aria-hidden] .animate-pulse")).not.toBeNull();
        await waitFor(() =>
            expect(container.querySelector("[aria-hidden] .animate-pulse")).toBeNull(),
        );
        expect(container.querySelector("dl")).toBeNull();
        // The map still draws its outlines.
        expect(container.querySelector("figure svg path")).not.toBeNull();
    });

    it("renders the same server markup whatever the cache holds: text, skeleton and outlines", () => {
        const empty = renderToString(section());
        queryClient.setQueryData(providerDirectoryQueryKeys.coverage(), coverageBody());
        const cached = renderToString(section());

        expect(cached).toBe(empty);
        expect(empty).toContain("Wo Aura Historia");
        expect(empty).toContain("animate-pulse");
        expect(empty).not.toContain("Erfasste Händler");
        expect(empty).not.toContain("1.480");
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

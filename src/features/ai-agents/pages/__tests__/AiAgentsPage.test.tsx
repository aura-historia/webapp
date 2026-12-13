import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    AI_AGENTS_SECTION_IDS,
    MCP_SERVER_URL,
} from "@/features/ai-agents/config/aiAgentsPage.data.ts";
import { AiAgentsPage } from "@/features/ai-agents/pages/AiAgentsPage";
import { renderWithRouter } from "@/test/utils";

const mocks = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));

async function renderPage() {
    await act(async () => {
        renderWithRouter(<AiAgentsPage />);
    });
}

function mockClipboard(writeText: (text: string) => Promise<void>) {
    Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: vi.fn(writeText) },
    });
    return navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
}

describe("AiAgentsPage", () => {
    beforeEach(() => {
        window.location.hash = "";
        mocks.toastError.mockReset();
    });

    afterEach(() => {
        window.location.hash = "";
    });

    it("renders the hero, the server address and the chapters in order", async () => {
        await renderPage();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Durchsuchen Sie den Markt mit Ihrem KI-Assistenten",
            }),
        ).toBeInTheDocument();
        expect(screen.getAllByText(MCP_SERVER_URL).length).toBeGreaterThan(0);
        expect(
            screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
        ).toEqual([
            "Suche, Merkliste und Benachrichtigungen aus Ihrem Assistenten",
            "Verbinden Sie Ihren Assistenten",
            "Was Ihr Assistent in Ihrem Konto tun darf",
            "Sie kaufen beim Anbieter",
        ]);
    });

    it("links every chapter from the hero navigation", async () => {
        await renderPage();

        const navigation = screen.getByRole("navigation", { name: "Auf dieser Seite" });
        expect(
            within(navigation)
                .getAllByRole("link")
                .map((link) => link.getAttribute("href")),
        ).toEqual(Object.values(AI_AGENTS_SECTION_IDS).map((id) => `#${id}`));
        for (const id of Object.values(AI_AGENTS_SECTION_IDS)) {
            expect(document.getElementById(id)).toBeInTheDocument();
        }
    });

    it("keeps every assistant's panel in the markup and shows Claude first", async () => {
        await renderPage();

        const tabs = screen.getAllByRole("tab");
        expect(tabs.map((tab) => tab.textContent)).toEqual([
            "Claude",
            "ChatGPT",
            "Muse",
            "GeminiBald, bald verfügbar",
            "GrokBald, bald verfügbar",
        ]);
        expect(tabs[0]).toHaveAttribute("aria-selected", "true");
        for (const id of ["claude", "chatgpt", "muse", "gemini", "grok"]) {
            expect(document.getElementById(`connect-${id}`)).toBeInTheDocument();
        }
        expect(document.getElementById("connect-claude")).not.toHaveAttribute("hidden");
        expect(document.getElementById("connect-chatgpt")).toHaveAttribute("hidden");

        const steps = within(screen.getByRole("list", { name: "Schritte für Claude" }));
        expect(steps.getAllByRole("listitem")).toHaveLength(3);
    });

    it("marks a published app as available and links its public directory listing", async () => {
        await renderPage();

        const claude = within(document.getElementById("connect-claude") as HTMLElement);
        expect(claude.getByText("Jetzt verfügbar")).toBeInTheDocument();
        const listing = claude.getByRole("link", {
            name: /^In Claudes Verzeichnis ansehen\s*\(öffnet in neuem Tab\)$/,
        });
        expect(listing).toHaveAttribute("href", "https://claude.ai/directory/aura-historia");
        expect(listing).toHaveAttribute("target", "_blank");
        expect(listing).toHaveAttribute("rel", "noopener noreferrer");
        // No address to copy in the steps: the hero keeps the one address field.
        expect(screen.getAllByRole("button", { name: "Adresse kopieren" })).toHaveLength(1);

        fireEvent.click(screen.getByRole("tab", { name: "ChatGPT" }));
        const chatgpt = within(document.getElementById("connect-chatgpt") as HTMLElement);
        expect(chatgpt.getByRole("link", { name: /Plugin-Verzeichnis/ })).toHaveAttribute(
            "href",
            "https://chatgpt.com/plugins/plugin_asdk_app_6af43ac294708191b7a6d11b087f823b",
        );

        // Muse lists connectors only inside its app: steps, but no link.
        fireEvent.click(screen.getByRole("tab", { name: "Muse" }));
        const muse = within(document.getElementById("connect-muse") as HTMLElement);
        expect(muse.getByText("Jetzt verfügbar")).toBeInTheDocument();
        expect(muse.queryByRole("link")).not.toBeInTheDocument();
        expect(
            within(muse.getByRole("list", { name: "Schritte für Muse" })).getAllByRole("listitem"),
        ).toHaveLength(3);
    });

    it("switches tabs by click and with the arrow keys", async () => {
        await renderPage();

        fireEvent.click(screen.getByRole("tab", { name: "ChatGPT" }));
        expect(screen.getByRole("tab", { name: "ChatGPT" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        expect(document.getElementById("connect-chatgpt")).not.toHaveAttribute("hidden");

        fireEvent.keyDown(screen.getByRole("tab", { name: "ChatGPT" }), { key: "ArrowRight" });
        const muse = screen.getByRole("tab", { name: "Muse" });
        expect(muse).toHaveAttribute("aria-selected", "true");
        expect(muse).toHaveFocus();

        fireEvent.keyDown(muse, { key: "Home" });
        expect(screen.getByRole("tab", { name: "Claude" })).toHaveFocus();

        fireEvent.keyDown(screen.getByRole("tab", { name: "Claude" }), { key: "End" });
        expect(screen.getByRole("tab", { name: /^Grok/ })).toHaveAttribute("aria-selected", "true");

        fireEvent.keyDown(screen.getByRole("tab", { name: /^Grok/ }), { key: "ArrowRight" });
        expect(screen.getByRole("tab", { name: "Claude" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("shows an app in development without steps and points to the published apps", async () => {
        await renderPage();

        fireEvent.click(screen.getByRole("tab", { name: /^Grok/ }));
        const panel = within(document.getElementById("connect-grok") as HTMLElement);
        expect(panel.getByText("Unsere App für Grok ist", { exact: false })).toBeInTheDocument();
        expect(panel.queryByRole("list")).not.toBeInTheDocument();
        expect(panel.getAllByRole("button").map((button) => button.textContent)).toEqual([
            "Claude",
            "ChatGPT",
            "Muse",
        ]);

        fireEvent.click(panel.getByRole("button", { name: "ChatGPT" }));
        expect(screen.getByRole("tab", { name: "ChatGPT" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("selects the assistant named in the URL fragment after mount", async () => {
        window.location.hash = "#connect-chatgpt";
        Element.prototype.scrollIntoView = vi.fn();

        await renderPage();

        expect(screen.getByRole("tab", { name: "ChatGPT" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("follows a fragment change after mount", async () => {
        Element.prototype.scrollIntoView = vi.fn();
        await renderPage();

        await act(async () => {
            window.location.hash = "#connect-gemini";
            window.dispatchEvent(new HashChangeEvent("hashchange"));
        });

        expect(screen.getByRole("tab", { name: /^Gemini/ })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("shows the error when the browser has no clipboard", async () => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
        await renderPage();

        const [heroCopy] = screen.getAllByRole("button", { name: "Adresse kopieren" });
        await act(async () => {
            fireEvent.click(heroCopy);
        });

        expect(mocks.toastError).toHaveBeenCalledTimes(1);
    });

    it("copies the address and confirms it", async () => {
        const writeText = mockClipboard(() => Promise.resolve());
        await renderPage();

        const [heroCopy] = screen.getAllByRole("button", { name: "Adresse kopieren" });
        await act(async () => {
            fireEvent.click(heroCopy);
        });

        expect(writeText).toHaveBeenCalledWith(MCP_SERVER_URL);
        expect(screen.getByRole("button", { name: "Adresse kopiert" })).toBeInTheDocument();
        expect(
            screen.getAllByRole("status").filter((region) => region.textContent !== ""),
        ).toHaveLength(1);
        expect(mocks.toastError).not.toHaveBeenCalled();
    });

    it("selects the address and shows an error when the clipboard is refused", async () => {
        mockClipboard(() => Promise.reject(new Error("denied")));
        await renderPage();

        const [heroCopy] = screen.getAllByRole("button", { name: "Adresse kopieren" });
        await act(async () => {
            fireEvent.click(heroCopy);
        });

        expect(mocks.toastError).toHaveBeenCalledWith("Kopieren nicht möglich", {
            description:
                "Ihr Browser hat die Zwischenablage blockiert. Markieren Sie den Text und kopieren Sie ihn selbst.",
        });
        expect(window.getSelection()?.toString()).toBe(MCP_SERVER_URL);
    });

    it("links to connected apps, the privacy policy, search and the agent documents", async () => {
        await renderPage();

        expect(screen.getByRole("link", { name: /Verbundene Apps öffnen/ })).toHaveAttribute(
            "href",
            "/de/partners/access-tokens#partner-connected-apps",
        );
        expect(screen.getByRole("link", { name: "Datenschutzhinweisen" })).toHaveAttribute(
            "href",
            "/de/privacy",
        );
        expect(screen.getByRole("link", { name: /Den Markt durchsuchen/ })).toHaveAttribute(
            "href",
            "/de/search",
        );
        expect(screen.getByRole("link", { name: "auth.md" })).toHaveAttribute("href", "/auth.md");
        expect(screen.getByRole("link", { name: "llms.txt" })).toHaveAttribute("href", "/llms.txt");
    });
});

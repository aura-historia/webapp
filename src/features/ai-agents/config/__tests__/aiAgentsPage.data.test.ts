import { describe, expect, it } from "vitest";

import {
    ASSISTANT_SETUPS,
    assistantFromHash,
    assistantPanelAnchor,
} from "@/features/ai-agents/config/aiAgentsPage.data.ts";

describe("aiAgentsPage data", () => {
    it("lists the published apps first, then the apps in development", () => {
        expect(ASSISTANT_SETUPS.map((assistant) => assistant.id)).toEqual([
            "claude",
            "chatgpt",
            "muse",
            "gemini",
            "grok",
        ]);
        expect(
            ASSISTANT_SETUPS.filter((assistant) => assistant.steps.length > 0).map(
                (assistant) => assistant.id,
            ),
        ).toEqual(["claude", "chatgpt", "muse"]);
    });

    it("links a public directory listing only for a published app", () => {
        for (const assistant of ASSISTANT_SETUPS) {
            if (assistant.directoryHref) {
                expect(assistant.steps.length).toBeGreaterThan(0);
                expect(assistant.directoryHref).toMatch(/^https:\/\//);
            }
        }
        expect(
            ASSISTANT_SETUPS.filter((assistant) => assistant.directoryHref).map(
                (assistant) => assistant.id,
            ),
        ).toEqual(["claude", "chatgpt"]);
    });

    it("maps a panel fragment back to its assistant", () => {
        expect(assistantPanelAnchor("chatgpt")).toBe("connect-chatgpt");
        expect(assistantFromHash("#connect-grok")).toBe("grok");
        expect(assistantFromHash("connect-claude")).toBe("claude");
        expect(assistantFromHash("#connect")).toBeUndefined();
        expect(assistantFromHash("")).toBeUndefined();
    });
});

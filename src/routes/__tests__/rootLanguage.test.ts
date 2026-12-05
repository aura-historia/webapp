import { describe, expect, it, vi } from "vitest";
import { createRouterI18n } from "@/i18n/routerI18n.ts";

vi.mock("@/features/preferences/server/preferences.ts", () => ({
    getServerPreferences: vi.fn(async () => {
        throw new Error("preferences unavailable");
    }),
}));
vi.mock("@/lib/server/timezone.ts", () => ({ getServerTimezone: vi.fn(async () => "UTC") }));
vi.mock("@/lib/server/amplify.ts", () => ({
    getServerUser: vi.fn(async () => ({ user: null, authenticated: false })),
}));

const { Route } = await import("@/routes/__root.tsx");

type RootBeforeLoad = (options: {
    location: { pathname: string; href: string };
    context: { i18n: ReturnType<typeof createRouterI18n> };
}) => Promise<unknown>;

describe("the root route's language", () => {
    it("is set from the URL before the server calls, so an error page keeps it (#1410)", async () => {
        const i18n = createRouterI18n(true);
        await i18n.changeLanguage("en");
        const beforeLoad = Route.options.beforeLoad as unknown as RootBeforeLoad;

        await expect(
            beforeLoad({
                location: { pathname: "/fr/shops/x", href: "/fr/shops/x" },
                context: { i18n },
            }),
        ).rejects.toThrow("preferences unavailable");

        expect(i18n.language).toBe("fr");
    });
});

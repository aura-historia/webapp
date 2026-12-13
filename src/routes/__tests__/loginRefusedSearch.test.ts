import { describe, expect, it, vi } from "vitest";

vi.mock("aws-amplify/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/server/amplify.ts", () => ({
    getServerUser: vi.fn().mockResolvedValue({ user: null, authenticated: false }),
}));
vi.mock("@/amplify-config", () => ({}));

const { Route } = await import("@/routes/$lng.login.tsx");

const validateSearch = Route.options.validateSearch as (search: Record<string, unknown>) => {
    refused?: string;
};

describe("the login route's refused search parameter", () => {
    it.each(["localPartNotAscii", "invalid", "disposableEmail"])(
        "keeps %s, which the sign-up step explains",
        (refused) => {
            expect(validateSearch({ mode: "sign-up", refused }).refused).toBe(refused);
        },
    );

    it.each([
        ["an unconverted international domain", "domainNotPunycode"],
        ["a value it does not know", "somethingElse"],
        ["a number", 1],
        ["a list", ["disposableEmail"]],
    ])("drops %s", (_, refused) => {
        expect(validateSearch({ mode: "sign-up", refused }).refused).toBeUndefined();
    });
});

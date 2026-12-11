import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import { authEmailSchema } from "@/features/authentication/lib/authEmailSchema.ts";

const t = ((key: string) => key) as unknown as TFunction;

function issues(result: { success: boolean; error?: { issues: { message: string }[] } }) {
    return result.error?.issues.map((issue) => issue.message) ?? [];
}

describe("authEmailSchema", () => {
    it("parses to the normalised address sent to Cognito", () => {
        expect(authEmailSchema(t).parse(" Jane@Müller-Antik.example ")).toBe(
            "jane@xn--mller-antik-thb.example",
        );
        expect(authEmailSchema(t).parse("post@домен.рф")).toBe("post@xn--d1acufc.xn--p1ai");
    });

    it("refuses an address that is not valid", () => {
        for (const value of ["", "jane", "jane@", "jane@example", "jane@mü ller.de"]) {
            expect(issues(authEmailSchema(t).safeParse(value))).toEqual([
                "validation.email.invalid",
            ]);
        }
    });

    it("explains a non-ASCII local part on sign-up, with that message alone", () => {
        const schema = authEmailSchema(t, { explainNonAsciiLocalPart: true });

        expect(issues(schema.safeParse("jürgen@gmx.de"))).toEqual([
            "auth.errors.emailLocalPartNotAscii",
        ]);
        expect(issues(schema.safeParse("jürgen@müller.de"))).toEqual([
            "auth.errors.emailLocalPartNotAscii",
        ]);
    });

    it("calls a non-ASCII local part invalid where nothing is created", () => {
        expect(issues(authEmailSchema(t).safeParse("jürgen@gmx.de"))).toEqual([
            "validation.email.invalid",
        ]);
    });

    it("leaves a value without @ to the invalid message on sign-up", () => {
        const schema = authEmailSchema(t, { explainNonAsciiLocalPart: true });
        expect(issues(schema.safeParse("jürgen"))).toEqual(["validation.email.invalid"]);
    });
});

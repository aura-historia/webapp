import { describe, expect, it } from "vitest";
import { formatEmailForDisplay } from "@/lib/emailDisplay.ts";

describe("formatEmailForDisplay", () => {
    it("shows a punycode domain in its Unicode form", () => {
        expect(formatEmailForDisplay("jane@xn--mller-antik-thb.example")).toBe(
            "jane@müller-antik.example",
        );
        expect(formatEmailForDisplay("post@xn--d1acufc.xn--p1ai")).toBe("post@домен.рф");
    });

    it("leaves an ASCII domain untouched", () => {
        expect(formatEmailForDisplay("jane@example.com")).toBe("jane@example.com");
        expect(formatEmailForDisplay("Jane@Example.com")).toBe("Jane@Example.com");
    });

    it("never touches the part before the @", () => {
        expect(formatEmailForDisplay("xn--mller-kva@example.com")).toBe(
            "xn--mller-kva@example.com",
        );
    });

    it("keeps a label that is not valid punycode as stored", () => {
        expect(formatEmailForDisplay("jane@xn--a.de")).toBe("jane@xn--a.de");
        expect(formatEmailForDisplay("jane@xn--zzzzzzzzzzzzzzzzzzzzzzzz.de")).toBe(
            "jane@xn--zzzzzzzzzzzzzzzzzzzzzzzz.de",
        );
    });

    it("keeps a value without @ as it is", () => {
        expect(formatEmailForDisplay("xn--mller-kva.de")).toBe("xn--mller-kva.de");
    });
});

import { describe, expect, it } from "vitest";

import { normalizeEmail } from "../normalizeEmail";

describe("normalizeEmail", () => {
    it("lowercases the address so it matches the case-sensitive Cognito username", () => {
        expect(normalizeEmail("User@Example.com")).toBe("user@example.com");
        expect(normalizeEmail("USER@EXAMPLE.COM")).toBe("user@example.com");
    });

    it("strips surrounding whitespace left by autofill and copy-paste", () => {
        expect(normalizeEmail("  User@Example.com \n")).toBe("user@example.com");
    });

    it("leaves an already normalized address untouched", () => {
        expect(normalizeEmail("user@example.com")).toBe("user@example.com");
    });

    it("keeps an empty value empty rather than inventing an address", () => {
        expect(normalizeEmail("   ")).toBe("");
    });

    it("converts an international domain to punycode", () => {
        expect(normalizeEmail(" Jane@Müller-Antik.example ")).toBe(
            "jane@xn--mller-antik-thb.example",
        );
        expect(normalizeEmail("info@müller-antiquitäten.de")).toBe(
            "info@xn--mller-antiquitten-3qb65b.de",
        );
        expect(normalizeEmail("post@домен.рф")).toBe("post@xn--d1acufc.xn--p1ai");
    });

    it("maps fullwidth letters in the domain the way the backend does", () => {
        expect(normalizeEmail("jane@ｅｘａｍｐｌｅ.com")).toBe("jane@example.com");
    });

    it.each([
        ["zero-width space", "200B"],
        ["zero-width non-joiner", "200C"],
        ["zero-width joiner", "200D"],
        ["word joiner", "2060"],
        ["byte order mark", "FEFF"],
        ["soft hyphen", "00AD"],
    ])("removes a pasted %s anywhere in an ASCII address", (_name, code) => {
        const invisible = String.fromCharCode(Number.parseInt(code, 16));
        expect(
            normalizeEmail(`${invisible}ja${invisible}ne@exa${invisible}mple.com${invisible}`),
        ).toBe("jane@example.com");
    });

    it.each([
        ["zero-width space", "200B"],
        ["word joiner", "2060"],
        ["byte order mark", "FEFF"],
        ["soft hyphen", "00AD"],
    ])("removes a pasted %s inside an international domain", (_name, code) => {
        const invisible = String.fromCharCode(Number.parseInt(code, 16));
        expect(normalizeEmail(`jane@mül${invisible}ler.de`)).toBe("jane@xn--mller-kva.de");
    });

    it("keeps a joiner an international domain needs, as the backend does", () => {
        // Persian: the zero-width non-joiner is part of the domain name.
        expect(normalizeEmail("info@می\u200Cخواهم.ir")).toBe("info@xn--mgbn2ecje63gr19l.ir");
    });

    it("leaves a stray joiner in an international domain for validation to refuse", () => {
        expect(normalizeEmail("jane@mül\u200Cler.de")).toBe("jane@mül\u200Cler.de");
    });

    it("lowercases an international domain by the IDNA mapping, not toLowerCase", () => {
        // toLowerCase() first would turn the final Σ into ς: xn--1-ylb5c.gr.
        expect(normalizeEmail("jane@ΑΣ1.gr")).toBe("jane@xn--1-ylb8c.gr");
        // How ẞ maps depends on the Unicode version of the IDNA tables (ss before 15.1, ß
        // since), so it is compared with the runtime's own host parser.
        expect(normalizeEmail("jane@ẞ.de")).toBe(`jane@${new URL("http://ẞ.de").hostname}`);
    });

    it("only trims and lowercases an ASCII address", () => {
        expect(normalizeEmail(" Jane.Doe+Art@Example.CO.UK ")).toBe("jane.doe+art@example.co.uk");
        expect(normalizeEmail("jane@xn--mller-kva.de")).toBe("jane@xn--mller-kva.de");
    });

    it("leaves a non-ASCII local part for validation to refuse", () => {
        expect(normalizeEmail("Jürgen@GMX.de")).toBe("jürgen@gmx.de");
        expect(normalizeEmail("jürgen@müller.de")).toBe("jürgen@xn--mller-kva.de");
    });

    it("converts only the part after the last @", () => {
        expect(normalizeEmail("a@b@müller.de")).toBe("a@b@xn--mller-kva.de");
    });

    it.each([
        "jane@mü ller.de",
        "jane@müller.de/path",
        "jane@müller.de?x",
        "jane@müller.de#x",
        "jane@müller.de:80",
        "jane@mü%6cler.de",
        "jane@mü\\ller.de",
        "jane@ü.123",
    ])("keeps %s unchanged when the domain cannot be converted safely", (input) => {
        expect(normalizeEmail(input)).toBe(input);
    });

    it("keeps an address without @ as typed", () => {
        expect(normalizeEmail(" Müller ")).toBe("müller");
    });
});

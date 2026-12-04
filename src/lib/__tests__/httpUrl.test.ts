import { describe, expect, it } from "vitest";
import { parseHttpUrl } from "../httpUrl.ts";

describe("parseHttpUrl", () => {
    it.each([
        "https://dealer.example/item/1",
        "http://dealer.example/image.jpg",
        "HTTPS://DEALER.EXAMPLE/a",
    ])("accepts %s", (value) => {
        expect(parseHttpUrl(value)?.href).toBe(new URL(value).href);
    });

    it.each([
        "javascript:alert(1)",
        " javascript:alert(1)",
        "JaVaScRiPt:alert(1)",
        "data:image/svg+xml,<svg></svg>",
        "vbscript:msgbox(1)",
        "ftp://dealer.example/file",
        "//dealer.example/protocol-relative",
        "/relative/path",
        "not a url",
        "",
        null,
        undefined,
    ])("rejects %s", (value) => {
        expect(parseHttpUrl(value)).toBeUndefined();
    });
});

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { I18nextProvider, useTranslation } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n/i18n.ts";
import { createRouterI18n } from "@/i18n/routerI18n.ts";

// The real instance with every locale, not the German-only test instance.
vi.unmock("@/i18n/i18n.ts");
vi.unmock("@/i18n/i18n");

/** Lets other pending work run, as a server does while a request awaits data. */
const yieldToOtherRequests = () => new Promise((resolve) => setTimeout(resolve, 0));

function SkipLink() {
    const { t, i18n: instance } = useTranslation();
    return createElement("a", { lang: instance.language }, t("common.skipToContent"));
}

/** One server request: set the URL's language, wait for data, then render. */
async function renderRequest(language: string): Promise<string> {
    const requestI18n = createRouterI18n(true);
    await requestI18n.changeLanguage(language);
    await yieldToOtherRequests();
    return renderToString(
        createElement(I18nextProvider, { i18n: requestI18n }, createElement(SkipLink)),
    );
}

describe("createRouterI18n", () => {
    afterEach(async () => {
        await i18n.changeLanguage("de");
    });

    it("keeps the global instance in the browser", () => {
        expect(createRouterI18n(false)).toBe(i18n);
    });

    it("gives each server request its own instance with the shared translations", () => {
        const requestI18n = createRouterI18n(true);

        expect(requestI18n).not.toBe(i18n);
        expect(requestI18n.getResourceBundle("fr", "translation")).toBe(
            i18n.getResourceBundle("fr", "translation"),
        );
    });

    it("does not let one request's language change another request's instance", async () => {
        await i18n.changeLanguage("de");
        const german = createRouterI18n(true);
        const french = createRouterI18n(true);

        await german.changeLanguage("de");
        await french.changeLanguage("fr");

        expect(german.language).toBe("de");
        expect(french.language).toBe("fr");
        expect(i18n.language).toBe("de");
    });

    it("renders overlapping requests each in its own language (#1410)", async () => {
        const requests = Array.from({ length: 10 }, (_, index) =>
            renderRequest(index % 2 === 0 ? "de" : "fr"),
        );
        const pages = await Promise.all(requests);

        const germanSkipLink = i18n.getFixedT("de")("common.skipToContent");
        const frenchSkipLink = i18n.getFixedT("fr")("common.skipToContent");
        expect(germanSkipLink).not.toBe(frenchSkipLink);
        pages.forEach((page, index) => {
            const expected =
                index % 2 === 0
                    ? `<a lang="de">${germanSkipLink}</a>`
                    : `<a lang="fr">${frenchSkipLink}</a>`;
            expect(page).toBe(expected);
        });
    });
});

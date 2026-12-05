import { renderToString } from "react-dom/server";
import { useTranslation } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n/i18n.ts";
import { getContext, Provider } from "@/integrations/tanstack-query/root-provider.tsx";
import { Route as LanguageRoute } from "@/routes/$lng.tsx";

// The real instance with every locale, not the German-only test instance.
vi.unmock("@/i18n/i18n.ts");
vi.unmock("@/i18n/i18n");

type BeforeLoad = (options: {
    params: { lng: string };
    context: ReturnType<typeof getContext>;
}) => Promise<unknown>;

const languageBeforeLoad = LanguageRoute.options.beforeLoad as unknown as BeforeLoad;

function LanguageProbe() {
    const { i18n: instance, t } = useTranslation();
    return (
        <span lang={instance.language} data-shared={String(instance === i18n)}>
            {t("common.skipToContent")}
        </span>
    );
}

/** One server request through the router's context, `/$lng` and the app's providers. */
async function serverRequest(language: string): Promise<string> {
    const context = getContext();
    await languageBeforeLoad({ params: { lng: language }, context });
    await new Promise((resolve) => setTimeout(resolve, 0));
    return renderToString(
        <Provider queryClient={context.queryClient} i18n={context.i18n}>
            <LanguageProbe />
        </Provider>,
    );
}

describe("the router's i18n wiring (#1410)", () => {
    beforeEach(async () => {
        await i18n.changeLanguage("en");
        // Render as the server does: a Worker has no `window`.
        vi.stubGlobal("window", undefined);
    });

    afterEach(async () => {
        vi.unstubAllGlobals();
        await i18n.changeLanguage("de");
    });

    it("gives each server router context its own instance", () => {
        const first = getContext().i18n;
        const second = getContext().i18n;

        expect(first).not.toBe(i18n);
        expect(second).not.toBe(first);
    });

    it("switches only the request's instance in `/$lng`", async () => {
        const context = getContext();

        await languageBeforeLoad({ params: { lng: "fr" }, context });

        expect(context.i18n.language).toBe("fr");
        expect(i18n.language).toBe("en");
    });

    it("renders overlapping requests each in their own language through the providers", async () => {
        const languages = ["de", "fr", "it", "es", "de", "fr"];
        const pages = await Promise.all(languages.map(serverRequest));

        pages.forEach((page, index) => {
            const language = languages[index];
            expect(page).toContain(`lang="${language}"`);
            expect(page).toContain('data-shared="false"');
            expect(page).toContain(`>${i18n.getFixedT(language)("common.skipToContent")}<`);
        });
        expect(i18n.language).toBe("en");
    });
});

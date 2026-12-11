import { beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n/i18n.ts";
import { makePublicListingSource } from "@/test/fixtures.ts";
import { generateShopHeadMeta } from "../shopHeadMeta.ts";

vi.mock("@/env.ts", () => ({ env: { VITE_APP_URL: "https://aura-historia.com" } }));

describe("generateShopHeadMeta", () => {
    beforeAll(async () => {
        await i18n.changeLanguage("de");
    });

    it("titles the page with the source and the brand only", () => {
        const head = generateShopHeadMeta(makePublicListingSource(), {
            lng: "de",
            shopSlugId: "antique-store",
        });

        expect(head.meta).toContainEqual({ title: "Antique Store | Aura Historia" });
        expect(head.links[0]).toEqual({
            rel: "canonical",
            href: "https://aura-historia.com/de/providers/antique-store",
        });
    });

    it("follows the URL's language, not the shared instance's (#1410)", async () => {
        // On the server the shared instance may hold another request's language.
        await i18n.changeLanguage("fr");
        try {
            const head = generateShopHeadMeta(makePublicListingSource(), {
                lng: "de",
                shopSlugId: "antique-store",
            });

            expect(head.links[0]).toEqual({
                rel: "canonical",
                href: "https://aura-historia.com/de/providers/antique-store",
            });
            expect(JSON.parse(head.scripts[0].children)).toMatchObject({ inLanguage: "de" });
        } finally {
            await i18n.changeLanguage("de");
        }
    });

    it("describes the page with the source name, unescaped", () => {
        const head = generateShopHeadMeta(makePublicListingSource({ name: "Smith & Sons" }), {
            lng: "de",
            shopSlugId: "smith-sons",
        });
        const description = head.meta.find(
            (tag): tag is { name: string; content: string } =>
                "name" in tag && tag.name === "description",
        )?.content;

        expect(description).toContain("Smith & Sons");
        expect(description).not.toContain("&amp;");
    });

    it("publishes a CollectionPage about the source with only public fields", () => {
        const source = makePublicListingSource({ image: "https://example.com/logo.png" });
        const head = generateShopHeadMeta(source, { lng: "de", shopSlugId: "antique-store" });
        const jsonLd = JSON.parse(head.scripts[0].children);

        expect(jsonLd).toMatchObject({
            "@type": "CollectionPage",
            name: "Antique Store",
            url: "https://aura-historia.com/de/providers/antique-store",
            inLanguage: "de",
            isPartOf: { "@id": "https://aura-historia.com/#website" },
            about: {
                "@type": "Organization",
                name: "Antique Store",
                image: "https://example.com/logo.png",
                sameAs: "https://example.com",
            },
        });
        expect(JSON.stringify(jsonLd)).not.toContain(source.operatorName);
        // The canonical address stays untagged; only outbound clicks use the view link.
        expect(source.viewLink?.url).toContain("utm_source=aura_historia");
        expect(JSON.stringify(jsonLd)).not.toContain("utm_source");
        // A non-partner's own image is not named as the link-preview image.
        expect(JSON.stringify(head.meta)).not.toContain("https://example.com/logo.png");
    });

    it("names a partner's own image as the link-preview image", () => {
        const source = makePublicListingSource({
            image: "https://example.com/logo.png",
            partner: true,
        });
        const head = generateShopHeadMeta(source, { lng: "de", shopSlugId: "antique-store" });

        expect(head.meta).toContainEqual({
            property: "og:image",
            content: "https://example.com/logo.png",
        });
        expect(head.meta).toContainEqual({ property: "og:image:alt", content: "Antique Store" });
        expect(head.meta).toContainEqual({
            name: "twitter:image",
            content: "https://example.com/logo.png",
        });
    });

    it("leaves the banner's image tags to the root when the source has no image", () => {
        const head = generateShopHeadMeta(makePublicListingSource({ image: undefined }), {
            lng: "de",
            shopSlugId: "antique-store",
        });
        const names = head.meta.map((tag) =>
            "name" in tag ? tag.name : "property" in tag ? tag.property : "title",
        );

        expect(names).not.toContain("og:image");
        expect(names).not.toContain("og:image:alt");
    });

    it("emits no structured data before the source has loaded", () => {
        expect(
            generateShopHeadMeta(undefined, { lng: "de", shopSlugId: "antique-store" }).scripts,
        ).toEqual([]);
    });
});

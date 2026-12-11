import type { PlaceLocative } from "@/data/internal/geography/PlaceLocative.ts";
import { env } from "@/env.ts";
import {
    type PlaceTrail,
    placeAncestors,
    placeOf,
    placeSegments,
} from "@/features/provider-directory/lib/placeDirectory.ts";
import i18n from "@/i18n/i18n.ts";
import { SUPPORTED_LANGUAGES } from "@/i18n/languages.ts";
import { localizePathname } from "@/i18n/routing.ts";
import { loadPlaceSlugs } from "@/data/internal/geography/PlaceReference.ts";
import { BANNER_IMAGE_URL } from "@/lib/seo/seoConstants.ts";
import { generateLocalizedHreflangLinks } from "@/lib/seo/hreflangLinks.ts";
import { type JsonLdScript, jsonLdScript } from "@/lib/seo/jsonLd.ts";
import { formatNumber } from "@/lib/utils.ts";

/** What a place page's `head` needs, from its loader: plain data, as SSR serializes it. */
export type PlacePageHeadData = {
    readonly trail: PlaceTrail;
    /** "in Bavaria", "in der Schweiz": the place after a preposition, in the page language. */
    readonly locative: PlaceLocative;
    /** Monitored dealers in the place, nested places included; absent without a snapshot. */
    readonly dealers?: number;
    /**
     * Whether the place has monitored dealers by the snapshot. A place without them, or whose
     * snapshot could not be read, is kept out of search results until it has.
     */
    readonly indexable: boolean;
    /**
     * The page's path in each supported language, without the language prefix
     * (`/providers/in/deutschland/bayern`), for hreflang. Read on the server only; a page without
     * it (a client navigation) emits no hreflang, which only crawlers read.
     */
    readonly alternates?: Readonly<Record<string, string>>;
};

type HeadMeta = {
    meta: Array<
        | { title: string }
        | { name: string; content: string }
        | { property: string; content: string }
    >;
    links: Array<{ rel: string; href: string; hrefLang?: string }>;
    scripts: JsonLdScript[];
};

function siteUrl(): string {
    return (env.VITE_APP_URL ?? "https://aura-historia.com").replace(/\/$/, "");
}

/** The place page's path without its language: `/providers/in/germany/bavaria`. */
export function placePath(trail: PlaceTrail): string {
    return `/providers/in/${placeSegments(trail).join("/")}`;
}

/** The absolute URL of a place page, or of the directory without a trail, in `language`. */
function pageUrl(language: string, path: string): string {
    return `${siteUrl()}${localizePathname(path, language)}`;
}

/**
 * The page's path in every supported language, from the codes of `trail`: each language has its
 * own slugs (`/providers/in/deutschland/bayern`, `/providers/in/germany/bavaria`).
 */
export async function placeAlternatePaths(trail: PlaceTrail): Promise<Record<string, string>> {
    const entries = await Promise.all(
        SUPPORTED_LANGUAGES.map(async ({ code }) => {
            const slugs = await loadPlaceSlugs(code);
            const segments = [
                slugs.countrySlug(trail.country.code),
                ...trail.regions.map((region) => slugs.subdivisionSlug(region.code)),
            ];
            return [code, `/providers/in/${segments.join("/")}`] as const;
        }),
    );
    return Object.fromEntries(entries);
}

/**
 * The page's BreadcrumbList: the same items as the visible breadcrumb, from the directory down to
 * the place, each with its URL.
 */
export function placeBreadcrumbJsonLd(trail: PlaceTrail, language: string) {
    const t = i18n.getFixedT(language);
    const items = [
        { name: t("providerDirectory.page.eyebrow"), path: "/providers" },
        ...placeAncestors(trail).map((ancestor) => ({
            name: ancestor.name,
            path: `/providers/in/${ancestor.segments.join("/")}`,
        })),
        { name: placeOf(trail).name, path: placePath(trail) },
    ];
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: pageUrl(language, item.path),
        })),
    };
}

/**
 * Head metadata of a place page: title and description naming the place as searched for ("Art
 * and antique dealers in Bavaria"), with the count of dealers when the snapshot gives it, the
 * canonical URL (always the bare place path), hreflang to each language's own slugs, and the
 * breadcrumb's structured data. A place without dealers, and a narrowed or later page of its list
 * (`narrowed`), is `noindex, follow`, without hreflang.
 */
export function generatePlaceHeadMeta(
    data: PlacePageHeadData,
    { language, narrowed }: { readonly language: string; readonly narrowed: boolean },
): HeadMeta {
    const t = i18n.getFixedT(language);
    // "Kunst- und Antiquitätenhändler in Sachsen-Anhalt": the words people search for.
    const place = `${data.locative.prefix}${data.locative.name}`;
    const title = t("meta.providerPlace.title", { place });
    const description = data.dealers
        ? t("meta.providerPlace.description", {
              place,
              count: data.dealers,
              value: formatNumber(data.dealers, language),
          })
        : t("meta.providerPlace.descriptionFallback", { place });
    const url = pageUrl(language, placePath(data.trail));
    const noIndex = narrowed || !data.indexable;

    return {
        meta: [
            { title },
            ...(noIndex ? [{ name: "robots", content: "noindex, follow" }] : []),
            { name: "description", content: description },
            { property: "og:title", content: title },
            { property: "og:description", content: description },
            { property: "og:type", content: "website" },
            { property: "og:url", content: url },
            { property: "og:image", content: BANNER_IMAGE_URL },
            { name: "twitter:card", content: "summary_large_image" },
            { name: "twitter:title", content: title },
            { name: "twitter:description", content: description },
            { name: "twitter:url", content: url },
            { name: "twitter:image", content: BANNER_IMAGE_URL },
        ],
        links: [
            { rel: "canonical", href: url },
            ...(noIndex || !data.alternates ? [] : generateLocalizedHreflangLinks(data.alternates)),
        ],
        scripts: [jsonLdScript(placeBreadcrumbJsonLd(data.trail, language))],
    };
}

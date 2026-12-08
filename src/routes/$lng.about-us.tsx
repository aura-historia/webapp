import { createFileRoute } from "@tanstack/react-router";

import { buildAboutStructuredData } from "@/features/about/lib/aboutStructuredData.ts";
import { AboutPage } from "@/features/about/pages/AboutPage";
import { env } from "@/env";
import i18n from "@/i18n/i18n.ts";
import { localizeUrl } from "@/i18n/routing.ts";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta";
import { jsonLdScript } from "@/lib/seo/jsonLd.ts";

const CANONICAL_URL = `${env.VITE_APP_URL}/about-us`;

export const Route = createFileRoute("/$lng/about-us")({
    head: ({ params: { lng } }) => ({
        ...generatePageHeadMeta({
            pageKey: "about",
            language: lng,
            url: CANONICAL_URL,
        }),
        scripts: buildAboutStructuredData({
            t: i18n.getFixedT(lng),
            siteUrl: env.VITE_APP_URL,
            pageUrl: localizeUrl(CANONICAL_URL, lng),
        }).map(jsonLdScript),
    }),
    component: AboutPage,
});

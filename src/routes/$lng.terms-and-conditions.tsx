import { createFileRoute } from "@tanstack/react-router";
import { TermsPage } from "@/features/legal/pages/TermsPage.tsx";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";
import { env } from "@/env";

export const Route = createFileRoute("/$lng/terms-and-conditions")({
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "terms",
            language: params.lng,
            url: `${env.VITE_APP_URL}/terms-and-conditions`,
            noIndex: true,
        }),
    component: TermsPage,
});

import { createFileRoute } from "@tanstack/react-router";
import { ConsentSettingsPage } from "@/features/consent-management/pages/ConsentSettingsPage.tsx";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";
import { env } from "@/env";

export const Route = createFileRoute("/$lng/consent-settings")({
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "consentSettings",
            language: params.lng,
            url: `${env.VITE_APP_URL}/consent-settings`,
            noIndex: true,
        }),
    component: ConsentSettingsPage,
});

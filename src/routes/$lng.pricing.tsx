import { createFileRoute } from "@tanstack/react-router";

import { PricingPage } from "@/features/billing/pages/PricingPage.tsx";
import { env } from "@/env";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

const CANONICAL_URL = `${env.VITE_APP_URL}/pricing`;

export const Route = createFileRoute("/$lng/pricing")({
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "pricing",
            language: params.lng,
            url: CANONICAL_URL,
        }),
    component: PricingPage,
});

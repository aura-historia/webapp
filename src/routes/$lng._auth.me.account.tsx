import { AccountPage } from "@/features/account-management/pages/AccountPage.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

export const Route = createFileRoute("/$lng/_auth/me/account")({
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "account",
            language: params.lng,
            noIndex: true,
        }),
    component: AccountPage,
});

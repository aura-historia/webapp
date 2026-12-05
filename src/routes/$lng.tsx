import { createFileRoute, Outlet } from "@tanstack/react-router";
import { isSupportedLanguage } from "@/i18n/routing.ts";

export const Route = createFileRoute("/$lng")({
    beforeLoad: async ({ params, context: { i18n } }) => {
        // `i18n` is this request's instance on the server (#1410).
        if (isSupportedLanguage(params.lng) && i18n.resolvedLanguage !== params.lng) {
            await i18n.changeLanguage(params.lng);
        }
    },
    component: Outlet,
});

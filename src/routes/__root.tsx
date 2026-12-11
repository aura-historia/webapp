import { TanStackDevtools } from "@tanstack/react-devtools";
import {
    createRootRouteWithContext,
    HeadContent,
    Scripts,
    redirect,
    useLocation,
    useMatches,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import geistFontUrl from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
import newsreaderFontUrl from "@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2?url";
import newsreaderItalicFontUrl from "@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2?url";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import TanStackQueryDevtools from "../integrations/tanstack-query/devtools";
import { Footer } from "@/features/app-shell/components/Footer.tsx";
import { Header } from "@/features/app-shell/components/Header.tsx";
import { NavigationProgress } from "@/features/app-shell/components/NavigationProgress.tsx";
import { ServiceStatusBanner } from "@/features/service-status/components/ServiceStatusBanner.tsx";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import type React from "react";
import { useEffect, useRef } from "react";
import { Hub } from "aws-amplify/utils";
import { Toaster } from "sonner";
import "@/lib/polyfills/url";
import "@/amplify-config.ts";
import "@/api-config.ts";
import { googleAnalytics } from "@/lib/tracking/googleAnalytics.ts";
import { UserPreferencesProvider } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { getServerPreferences } from "@/features/preferences/server/preferences.ts";
import { getServerTimezone } from "@/lib/server/timezone.ts";
import type { UserPreferences } from "@/features/preferences/types/UserPreferences.ts";
import { useTranslation } from "react-i18next";
import type { i18n as I18nInstance } from "i18next";
import { cn } from "@/lib/utils.ts";
import { RouteFocus } from "@/features/app-shell/components/RouteFocus.tsx";
import { getPreferredLocale } from "@/lib/server/i18n.ts";
import { SUPPORTED_LANGUAGES } from "@/i18n/languages.ts";
import { BANNER_IMAGE_URL, ICON_IMAGE_URL } from "@/lib/seo/seoConstants.ts";
import { ConsentBanner } from "@/features/consent-management/components/ConsentBanner.tsx";
import { SONNER_TOASTER_PROPS } from "@/lib/ui/sonnerToasterConfig";
import { getServerUser } from "@/lib/server/amplify.ts";
import { getLanguageFromPathname, isLocalizedAppPath, localizeHref } from "@/i18n/routing.ts";
import { syncAmplifyTranslations } from "@/features/authentication/lib/amplifyI18nBridge.ts";
import {
    clearViewerAfterSessionLoss,
    clearViewerScopedQueries,
} from "@/features/authentication/lib/clearViewerScopedQueries.ts";
import { useFederatedAuthRedirectCompletion } from "@/features/authentication/hooks/useFederatedAuthRedirectCompletion.ts";
import { AI_CATALOG_PATH } from "@/features/agent-discovery/lib/agentDiscoveryPaths.ts";
import { SITE_NAME } from "@/features/app-shell/lib/siteStructuredData.ts";

interface MyRouterContext {
    queryClient: QueryClient;
    /** This request's i18next instance on the server; the global one in the browser (#1410). */
    i18n: I18nInstance;
    initialPreferences: Partial<UserPreferences>;
    timeZone: string;
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
    // Typed by hand: inferring `match` from this route's own context is circular.
    head: ({ match }: { match: { context: MyRouterContext } }) => {
        const { i18n } = match.context;
        const locale = i18n.language || "en";
        const ogLocale =
            SUPPORTED_LANGUAGES.find((supportedLng) => supportedLng.code === locale)
                ?.region_locale || "en_US";

        return {
            meta: [
                {
                    charSet: "utf-8",
                },
                {
                    name: "viewport",
                    // `viewport-fit=cover` lets bottom sheets and bars paint under the iOS home
                    // indicator and Android's navigation bar; they pad by env(safe-area-inset-*).
                    content: "width=device-width, initial-scale=1, viewport-fit=cover",
                },
                {
                    // The page draws its own grounds (parchment, and ink sections with their own
                    // `color-scheme: dark`); browsers must not recolour it with an automatic dark mode.
                    // `:root` in src/styles.css says the same, which is what counts once CSS loads.
                    name: "color-scheme",
                    content: "only light",
                },
                {
                    title: i18n.t("common.auraHistoria"),
                },
                {
                    name: "description",
                    content: i18n.t("meta.defaultDescription"),
                },
                // Open Graph defaults
                {
                    // The brand alone; the page title already carries the tagline.
                    property: "og:site_name",
                    content: SITE_NAME,
                },
                {
                    property: "og:locale",
                    content: ogLocale,
                },
                // Twitter Card defaults
                {
                    name: "twitter:card",
                    content: "summary_large_image",
                },
                {
                    name: "twitter:site",
                    content: "@aurahistoria",
                },
                {
                    name: "twitter:image",
                    content: BANNER_IMAGE_URL,
                },
                {
                    name: "twitter:image:alt",
                    content: i18n.t("meta.siteName"),
                },
                // Additional Open Graph defaults
                {
                    property: "og:type",
                    content: "website",
                },
                {
                    property: "og:image",
                    content: BANNER_IMAGE_URL,
                },
                {
                    property: "og:image:alt",
                    content: i18n.t("meta.siteName"),
                },
            ],
            links: [
                {
                    rel: "icon",
                    href: "/favicon.png",
                    type: "image/png",
                },
                {
                    rel: "stylesheet",
                    href: appCss,
                },
                {
                    rel: "preload",
                    href: geistFontUrl,
                    as: "font",
                    type: "font/woff2",
                    crossOrigin: "anonymous",
                },
                {
                    rel: "preload",
                    href: newsreaderFontUrl,
                    as: "font",
                    type: "font/woff2",
                    crossOrigin: "anonymous",
                },
                {
                    rel: "preload",
                    href: newsreaderItalicFontUrl,
                    as: "font",
                    type: "font/woff2",
                    crossOrigin: "anonymous",
                },
                {
                    rel: "icon",
                    href: ICON_IMAGE_URL,
                    type: "image/png",
                },
                // Points agents to the site-wide llms.txt (https://llmstxt.org).
                {
                    rel: "describedby",
                    href: "/llms.txt",
                },
                // Points agents to the backend's AI catalog (Agentic Resource Discovery).
                {
                    rel: "ai-catalog",
                    href: AI_CATALOG_PATH,
                },
            ],
        };
    },
    beforeLoad: async ({ location, context: { i18n } }) => {
        let locale = getLanguageFromPathname(location.pathname);

        if (!locale && isLocalizedAppPath(location.pathname)) {
            locale = await getPreferredLocale();
            throw redirect({
                href: localizeHref(location.href, locale),
                replace: true,
                statusCode: 302,
            });
        }

        // Before the server calls below, so an error page still renders in the URL's language.
        // `i18n` is this request's instance on the server (#1410).
        if (locale && i18n.language !== locale) {
            await i18n.changeLanguage(locale);
        }
        const serverPreferences = await getServerPreferences();
        const initialPreferences: Partial<UserPreferences> = {
            ...serverPreferences,
        };
        const timeZone = await getServerTimezone();
        const auth = await getServerUser();
        return { initialPreferences, timeZone, serverAuth: auth };
    },
    shellComponent: RootDocument,
});

function RootDocument({ children }: { readonly children: React.ReactNode }) {
    const matches = useMatches();
    const location = useLocation();
    const isLandingPage = matches.some((match) => match.routeId === "/$lng/");
    const { t, i18n } = useTranslation();
    const { initialPreferences } = Route.useRouteContext();
    const queryClient = useQueryClient();
    useFederatedAuthRedirectCompletion();

    // Capture the consent value at first render so init runs only once.
    const initialConsentRef = useRef(initialPreferences?.trackingConsent);
    useEffect(() => {
        googleAnalytics.init(initialConsentRef.current);
    }, []);

    useEffect(() => {
        syncAmplifyTranslations();
    }, []);

    useEffect(() => {
        const searchParams = location.search as Record<string, unknown>;

        googleAnalytics.sendPageView(location.pathname, i18n.language, searchParams);
    }, [location, i18n.language]);

    useEffect(() => {
        const hubListenerCancelToken = Hub.listen("auth", ({ payload }) => {
            if (payload.event === "signedIn" || payload.event === "signedOut") {
                clearViewerScopedQueries(queryClient);
                queryClient.refetchQueries();
            } else if (payload.event === "tokenRefresh_failure") {
                // The session can no longer prove who the viewer is: drop their private reads
                // (addresses, search location, listing assessments) rather than show them stale.
                clearViewerAfterSessionLoss(queryClient);
            }
        });

        return () => hubListenerCancelToken();
    }, [queryClient]);

    return (
        <UserPreferencesProvider initialPreferences={initialPreferences} locale={i18n.language}>
            <html lang={i18n.language || "en"}>
                <head>
                    <HeadContent />
                </head>
                <body className="bg-background">
                    <NavigationProgress />
                    <RouteFocus />
                    <a
                        href="#main-content"
                        // Above the viewport until it has focus; the first stop for keyboard users.
                        className="fixed top-4 left-4 z-110 -translate-y-[calc(100%+2rem)] rounded-pill bg-ink px-5 py-3 text-button text-surface focus-ring focus:translate-y-0"
                    >
                        {t("common.skipToContent")}
                    </a>
                    <div className={"min-h-dvh flex flex-col"}>
                        {/* Above the header so the landing hero still tucks under the header bar. */}
                        <ServiceStatusBanner />
                        <Header />
                        <main
                            id="main-content"
                            tabIndex={-1}
                            className={cn(
                                "flex-1 outline-none",
                                isLandingPage && "-mt-15 lg:-mt-22",
                            )}
                        >
                            {children}
                        </main>
                        <Footer />
                    </div>
                    <Toaster {...SONNER_TOASTER_PROPS} />
                    <ConsentBanner />
                    <TanStackDevtools
                        config={{
                            position: "bottom-left",
                        }}
                        plugins={[
                            {
                                name: "Tanstack Router",
                                render: <TanStackRouterDevtoolsPanel />,
                            },
                            TanStackQueryDevtools,
                        ]}
                    />
                    <Scripts />
                </body>
            </html>
        </UserPreferencesProvider>
    );
}

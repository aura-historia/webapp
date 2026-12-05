import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { devtools } from "@tanstack/devtools-vite";
import { PRERENDER_PAGES } from "./src/lib/seo/staticPages.ts";

/**
 * The browser floor for shipped JavaScript and CSS, pinned so a Vite upgrade cannot move it.
 * Compatibility matters to our audience, including devices that stop at iOS 16. Raise it only
 * after a deliberate evaluation (visitor analytics, devices left behind, Tailwind's own floor)
 * and update "Browser support" in docs/web-platform-guidelines.md and `lib` in tsconfig.json in
 * the same change. Vite lowers syntax to this target but never polyfills built-ins.
 */
const BROWSER_FLOOR = ["chrome111", "edge111", "firefox128", "safari16.4", "ios16.4"];

export default defineConfig({
    plugins: [
        tailwindcss(),
        devtools({
            removeDevtoolsOnBuild: true,
        }),
        tanstackStart({
            pages: PRERENDER_PAGES,
            prerender: {
                enabled: true,
                autoStaticPathsDiscovery: false,
                concurrency: 1,
                crawlLinks: false,
            },
            sitemap: {
                enabled: true,
                host: "https://aura-historia.com",
            },
        }),
        viteReact(),
        cloudflare({ viteEnvironment: { name: "ssr" } }),
    ],
    resolve: {
        tsconfigPaths: true,
    },
    environments: {
        // The Worker keeps the Cloudflare plugin's target: it runs on the current workerd runtime.
        client: {
            build: {
                target: BROWSER_FLOOR,
                cssTarget: BROWSER_FLOOR,
            },
        },
    },
});

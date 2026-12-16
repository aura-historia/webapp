import { bindings, defineConfig, exports } from "cf/config";

/** The staging Worker, and the default for every command that names no mode. */
const STAGING_WORKER = "aura-historia-staging";
/** The production Worker, selected only by `--mode release` in the release workflows. */
const PRODUCTION_WORKER = "aura-historia";

/**
 * The Worker's runtime and deployment configuration, read by the Cloudflare Vite plugin (`vite
 * build`, `vite dev`) and by `cf` (`cf deploy`, `cf previews deploy`). Wrangler does not read it.
 *
 * Staging and production are one Worker definition under two names, so a build is the same code
 * and bindings in either. Staging is the default: a bare `cf deploy` never touches production.
 * Production needs `--mode release` on both `cf build` and `cf deploy`.
 *
 * The function returns one configuration for every context. A Worker Preview, unlike a version
 * upload, inherits no bindings from the deployed Worker, so it takes the ones declared here:
 * the same registered WooCommerce OAuth client and rate limiter as staging and production.
 */
export default defineConfig(({ mode }) => {
    const isRelease = mode === "release";

    return {
        worker: {
            name: isRelease ? PRODUCTION_WORKER : STAGING_WORKER,
            // Production is served only on its custom domain; staging keeps `workers.dev` and
            // Preview URLs enabled for branch Previews. Set explicitly because `cf deploy` syncs
            // subdomain settings and defaults `workersDev` to `true` when no domains are declared.
            workersDev: !isRelease,
            previewUrls: !isRelease,
            compatibilityDate: "2025-09-02",
            // `enable_ctx_exports` (default from 2025-11-17) exposes the Worker's own Durable Object
            // namespaces through `exports` from `cloudflare:workers`.
            compatibilityFlags: ["nodejs_compat", "enable_ctx_exports"],
            // TanStack Start's server entry plus the exported Durable Object classes.
            entrypoint: "./src/worker.ts",
            assets: {
                // Prerendered pages are written as `/de/about-us/index.html`. Serve them at
                // `/de/about-us`, the URL the router links to and every canonical, hreflang and sitemap
                // entry names; a trailing slash redirects there. The default (`auto-trailing-slash`)
                // redirected the other way, so each canonical URL answered with a redirect.
                htmlHandling: "drop-trailing-slash",
            },
            env: {
                // The registered WooCommerce OAuth client, as a canonical `oc_` TypeID. Its secret is a
                // Worker secret.
                OAUTH_CLIENT_REDIRECT_BROKER_WOOCOMMERCE_CLIENT_ID: bindings.text(
                    "oc_01m5vyvraxecksre2zepjcza88",
                ),
                // Initiation and completion attempts per client address and minute. Staging and
                // production share the namespace; keys carry the deployment's origin.
                OAUTH_BROKER_WOOCOMMERCE_RATE_LIMITER: bindings.rateLimit({
                    namespace: "1025",
                    simple: { limit: 30, period: 60 },
                }),
            },
            // WooCommerce OAuth broker transactions: one SQLite-backed object per transaction.
            // Namespaces belong to the Worker, so staging, production and local development each keep
            // their own transactions. Declared in `exports`, not as a binding with a migration, and
            // reached through the Worker's own exports rather than a `durable_objects` binding:
            // version uploads (releases, branch builds) refuse pending migrations and bindings to a
            // class their deployment has yet to provision.
            exports: {
                WooCommerceOAuthBrokerTransaction: exports.durableObject({ storage: "sqlite" }),
            },
            observability: {
                enabled: false,
                headSamplingRate: 1,
                redactQueryString: false,
                logs: {
                    enabled: true,
                    headSamplingRate: 1,
                    invocationLogs: true,
                    persist: true,
                },
                traces: {
                    enabled: true,
                    headSamplingRate: 1,
                    persist: true,
                },
                issues: {
                    enabled: true,
                },
            },
        },
    };
});

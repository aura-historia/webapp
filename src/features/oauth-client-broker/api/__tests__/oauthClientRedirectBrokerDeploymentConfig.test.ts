import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import cloudflareConfig from "../../../../../cloudflare.config.ts";
import { OAUTH_CLIENT_ID_PATTERN } from "@/features/oauth-client-broker/server/brokerConfig.ts";
import {
    BROKER_RATE_LIMITER_BINDING,
    BROKER_TRANSACTIONS_EXPORT,
} from "@/features/oauth-client-broker/server/brokerBindings.ts";

vi.mock("@/env.ts", () => ({
    env: {},
}));

// The registered WooCommerce OAuth client; recreating it breaks every connected store.
const REGISTERED_CLIENT_ID = "oc_01m5vyvraxecksre2zepjcza88";
const CLIENT_ID_BINDING = "OAUTH_CLIENT_REDIRECT_BROKER_WOOCOMMERCE_CLIENT_ID";

/** The Worker configuration `cloudflare.config.ts` returns for a context. */
function workerFor(context: { isPreview?: boolean; mode?: string } = {}) {
    return cloudflareConfig({ isPreview: false, mode: undefined, ...context }).worker;
}

describe("WooCommerce OAuth broker deployment config", () => {
    it("configures the registered client as a canonical OAuthClient ID", () => {
        const clientId = workerFor().env[CLIENT_ID_BINDING];

        expect(clientId).toEqual({ type: "text", value: REGISTERED_CLIENT_ID });
        expect(REGISTERED_CLIENT_ID).toMatch(OAUTH_CLIENT_ID_PATTERN);
    });

    it("declares the transaction store as a SQLite-backed export the Worker entry provides", () => {
        const worker = workerFor();
        const workerEntry = readFileSync(resolve(process.cwd(), "src/worker.ts"), "utf8");

        expect(worker.entrypoint).toBe("./src/worker.ts");
        expect(workerEntry).toContain(`export { ${BROKER_TRANSACTIONS_EXPORT} }`);
        expect(worker.exports[BROKER_TRANSACTIONS_EXPORT]).toEqual({
            type: "durable-object",
            storage: "sqlite",
        });
        // Version uploads (releases, branch builds) refuse bindings to a class not yet
        // provisioned, so the namespace is reached through the Worker's exports.
        const bindingTypes: string[] = Object.values(worker.env).map((binding) => binding.type);
        expect(bindingTypes).not.toContain("durable-object");
        expect(worker.compatibilityFlags).toContain("enable_ctx_exports");
    });

    it("configures the initiation and completion rate limiter", () => {
        expect(workerFor().env[BROKER_RATE_LIMITER_BINDING]).toEqual({
            type: "rate-limit",
            namespace: "1025",
            simple: { limit: 30, period: 60 },
        });
    });

    it("gives Worker Previews the same WooCommerce OAuth bindings and storage", () => {
        const deployed = workerFor();
        const preview = workerFor({ isPreview: true });

        expect(preview.env[CLIENT_ID_BINDING]).toEqual(deployed.env[CLIENT_ID_BINDING]);
        expect(preview.env[BROKER_RATE_LIMITER_BINDING]).toEqual(
            deployed.env[BROKER_RATE_LIMITER_BINDING],
        );
        expect(preview.exports).toEqual(deployed.exports);
    });
});

describe("Worker names and subdomain exposure by mode", () => {
    // `.github/workflows/ci.yml` builds and deploys production with `--mode release`; staging, a
    // Worker Preview and a local deploy name no mode. Vite's own defaults must never select
    // production, so a bare `cf deploy` cannot replace the production release.
    it.each([
        [undefined, "aura-historia-staging", true],
        ["development", "aura-historia-staging", true],
        ["production", "aura-historia-staging", true],
        ["staging", "aura-historia-staging", true],
        ["release", "aura-historia", false],
    ])("configures mode %s for %s (workersDev/previewUrls=%s)", (mode, name, workersDev) => {
        const worker = workerFor({ mode });

        expect(worker.name).toBe(name);
        expect(worker.workersDev).toBe(workersDev);
        expect(worker.previewUrls).toBe(workersDev);
    });
});

import type { i18n as I18nInstance } from "i18next";
import i18n from "@/i18n/i18n.ts";

/**
 * The i18next instance for one router.
 *
 * On the server a Worker isolate renders many requests at once, so each request gets its own clone:
 * it shares the loaded translations but keeps its own language, and a request that switches its
 * language cannot switch another request's page (#1410). The browser renders one visitor's pages
 * and keeps the global instance.
 */
export function createRouterI18n(isServer = typeof window === "undefined"): I18nInstance {
    return isServer ? i18n.cloneInstance() : i18n;
}

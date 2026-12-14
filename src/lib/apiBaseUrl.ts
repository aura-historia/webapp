const DEFAULT_API_BASE_URL = "https://api.aura-historia.com";
const DEFAULT_MCP_BASE_URL = "https://mcp.aura-historia.com";

/**
 * The API's base URL, without a trailing slash: the generated client appends paths that start
 * with `/`, and the API answers `//v1/…` with 404. A configured value may carry one (the
 * Worker's runtime `VITE_API_URL` on the preview deployments does).
 */
export function getApiBaseUrl(configuredBaseUrl?: string): string {
    const baseUrl = configuredBaseUrl ?? DEFAULT_API_BASE_URL;
    let end = baseUrl.length;
    while (end > 0 && baseUrl[end - 1] === "/") {
        end--;
    }
    return baseUrl.slice(0, end);
}

/**
 * The MCP host's origin. Without a configured value it is the API host's `mcp.` sibling
 * (`api.stage.aura-historia.com` → `mcp.stage.aura-historia.com`), so the two backends always
 * belong to the same environment; an API host without an `api.` label falls back to production.
 */
export function getMcpBaseUrl(configuredBaseUrl: string | undefined, apiBaseUrl: string): string {
    if (configuredBaseUrl !== undefined) {
        return new URL(configuredBaseUrl).origin;
    }

    const apiUrl = new URL(apiBaseUrl);
    if (!apiUrl.hostname.startsWith("api.")) {
        return DEFAULT_MCP_BASE_URL;
    }

    apiUrl.hostname = `mcp.${apiUrl.hostname.slice("api.".length)}`;
    return apiUrl.origin;
}

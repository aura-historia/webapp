import type { AnyRouter } from "@tanstack/react-router";
import type { ModelContext, WebMcpTool } from "@/features/agent-discovery/webmcp/modelContext.ts";
import { PUBLIC_MCP_TOOLS } from "@/features/agent-discovery/webmcp/mcpToolSnapshot.ts";
import {
    callMcpTool,
    MCP_ENDPOINT_PATH,
    McpInvalidParamsError,
    McpProtocolError,
    McpToolError,
    McpTransportError,
} from "@/features/agent-discovery/webmcp/mcpToolCall.ts";
import { canCallMcpFromPage } from "@/features/agent-discovery/webmcp/mcpPageOrigins.ts";
import {
    createNavigationTools,
    WebMcpNavigationError,
} from "@/features/agent-discovery/webmcp/navigationTools.ts";

export interface WebMcpRegistrationOptions {
    readonly modelContext: ModelContext;
    readonly router: AnyRouter;
    /** Aborting it unregisters every tool. */
    readonly signal: AbortSignal;
    /** The origin of this page, such as `https://aura-historia.com`. */
    readonly pageOrigin: string;
    /** The environment's MCP origin (`getMcpBaseUrl`). */
    readonly mcpOrigin: string;
}

/**
 * The public catalogue tools of the synced snapshot. Each call is forwarded to the MCP server
 * only when an agent executes the tool; registration sends no request.
 */
export function createCatalogueTools(mcpOrigin: string): WebMcpTool[] {
    const endpoint = `${mcpOrigin}${MCP_ENDPOINT_PATH}`;
    return PUBLIC_MCP_TOOLS.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
            readOnlyHint: tool.annotations.readOnlyHint,
            // Listing text comes from third-party providers and can carry prompt injection.
            untrustedContentHint: true,
        },
        execute: (input, options) => callMcpTool(endpoint, tool.name, input, options?.signal),
    }));
}

/** What a tool returns to the agent instead of throwing, so the agent reads why the call failed. */
export interface WebMcpToolFailure {
    readonly error: string;
    /**
     * `invalid-arguments`, `not-found`, `failed` or `unavailable`, or the backend's own error code
     * (such as `NOT_FOUND`) when a catalogue tool reported one.
     */
    readonly code: string;
}

/**
 * Maps the errors the tools throw on purpose to their message and code. Any other error gets a
 * generic message, so an unexpected internal failure never reaches the agent verbatim.
 */
export function toToolFailure(error: unknown): WebMcpToolFailure {
    if (error instanceof WebMcpNavigationError) {
        return { error: error.message, code: error.reason };
    }
    if (error instanceof McpToolError) {
        return { error: error.message, code: error.toolError };
    }
    if (error instanceof McpInvalidParamsError) {
        return { error: error.message, code: "invalid-arguments" };
    }
    if (error instanceof McpProtocolError) {
        return { error: error.message, code: "failed" };
    }
    if (error instanceof McpTransportError) {
        return { error: error.message, code: "unavailable" };
    }
    return { error: "The tool failed", code: "failed" };
}

/**
 * Returns a failed call's message and code to the agent. A browser turns a rejection into a
 * generic failure, so only a cancelled call still rejects (with the abort reason).
 */
function returningFailures(tool: WebMcpTool): WebMcpTool {
    return {
        ...tool,
        execute: async (input, options) => {
            try {
                return await tool.execute(input, options);
            } catch (error) {
                // The spec always passes a signal; a shim might not.
                const signal = options?.signal as AbortSignal | undefined;
                if (signal?.aborted) {
                    throw signal.reason;
                }
                return toToolFailure(error);
            }
        },
    };
}

function registerTool(modelContext: ModelContext, tool: WebMcpTool, signal: AbortSignal): void {
    try {
        // A rejection (a duplicate name, an abort, a frame without the "tools" permission) only
        // means the tool is not offered.
        modelContext.registerTool(returningFailures(tool), { signal }).catch(() => undefined);
    } catch {
        // A model context that throws instead of rejecting offers no tool either.
    }
}

/**
 * Registers this page's WebMCP tools once per document: the navigation tools everywhere and the
 * public catalogue tools where the MCP server admits the page's origin.
 */
export function registerWebMcpTools({
    modelContext,
    router,
    signal,
    pageOrigin,
    mcpOrigin,
}: WebMcpRegistrationOptions): void {
    if (signal.aborted) {
        return;
    }

    const tools = [
        ...createNavigationTools(router, pageOrigin),
        ...(canCallMcpFromPage(mcpOrigin, pageOrigin) ? createCatalogueTools(mcpOrigin) : []),
    ];
    for (const tool of tools) {
        registerTool(modelContext, tool, signal);
    }
}

/// <reference types="webmcp-types" />

/**
 * The part of the WebMCP API (https://webmachinelearning.github.io/webmcp/) this site uses, typed
 * by `webmcp-types`. Only browsers with WebMCP, or an extension that provides it, expose a model
 * context.
 */
export type WebMcpTool = WebMCP.ModelContextTool;

/** Registration is all this site needs; aborting the registration signal unregisters a tool. */
export type ModelContext = Pick<WebMCP.ModelContext, "registerTool">;

/** The page's `document.modelContext`; `undefined` without WebMCP and during server rendering. */
export function getModelContext(): ModelContext | undefined {
    if (typeof document === "undefined") {
        return undefined;
    }

    const modelContext: unknown = document.modelContext;
    return typeof (modelContext as { registerTool?: unknown } | undefined)?.registerTool ===
        "function"
        ? (modelContext as ModelContext)
        : undefined;
}

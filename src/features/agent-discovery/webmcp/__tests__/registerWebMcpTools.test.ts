import type { AnyRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import snapshot from "../../../../../mcp/mcp-tools.json";
import type { ModelContext, WebMcpTool } from "@/features/agent-discovery/webmcp/modelContext.ts";
import {
    McpInvalidParamsError,
    McpProtocolError,
    McpToolError,
    McpTransportError,
} from "@/features/agent-discovery/webmcp/mcpToolCall.ts";
import { WebMcpNavigationError } from "@/features/agent-discovery/webmcp/navigationTools.ts";
import {
    registerWebMcpTools,
    toToolFailure,
} from "@/features/agent-discovery/webmcp/registerWebMcpTools.ts";

const STAGE_MCP = "https://mcp.stage.aura-historia.com";
const STAGE_SITE = "https://stage.aura-historia.com";
const NAVIGATION_TOOLS = [
    "openListingSourcePage",
    "openProductListingPage",
    "openProductListingSearch",
];
const PUBLIC_TOOLS = snapshot
    .filter((tool) => tool._meta["aura.historia/access"] === "public")
    .map((tool) => tool.name)
    .sort();

const fetchMock = vi.fn<typeof fetch>();
const INITIAL_STATE = { location: { pathname: "/en", href: "/en" }, matches: [] as object[] };
const routerMock = {
    navigate: vi.fn(),
    buildLocation: vi.fn(({ params }: { params: Record<string, string> }) => {
        const pathname = `/en/products/${params.productListingTitleSlugId}`;
        return { pathname, href: pathname };
    }),
    state: INITIAL_STATE,
};
const router = routerMock as unknown as AnyRouter;

/** Makes the next navigation land on `pathname` with the given match statuses. */
function navigateTo(pathname: string, ...statuses: string[]) {
    routerMock.navigate.mockImplementation(async () => {
        routerMock.state = {
            location: { pathname, href: pathname },
            matches: statuses.map((status) => ({ status })),
        };
    });
}

/** A model context that records registrations like the WebMCP spec's tool map. */
function createModelContext() {
    const tools = new Map<string, WebMcpTool>();
    const registerTool = vi.fn((tool: WebMcpTool, options?: { signal?: AbortSignal }) => {
        if (tools.has(tool.name)) return Promise.reject(new DOMException("", "InvalidStateError"));
        tools.set(tool.name, tool);
        options?.signal?.addEventListener("abort", () => tools.delete(tool.name));
        return Promise.resolve();
    });
    return { modelContext: asModelContext(registerTool), registerTool, tools };
}

function asModelContext(registerTool: (tool: WebMcpTool) => unknown): ModelContext {
    return { registerTool } as unknown as ModelContext;
}

/** Executes a registered tool as an agent would. */
function execute(
    tools: Map<string, WebMcpTool>,
    name: string,
    input: Record<string, unknown>,
    signal = new AbortController().signal,
) {
    const tool = tools.get(name);
    if (!tool) throw new Error(`Missing tool ${name}`);
    return tool.execute(input, { signal });
}

function jsonRpc(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function register(
    modelContext: ModelContext,
    { pageOrigin = STAGE_SITE, mcpOrigin = STAGE_MCP, signal = new AbortController().signal } = {},
) {
    registerWebMcpTools({
        modelContext,
        router,
        signal,
        pageOrigin,
        mcpOrigin,
    });
}

beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    routerMock.navigate.mockReset();
    routerMock.state = INITIAL_STATE;
});

describe("registerWebMcpTools", () => {
    it("registers every public tool of the synced snapshot and the navigation tools", () => {
        const { modelContext, tools } = createModelContext();

        register(modelContext);

        expect(PUBLIC_TOOLS).toHaveLength(11);
        expect(PUBLIC_TOOLS).not.toContain("discoverPartyLocations");
        expect([...tools.keys()].sort()).toEqual([...NAVIGATION_TOOLS, ...PUBLIC_TOOLS].sort());
        expect(tools.has("getUserAccount")).toBe(false);
    });

    it("registers each catalogue tool with the server's definition and WebMCP hints", () => {
        const { modelContext, tools } = createModelContext();

        register(modelContext);

        for (const entry of snapshot.filter((tool) => PUBLIC_TOOLS.includes(tool.name))) {
            const registered = tools.get(entry.name);
            expect(registered).toMatchObject({
                name: entry.name,
                description: entry.description,
                inputSchema: entry.inputSchema,
            });
            expect(registered?.annotations).toEqual({
                readOnlyHint: entry.annotations.readOnlyHint,
                untrustedContentHint: true,
            });
        }
    });

    it("sends no request before an agent calls a tool", () => {
        const { modelContext, registerTool } = createModelContext();

        register(modelContext);

        expect(registerTool).toHaveBeenCalled();
        expect(fetchMock).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
    });

    it("forwards a call to the environment's MCP endpoint and maps its result", async () => {
        const { modelContext, tools } = createModelContext();
        fetchMock.mockResolvedValue(
            new Response(
                JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: { ok: 1 } } }),
                { headers: { "Content-Type": "application/json" } },
            ),
        );
        register(modelContext);
        const signal = new AbortController().signal;

        const result = await execute(
            tools,
            "getPublicListingSourceBySlug",
            { listingSourceSlugId: "galerie" },
            signal,
        );

        expect(result).toEqual({ ok: 1 });
        expect(fetchMock).toHaveBeenCalledOnce();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(`${STAGE_MCP}/v1`);
        expect(init?.signal).toBe(signal);
        expect(init?.headers).toMatchObject({ "Mcp-Name": "getPublicListingSourceBySlug" });
        expect(JSON.parse(String(init?.body)).params.arguments).toEqual({
            listingSourceSlugId: "galerie",
        });
    });

    it.each([
        [
            "a Wrangler Preview",
            "https://abc123-aura-historia-staging.example.workers.dev",
            STAGE_MCP,
        ],
        ["a stage page against production", STAGE_SITE, "https://mcp.aura-historia.com"],
        [
            "local development against production",
            "http://localhost:3000",
            "https://mcp.aura-historia.com",
        ],
    ])("registers only the navigation tools on %s", (_label, pageOrigin, mcpOrigin) => {
        const { modelContext, tools } = createModelContext();

        register(modelContext, { pageOrigin, mcpOrigin });

        expect([...tools.keys()].sort()).toEqual(NAVIGATION_TOOLS);
    });

    it.each([
        ["production", "https://aura-historia.com", "https://mcp.aura-historia.com"],
        ["stage", STAGE_SITE, STAGE_MCP],
        ["local development against stage", "http://localhost:3000", STAGE_MCP],
        ["a self-hosted MCP server", "http://localhost:3000", "http://localhost:8081"],
    ])("registers the catalogue tools on %s", (_label, pageOrigin, mcpOrigin) => {
        const { modelContext, tools } = createModelContext();

        register(modelContext, { pageOrigin, mcpOrigin });

        expect(tools.size).toBe(NAVIGATION_TOOLS.length + PUBLIC_TOOLS.length);
    });

    it("unregisters every tool when the signal aborts", () => {
        const { modelContext, tools } = createModelContext();
        const controller = new AbortController();

        register(modelContext, { signal: controller.signal });
        controller.abort();

        expect(tools.size).toBe(0);
        register(modelContext);
        expect(tools.size).toBe(NAVIGATION_TOOLS.length + PUBLIC_TOOLS.length);
    });

    it("registers nothing with an already aborted signal", () => {
        const { modelContext, registerTool } = createModelContext();

        register(modelContext, { signal: AbortSignal.abort() });

        expect(registerTool).not.toHaveBeenCalled();
    });

    it("tolerates registrations that reject or throw", async () => {
        const rejecting = asModelContext(() =>
            Promise.reject(new DOMException("", "NotAllowedError")),
        );
        const throwing = asModelContext(() => {
            throw new DOMException("", "InvalidStateError");
        });

        expect(() => register(rejecting)).not.toThrow();
        expect(() => register(throwing)).not.toThrow();
        await Promise.resolve();
    });

    describe("failed calls", () => {
        it("returns a catalogue tool's error code and explanation to the agent", async () => {
            const { modelContext, tools } = createModelContext();
            fetchMock.mockResolvedValue(
                jsonRpc({
                    jsonrpc: "2.0",
                    id: 1,
                    result: {
                        isError: true,
                        content: [
                            { type: "text", text: "NOT_FOUND" },
                            { type: "text", text: "No provider has this slug." },
                        ],
                    },
                }),
            );
            register(modelContext);

            await expect(
                execute(tools, "getPublicListingSourceBySlug", { listingSourceSlugId: "x" }),
            ).resolves.toEqual({
                error: "getPublicListingSourceBySlug failed: NOT_FOUND. No provider has this slug.",
                code: "NOT_FOUND",
            });
        });

        it.each([
            [
                "invalid arguments",
                () => jsonRpc({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "bad" } }),
                "invalid-arguments",
            ],
            [
                "another JSON-RPC error",
                () => jsonRpc({ jsonrpc: "2.0", id: 1, error: { code: -32603, message: "boom" } }),
                "failed",
            ],
            ["an HTTP failure", () => new Response("Bad Gateway", { status: 502 }), "unavailable"],
        ])("returns %s as a failure with its message", async (_label, response, code) => {
            const { modelContext, tools } = createModelContext();
            fetchMock.mockResolvedValue(response());
            register(modelContext);

            const result = (await execute(tools, "getPublicListingSourceBySlug", {
                listingSourceSlugId: "galerie",
            })) as { error: string; code: string };

            expect(result.code).toBe(code);
            expect(result.error).toMatch(/^getPublicListingSourceBySlug /);
        });

        it("returns a navigation tool's invalid arguments without navigating", async () => {
            const { modelContext, tools } = createModelContext();
            register(modelContext);

            await expect(
                execute(tools, "openProductListingSearch", { query: " " }),
            ).resolves.toEqual({
                error: "query must be a string of at least 1 characters",
                code: "invalid-arguments",
            });
            expect(router.navigate).not.toHaveBeenCalled();
        });

        it("still rejects with the abort reason when the agent cancels", async () => {
            const { modelContext, tools } = createModelContext();
            const controller = new AbortController();
            const reason = new DOMException("Cancelled", "AbortError");
            fetchMock.mockImplementation(
                (_url, init) =>
                    new Promise((_resolve, reject) =>
                        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
                    ),
            );
            register(modelContext);

            const execution = execute(
                tools,
                "getPublicListingSourceBySlug",
                { listingSourceSlugId: "galerie" },
                controller.signal,
            );
            controller.abort(reason);

            await expect(execution).rejects.toBe(reason);
        });

        it("returns a navigation tool's not-found", async () => {
            const { modelContext, tools } = createModelContext();
            navigateTo("/en/products/missing-000000", "notFound");
            register(modelContext);

            await expect(
                execute(tools, "openProductListingPage", {
                    productListingTitleSlugId: "missing-000000",
                }),
            ).resolves.toEqual({
                error: "No listing has the slug missing-000000",
                code: "not-found",
            });
        });

        it("returns a generic failure for an unexpected error, without its message", async () => {
            const { modelContext, tools } = createModelContext();
            routerMock.navigate.mockRejectedValue(new Error("beforeLoad: internal detail"));
            register(modelContext);

            await expect(
                execute(tools, "openProductListingPage", { productListingTitleSlugId: "vase-1" }),
            ).resolves.toEqual({ error: "The tool failed", code: "failed" });
        });

        it("rejects a navigation the agent cancelled with the abort reason", async () => {
            const { modelContext, tools } = createModelContext();
            const controller = new AbortController();
            const reason = new DOMException("Cancelled", "AbortError");
            routerMock.navigate.mockImplementation(async () => {
                controller.abort(reason);
            });
            register(modelContext);

            await expect(
                execute(
                    tools,
                    "openProductListingPage",
                    { productListingTitleSlugId: "vase-1" },
                    controller.signal,
                ),
            ).rejects.toBe(reason);
        });

        it("rejects with the abort reason, not the tool's error, once the call is cancelled", async () => {
            const { modelContext, tools } = createModelContext();
            const reason = new DOMException("Cancelled", "AbortError");
            routerMock.navigate.mockRejectedValue(new Error("navigation failed"));
            register(modelContext);

            await expect(
                execute(
                    tools,
                    "openProductListingPage",
                    { productListingTitleSlugId: "vase-1" },
                    AbortSignal.abort(reason),
                ),
            ).rejects.toBe(reason);
        });

        it.each([
            ["without options", undefined],
            ["without a signal", {}],
        ])("returns a failure when called %s", async (_label, options) => {
            const { modelContext, tools } = createModelContext();
            fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));
            register(modelContext);

            const result = await tools
                .get("getPublicListingSourceBySlug")
                ?.execute({ listingSourceSlugId: "galerie" }, options as never);

            expect(result).toMatchObject({ code: "unavailable" });
        });
    });
});

describe("toToolFailure", () => {
    it.each([
        [
            "a navigation error",
            new WebMcpNavigationError("not-found", "No listing has the slug x"),
            { error: "No listing has the slug x", code: "not-found" },
        ],
        [
            "a tool error with the backend's code",
            new McpToolError("getAuction", "CONFLICT", "Try again."),
            { error: "getAuction failed: CONFLICT. Try again.", code: "CONFLICT" },
        ],
        [
            "invalid params",
            new McpInvalidParamsError("getAuction", "bad"),
            {
                error: "getAuction rejected the call as an unknown tool or invalid arguments: bad",
                code: "invalid-arguments",
            },
        ],
        [
            "a protocol error",
            new McpProtocolError("getAuction", -32603, "boom"),
            { error: "getAuction failed with MCP error -32603: boom", code: "failed" },
        ],
        [
            "a network failure",
            new McpTransportError("getAuction", undefined),
            {
                error: "getAuction got no valid response from Aura Historia's MCP server",
                code: "unavailable",
            },
        ],
        [
            "an unexpected error",
            new TypeError("x is undefined"),
            { error: "The tool failed", code: "failed" },
        ],
        ["an empty error", new Error(""), { error: "The tool failed", code: "failed" }],
        ["a thrown string", "oops", { error: "The tool failed", code: "failed" }],
    ])("maps %s", (_label, error, expected) => {
        expect(toToolFailure(error)).toEqual(expected);
    });
});

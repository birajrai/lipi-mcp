#!/usr/bin/env node
// lipi-mcp — MCP server for Lipi vaults
// Usage:
//   npx lipi-mcp              # uses LIPI_API_URL + LIPI_ACCESS_TOKEN env (default: https://lipi-api.bharosilo.com)
//   bunx lipi-mcp
//   lipi-mcp --api https://lipi-api.bharosilo.com --token <jwt>
// Connects any MCP host (Claude Desktop, Cursor, Codex) to your Lipi vault.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { setTokens } from "./client.js";
import { tools } from "./tools.js";
const VERSION = "0.1.0";
// Allow CLI overrides: --api <url> --token <jwt> --refresh <token>
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
    if (args[i] === "--api" && args[i + 1]) {
        process.env.LIPI_API_URL = args[i + 1];
        i++;
    }
    else if (args[i] === "--token" && args[i + 1]) {
        process.env.LIPI_ACCESS_TOKEN = args[i + 1];
        setTokens({ accessToken: args[i + 1] });
        i++;
    }
    else if (args[i] === "--refresh" && args[i + 1]) {
        process.env.LIPI_REFRESH_TOKEN = args[i + 1];
        setTokens({ refreshToken: args[i + 1] });
        i++;
    }
    else if (args[i] === "--help" || args[i] === "-h") {
        console.log(`lipi-mcp v${VERSION}
Usage: lipi-mcp [options]

Options:
  --api <url>       Lipi API URL (default: https://lipi-api.bharosilo.com, env LIPI_API_URL)
  --token <jwt>     Lipi access token (env LIPI_ACCESS_TOKEN)
  --refresh <tok>   Lipi refresh token (env LIPI_REFRESH_TOKEN)
  --help            Show this help

Env:
  LIPI_API_URL, LIPI_ACCESS_TOKEN, LIPI_REFRESH_TOKEN

Examples:
  LIPI_API_URL=https://lipi-api.bharosilo.com LIPI_ACCESS_TOKEN=<jwt> npx lipi-mcp
  bunx lipi-mcp --api https://lipi-api.bharosilo.com --token <jwt>
  npx -y lipi-mcp@latest --api https://lipi-api.bharosilo.com

MCP config (Claude Desktop / Cursor):
  {
    "mcpServers": {
      "lipi": {
        "command": "npx",
        "args": ["-y", "lipi-mcp", "--api", "https://lipi-api.bharosilo.com"],
        "env": { "LIPI_ACCESS_TOKEN": "<jwt>" }
      }
    }
  }
   With bun:
  {
    "mcpServers": {
      "lipi": {
        "command": "bunx",
        "args": ["lipi-mcp", "--api", "https://lipi-api.bharosilo.com"],
        "env": { "LIPI_ACCESS_TOKEN": "<jwt>" }
      }
    }
  }
 `);
        process.exit(0);
    }
}
// Hydrate tokens from env at startup
if (process.env.LIPI_ACCESS_TOKEN)
    setTokens({ accessToken: process.env.LIPI_ACCESS_TOKEN });
if (process.env.LIPI_REFRESH_TOKEN)
    setTokens({ refreshToken: process.env.LIPI_REFRESH_TOKEN });
const server = new Server({ name: "lipi-mcp", version: VERSION }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
    })),
}));
server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    const tool = tools.find((t) => t.name === name);
    if (!tool) {
        return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
        };
    }
    // Validate with zod if present
    let parsed = req.params.arguments ?? {};
    if ("zod" in tool && tool.zod) {
        const result = tool.zod.safeParse(parsed);
        if (!result.success) {
            return {
                content: [{ type: "text", text: `Invalid arguments: ${JSON.stringify(result.error)}` }],
                isError: true,
            };
        }
        parsed = result.data;
    }
    try {
        const out = await tool.handler(parsed);
        return {
            content: [{ type: "text", text: JSON.stringify(out, null, 2) }],
        };
    }
    catch (e) {
        const msg = e && typeof e === "object" && "message" in e
            ? e.message
            : String(e);
        const code = e && typeof e === "object" && "code" in e ? ` [${e.code}]` : "";
        const status = e && typeof e === "object" && "status" in e ? ` (HTTP ${e.status})` : "";
        return {
            content: [{ type: "text", text: `Error${code}${status}: ${msg}` }],
            isError: true,
        };
    }
});
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    // Log to stderr so stdout stays pure MCP JSON-RPC
    console.error(`[lipi-mcp v${VERSION}] ready — API: ${process.env.LIPI_API_URL ?? "https://lipi-api.bharosilo.com"}`);
}
main().catch((err) => {
    console.error("[lipi-mcp] fatal:", err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map
import http from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { gscTools } from "./tools/gsc/index.js";
import { bingTools } from "./tools/bing/index.js";
import { loadConfig, envValue } from "./config.js";
import type { Config } from "./types/config.js";

const SERVER_NAME = "@patchwindow/seo-mcp";
const SERVER_VERSION = "0.3.0";

function createMcpServer(config: Config): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  for (const tool of [...gscTools, ...bingTools]) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.schema,
      },
      async (args) => {
        try {
          return await tool.handler(args as never, config);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            content: [{ type: "text" as const, text: `Error: ${message}` }],
            isError: true,
          };
        }
      }
    );
  }

  return server;
}

export async function startStdioServer() {
  const server = createMcpServer(loadConfig());
  await server.connect(new StdioServerTransport());
}

const MAX_BODY_BYTES = 4 * 1024 * 1024;

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve(undefined);
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return;
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function jsonRpcError(code: number, message: string) {
  return { jsonrpc: "2.0", error: { code, message }, id: null };
}

/**
 * Streamable HTTP transport, stateless: every POST gets a fresh server + transport, so no
 * session state lives in memory and any request can be served after a restart. Listens on
 * HOST:PORT and serves MCP at MCP_HTTP_PATH (default /mcp), which is what
 * remote-mcp-manager expects. Authentication is left to whatever sits in front of it
 * (remote-mcp-manager's bearer-token proxy), so do not expose this port publicly on its own.
 */
export async function startHttpServer() {
  const config = loadConfig();
  const port = Number(envValue("PORT") ?? 8080);
  const host = envValue("HOST") ?? "0.0.0.0";
  const mcpPath = envValue("MCP_HTTP_PATH") ?? "/mcp";

  const httpServer = http.createServer(async (req, res) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;

    if (path === "/health") {
      sendJson(res, 200, { status: "ok" });
      return;
    }

    if (path !== mcpPath) {
      sendJson(res, 404, { error: "not found" });
      return;
    }

    if (req.method !== "POST") {
      // Stateless server: no SSE stream to resume (GET) and no session to end (DELETE).
      res.setHeader("Allow", "POST");
      sendJson(res, 405, jsonRpcError(-32000, "Method not allowed."));
      return;
    }

    let body: unknown;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, jsonRpcError(-32700, (err as Error).message));
      return;
    }

    const server = createMcpServer(config);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (err) {
      console.error("Error handling MCP request:", err);
      sendJson(res, 500, jsonRpcError(-32603, "Internal server error"));
    }
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, host, () => resolve());
  });
  console.error(`${SERVER_NAME} listening on http://${host}:${port}${mcpPath}`);

  const shutdown = () => {
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

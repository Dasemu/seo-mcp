#!/usr/bin/env node
import { startHttpServer, startStdioServer } from "./src/server.js";

const args = process.argv.slice(2);

if (args[0] === "auth" && args[1] === "gsc") {
  const { setupGsc } = await import("./cli/setup-gsc.js");
  await setupGsc();
  process.exit(0);
}

// Transport: `--http` / `--stdio` flags win, then MCP_TRANSPORT (http|stdio), else stdio.
const transport = args.includes("--http")
  ? "http"
  : args.includes("--stdio")
    ? "stdio"
    : (process.env.MCP_TRANSPORT?.trim().toLowerCase() || "stdio");

if (transport === "http") {
  await startHttpServer();
} else {
  await startStdioServer();
}

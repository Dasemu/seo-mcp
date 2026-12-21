# CLAUDE.md

## Overview
MCP server for Google Search Console, the Google Indexing API and Bing Webmaster Tools. Fork of
`patchwindow/seo-mcp` with a Streamable HTTP transport so it can be installed in
[remote-mcp-manager](https://github.com/Dasemu/remote-mcp-manager).

## Commands
- Install: `npm ci`
- Dev: `npm run dev` (stdio) or `npm run dev:http`
- Build: `npm run build` (`tsc`; the only static check)
- Start: `npm start` (`node dist/index.js --http`)
- Test / lint: none configured
- One-off GSC OAuth: `npm run auth:gsc` (run on your own machine, prints `GSC_REFRESH_TOKEN`)

## Architecture
`index.ts` selects the transport (`--http`/`--stdio`, else `MCP_TRANSPORT`) and calls `src/server.ts`.
Tools live in `src/tools/`, auth in `src/auth/`, env/config-file loading in `src/config.ts`.
Variables are listed in `.env.example`; the full tool reference is in `README.md`.

## Conventions
- TypeScript strict, ES modules, Node >= 20.
- Empty env vars count as unset. Never log or commit credentials or refresh tokens.

## Deployment
Run by remote-mcp-manager (Nixpacks, `nixpacks.toml`; it injects `PORT`/`HOST` and proxies an authenticated
`/mcp/<slug>`). The HTTP server has no authentication of its own: never expose its port directly.

## Git workflow
Not yet bootstrapped to the `development`/`main` workflow (no CI, no `development` branch): work on a
`feat/*` or `fix/*` branch and open a PR against `main`.

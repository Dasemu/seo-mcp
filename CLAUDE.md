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

```
feat/* ─┐
fix/*  ─┴─► development ──(release PR)──► main
                            hotfix/* ───► main
```

- `main` holds released code; `development` is the integration branch (to be created, see below).
  Both are to be protected: no deletion, no force push, no direct commits; changes land only through
  PRs with green CI (job `ci`).
- New work: `feat/<topic>` or `fix/<topic>` from `development`, PR into `development` (never `claude/*`).
  Urgent production fix: `hotfix/<topic>` from `main`, PR into `main`. Release: PR `development` → `main`, merge commit only.
- Quick checks: `bash .github/scripts/ci.sh quick`; full CI: `bash .github/scripts/ci.sh full`.
- Versioning is automatic (`.github/workflows/version.yml`, needs the `DEPLOY_KEY` secret); files with the version are
  listed in `.github/version-files`. Never edit the version by hand. Leave `version-bot` commits alone.
- Hooks in `.claude/` block commits when quick CI fails or the branch name is wrong, block pushes to protected
  branches and run full CI before finishing.
- Status: workflows and hooks are bootstrapped; the `development` branch, the branch ruleset and the `DEPLOY_KEY`
  are pending on the forge. Until then PRs target `main`.

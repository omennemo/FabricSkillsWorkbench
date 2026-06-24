# Fabric Skills Workbench

A React workbench that uses the [Cursor Agent SDK](https://cursor.com/docs/sdk/typescript) to invoke Microsoft Fabric skills. The first workflow templates end-to-end **Medallion Architecture** (Bronze / Silver / Gold) planning with a Senior Staff Engineer review sub-agent.

## Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/) (or use `npx tsc` / `npm` per package)
- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) — `az login` for local Fabric skill execution context
- [Cursor API key](https://cursor.com/dashboard/integrations) — set as `CURSOR_API_KEY`

## Setup

```bash
cp .env.example .env
# Edit .env and set CURSOR_API_KEY=

az login

pnpm install
pnpm dev
```

- **Web UI:** http://localhost:5173
- **API:** http://localhost:3001

## Architecture

- `apps/web` — React + MUI + Fluent/Fabric design tokens
- `apps/api` — Express + `@cursor/sdk` agent orchestration
- `packages/medallion-template` — shared Zod schemas and prompt builders
- `.cursor/agents/senior-staff-engineer.md` — review sub-agent definition
- `.cursor/skills/e2e-medallion-architecture` — symlink to skills-for-fabric skill

## Workflow

1. Fill in the medallion wizard (project, Bronze, Silver, Gold, orchestration).
2. Choose **Local** or **Cloud** agent runtime.
3. Click **Generate Plan** — the API runs a two-phase Cursor agent flow:
   - Phase 1: implementation plan (plan mode, no Fabric execution)
   - Phase 2: Senior Staff Engineer sub-agent review
4. View streaming plan and review in the run view.
5. Click **Proceed with setup**, then **Start Fabric implementation** — the agent runs in **execute mode** (Fabric REST API, lakehouses, notebooks, pipelines) via the e2e-medallion-architecture skill.

**Before implementing:** run `az login` on the machine hosting the API (local runtime) and ensure Fabric workspace permissions.

## Environment variables

| Variable | Description |
|----------|-------------|
| `CURSOR_API_KEY` | Cursor API key (server only) |
| `PORT` | API port (default `3001`) |
| `VITE_API_URL` | API base URL for web (default `http://localhost:3001`) |

## Local vs Cloud runtime

| Mode | When to use |
|------|-------------|
| **Local** | Uses host `az login` credentials and `~/.cursor/skills*` via `settingSources` |
| **Cloud** | Runs on Cursor VM; requires Git repo URL + branch in advanced settings |

## Security

- Never commit `.env` or expose `CURSOR_API_KEY` to the browser.
- The API proxies all Cursor SDK calls server-side.

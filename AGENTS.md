# Agent Operating Rules

This repo is a production lead-conversion SaaS. Treat it as a graph of runtime flows, not isolated files.

## Production-Grade Default

- Do not treat this app as a prototype, toy, or demo.
- Default to a revenue-grade multi-tenant SaaS standard: workspace isolation, deterministic data ownership, secure internal APIs, dashboard visibility, consultant handoff, observability, retries, and clear failure states.
- If a requested artifact would be incomplete without supporting runtime layers, say so before building it.
- Do not create impressive-looking skeletons that cannot run the real business pipeline.
- Be proactive: when the user asks for a workflow, page, prompt, or tool, map the full production flow it belongs to and identify the missing backend, database, security, and operations pieces.
- Challenge requests that would add surface area without increasing reliability, conversion, or maintainability.

## Before Any Task

1. Read `CLAUDE.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CHANGELOG.md`, and `CONTEXT.md`.
2. Check `git status --short --branch`.
3. Before editing a function, class, route handler, or component, run GitNexus impact analysis for the touched symbol.
4. State the blast radius and plan before making risky changes.

## Change Rules

- Do not revert user changes unless explicitly asked.
- Do not delete code unless usage is traced and the deletion is safe.
- Do not add dependencies without explicit approval.
- Keep API routes, response shapes, and user-facing behavior stable unless the task explicitly requires a behavior change.
- Update `CHANGELOG.md` and `CONTEXT.md` after significant runtime, schema, prompt, or deployment changes.
- Run validation before finishing: `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS` when scope warrants it.

## Current Production Priorities

- WhatsApp reply path must stay fast and deterministic.
- Priya must output structured qualification JSON while sending only the lead-facing `message`/`suggestedResponse`.
- Routing remains app-owned. AI can recommend a call, but deterministic services decide follow-up/call scheduling.
- Knowledge lookup is TXT/CSV keyword search, not embeddings or PDF parsing.
- Vapi and Bolna stay provider-neutral at the app boundary.

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **WA-FOLLOWUP-SAAS** (8353 symbols, 15515 relationships, 300 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> If any GitNexus tool warns the index is stale, run `npx gitnexus analyze` in terminal first.

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `gitnexus_impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `gitnexus_detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `gitnexus_query({query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `gitnexus_context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `gitnexus_impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `gitnexus_rename` which understands the call graph.
- NEVER commit changes without running `gitnexus_detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `gitnexus://repo/WA-FOLLOWUP-SAAS/context` | Codebase overview, check index freshness |
| `gitnexus://repo/WA-FOLLOWUP-SAAS/clusters` | All functional areas |
| `gitnexus://repo/WA-FOLLOWUP-SAAS/processes` | All execution flows |
| `gitnexus://repo/WA-FOLLOWUP-SAAS/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->

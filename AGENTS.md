# Agent Operating Rules

This repo is a production lead-conversion SaaS. Treat it as a graph of runtime flows, not isolated files.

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

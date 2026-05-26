# Changelog

Last updated: 2026-05-26

Detailed architecture/documentation changes are recorded in `architectural_decisions.md`.

Recent documentation changes:

- Created `discussion.md` for conversation memory.
- Created `architectural_decisions.md` for timestamped architecture decisions.
- Updated `AGENTS.md` with repo-local operating guidance.
- Added `docs/11-current-system-plain-language-walkthrough.md`.
- Added `docs/12-source-code-ai-agent-calling-tool-audit.md`.
- Added `docs/13-n8n-style-agent-tools-memory-deep-dive.md`.
- Recreated short root context files required by the current root instruction.

Runtime code has not been changed by these documentation updates.

## 2026-05-26 - Priya Contract And Memory Foundation

Changed:

- Added `src/lib/ai/priya-contract.ts`.
- Added `src/lib/ai/priya-memory.ts`.
- Updated `src/lib/ai/qualify.ts` so direct Priya requests the simplified Priya JSON contract and adapts it into the current `QualificationResult` pipeline.
- Updated `src/lib/ai/whatsapp-direct-advisor.ts` so Priya no longer owns operational fields such as AI call scheduling, booking finality, CRM sync, sequence enrollment, consultant assignment, or durable lead status.
- Updated `src/lib/services/whatsapp-agent.ts` to attach compact Priya memory session diagnostics to prepared WhatsApp traces.
- Added `test/priya-contract-memory.test.cjs`.
- Updated `test/whatsapp-agent-production-contract.test.cjs`.

Effect:

- Establishes the simplified Priya output contract and privacy-safe workspace-plus-phone memory session boundary.
- Direct Priya now speaks to the app through the lightweight contract, while the existing downstream send/update/routing pipeline still receives `QualificationResult`.
- Tool request execution is not fully wired yet.

Validation:

- `node --test test/priya-contract-memory.test.cjs`
- `node --test test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npx tsc --noEmit --pretty false`

## 2026-05-26 - App-Owned Priya Tool Request Execution

Changed:

- Added `src/lib/services/priya-whatsapp-tools.ts`.
- Updated `src/lib/services/whatsapp-agent.ts` to execute Priya `toolRequests` after direct agent output and before lead update/reply send.
- Updated `src/lib/ai/priya-contract.ts` and `src/lib/ai/qualify.ts` to preserve Priya tool requests, handoff signal, and confidence on the adapted result.
- Updated `src/lib/ai/whatsapp-direct-advisor.ts` so human handoff wording uses direct Priya plus app-owned handoff execution.
- Added `getWorkspaceAssetCatalogItem` in `src/lib/business-assets.ts` for workspace-scoped asset validation.
- Updated focused WhatsApp/Priya tests.

Effect:

- Priya can now request narrow app-owned tools for lead context, knowledge lookup, workspace image send, and human handoff.
- Human handoff is now executed by app logic from the simplified Priya contract, not by giving the chatbot broader workflow authority.
- The old tool-agent path still exists for remaining fallback cases.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-26 - n8n-Style Priya Session Memory Injection

Changed:

- Added `formatPriyaMemoryForPrompt` in `src/lib/ai/priya-memory.ts`.
- Updated `src/lib/services/whatsapp-agent.ts` so direct Priya receives a `PRIYA SESSION MEMORY` block before replying.
- Updated `src/lib/ai/qualify.ts` to label the combined context as app-preloaded context.
- Updated focused memory and WhatsApp contract tests.

Effect:

- Priya now has n8n-style attached memory scoped by workspace plus lead phone through the privacy-safe session key.
- Memory is still app-owned and database-backed; the prompt block is only the compact read model.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-direct-advisor.test.cjs`

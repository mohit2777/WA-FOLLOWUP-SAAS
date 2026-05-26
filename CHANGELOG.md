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

## 2026-05-26 - Live Priya WhatsApp Tool Execution

Changed:

- Updated `src/lib/services/whatsapp-agent.ts` so direct Priya runs with bounded live tools and finalizes through `finalizePriyaWhatsAppTurn`.
- Updated `src/lib/services/priya-whatsapp-tools.ts` to keep the live tool surface as the direct Priya tool path.
- Removed the old post-output Priya tool request execution from the WhatsApp runtime.
- Updated `src/lib/ai/whatsapp-direct-advisor.ts` so memory and visual requests stay on direct Priya with live tools.
- Updated focused WhatsApp/Priya tests.
- Added the user's "rewrite instead of layering, and cut the old flow completely" rule to `AGENTS.md`.

Effect:

- Priya can now execute `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, and `requestHumanHandoff` herself during the direct WhatsApp turn.
- Direct Priya must still return the app-bound JSON through `finalizePriyaWhatsAppTurn`.
- The app still validates tool side effects; Priya does not get tools for calls, bookings, CRM sync, durable status, durable score, consultant assignment, or routing.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-26 - Production-Style LLM Tool Test

Changed:

- Replaced the placeholder AI settings tool simulation in `src/lib/ai/runtime-validation.ts`.
- Updated `/api/integrations/ai/test` to run a workspace-aware Priya production dry run.
- Updated AI settings save validation to use the same workspace-aware runtime validation.
- Updated the settings UI labels from simulated tool test to production dry run.
- Updated `test/ai-runtime-test-button.test.cjs`.

Effect:

- The "Test LLM + Tools" button now creates a temporary diagnostic lead/conversation/messages/memory, loads real unified context, runs the configured provider through Priya live tools, validates `lookupLeadContext -> lookupKnowledge -> finalizePriyaWhatsAppTurn`, then cleans up the diagnostic lead.
- The test does not send WhatsApp messages.
- Hard-coded fake knowledge and fake old WhatsApp tool placeholders were removed.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-26 - Production Chat Agent Work Plan

Changed:

- Added `docs/14-production-chat-agent-plan.md`.
- Updated `CONTEXT.md`, `discussion.md`, and `architectural_decisions.md` to make the plan today's source of truth.

Effect:

- Defines the target production WhatsApp chat-agent flow, current code state, gaps, and ordered todo for cutting conflicting old agent paths.

Validation:

- Documentation only.

## 2026-05-26 - Cut Legacy WhatsApp Tool-Agent Runtime Branch

Changed:

- Refactored `src/lib/services/whatsapp-agent.ts` so normal inbound WhatsApp model execution uses only direct Priya live tools.
- Removed old runtime preparation for `createWhatsAppChatAgentTools`, old WhatsApp tool-agent prompt composition, `agent_execution.tool_agent`, direct AI fallback, technical fallback reply, and deterministic tool-context fallback from the normal inbound path.
- Added a hard finalizer check: Priya live mode fails if `finalizePriyaWhatsAppTurn` was not executed.
- Updated deterministic memory/image fast-path trace records to use target Priya tool names instead of old `replyToLead` / `finalizeConversationTurn` records.
- Updated `test/whatsapp-agent-production-contract.test.cjs` to assert the new production runtime contract.

Effect:

- Direct Priya live tools are now the only model-backed WhatsApp chat-agent path for normal inbound replies.
- Provider/tool-call failure is visible and retryable instead of being converted into a fake successful WhatsApp reply.
- The old WhatsApp tool-agent code still exists outside the runtime and should be treated as legacy until later cleanup.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/whatsapp-agent-production-contract.test.cjs`
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npm test` still fails only on the known unrelated missing demo prompt file and lead-routing booking-guard expectation.

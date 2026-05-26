# Architectural Decisions

Purpose: timestamp architecture decisions, accepted risks, and implementation changes. Keep this current until the related work is complete.

## 2026-05-26 00:00 IST - Created Local Memory And Decision Files

Decision:

- Add repo-local memory files requested by the user: `discussion.md`, `agents.md`, and `architectural_decisions.md`.

Previous state:

- Current worktree had several historical uppercase project docs deleted, including `AGENTS.md`, `CHANGELOG.md`, `CONTEXT.md`, and `DECISIONS.md`.
- There was no lowercase `discussion.md`, `agents.md`, or `architectural_decisions.md` in the repo root.

New state:

- `discussion.md` stores conversation summary, current chatbot simplification direction, open decisions, and worktree warnings.
- `agents.md` defines how future agents should read memory files, reason about this app, use tools, and avoid stale context.
- `architectural_decisions.md` stores timestamped architecture decisions and change records.

Files changed:

- `discussion.md`
- `agents.md`
- `architectural_decisions.md`

Runtime impact:

- None. Documentation/memory only.

Risk:

- On Windows, lowercase `agents.md` may be confused with the previously tracked uppercase `AGENTS.md`. The user explicitly requested lowercase `agents.md`, so this file was created as requested.
- Historical deleted docs were not restored.

Validation:

- `git diff --check -- discussion.md agents.md architectural_decisions.md` passed.
- ASCII check passed for `discussion.md`, `agents.md`, and `architectural_decisions.md`.

Follow-up:

- Decide whether this repo should standardize on lowercase `agents.md`, uppercase `AGENTS.md`, or both.

## 2026-05-26 00:05 IST - Working Direction For WhatsApp Chatbot Ownership

Decision status:

- Discussion direction, not implemented yet.

User proposal:

- The WhatsApp chatbot agent should only provide:
  - what reply to send
  - data/preferences collected
  - score
  - status
  - lead summary
  - human handoff
- AI calling and other downstream behavior should be handled by app logic later.
- The chatbot should be a single smart lightweight WhatsApp agent.
- The chatbot prompt should be split into:
  - workspace-editable tone/identity/fields/guidance layer
  - app-bound instruction/tool/output JSON layer

Assessment:

- This direction is correct in principle.
- Recommended refinement: the agent should output score/status as signals, while the app computes durable score and durable lead status.
- The app should own AI call scheduling, follow-up timing, consultant assignment, booking finality, CRM sync, and sequence/routing behavior.

Previous state in source:

- WhatsApp can run deterministic paths, direct JSON advisor, full tool-agent, repair fallback, direct fallback, and post-reply routing.
- AI calling has separate Vapi/Bolna prompt/tool/callback flows.
- Multiple layers can influence status, score, booking, handoff, and call decisions.

Target state:

- One WhatsApp agent contract.
- Priya owns natural reply and fact extraction.
- App owns business decisions and durable state.
- Tools are narrow and verified.

Files changed:

- No runtime files changed in this decision.
- This decision was recorded in `discussion.md` and `architectural_decisions.md`.

Risk:

- Existing code currently expects richer `QualificationResult` fields. Migration must be staged and tested.

Follow-up:

- Define final WhatsApp agent JSON schema.
- Decide which fields remain model-produced and which are app-normalized.
- Design migration away from normal WhatsApp tool-agent path.

## 2026-05-26 00:20 IST - Accepted WhatsApp Agent Ownership Model In Audit

Decision:

- Update `docs/12-source-code-ai-agent-calling-tool-audit.md` to reflect the accepted simplified WhatsApp agent ownership model.

Previous state:

- The audit recommended that Priya should not own workflow control, but it used an even stricter example where Priya did not output score/status at all.
- `discussion.md` still described score/status ownership as a refinement/open point.

New state:

- Priya may output `scoreSignal` and `statusSignal`, but these are advisory signals only.
- The app owns durable score, durable lead status, AI call scheduling, no-reply follow-up, booking finality, consultant assignment, sequence routing, and CRM sync.
- The accepted WhatsApp agent output is: exact reply, collected data/preferences, lead summary, score signal, status signal, handoff request, confidence, and narrow tool request.
- The accepted narrow WhatsApp tool surface is: lead context lookup, knowledge lookup, image send request, and human handoff request.
- The audit now records the two prompt layers: workspace-editable tone/identity/field collection layer and app-bound JSON/tool/output instruction layer.

Files changed:

- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- None. Documentation/architecture decision only.

Risk:

- Existing source still has the old richer `QualificationResult`, direct advisor JSON, tool-agent, fallback, and routing paths. This decision is not implemented yet.

Validation:

- `git diff --check -- docs/12-source-code-ai-agent-calling-tool-audit.md discussion.md architectural_decisions.md` passed.
- ASCII check passed for all three changed files.

Follow-up:

- Define the final JSON schema precisely.
- Design the migration from current WhatsApp agent flow to the simplified contract.

## 2026-05-26 00:45 IST - Adopted n8n-Style Tool And Memory Pattern For Priya

Decision status:

- Architecture direction, not implemented yet.

User proposal:

- Priya should use tools like an n8n AI Agent uses tools.
- Priya should have simple memory scoped by workspace ID plus phone number.

Decision:

- Accept the n8n-style agent pattern as the target mental model for Priya.
- Do not move core business ownership into n8n or into the chatbot agent.
- Priya should behave like one agent node inside an app-owned workflow.
- Tools should remain narrow: lead context lookup, knowledge lookup, image send request, and human handoff request.
- Memory should be logically scoped by workspace plus normalized phone.
- For production, prefer a privacy-safe session key such as `wa:{workspaceId}:{hmac(normalizedPhone)}`.
- Durable business memory remains in the app database through `LeadMemory`, messages, timeline, calls, bookings, and outbound records.

Previous state:

- The audit allowed a narrow tool request model, but did not deeply compare it to n8n's agent/tool/memory architecture.
- Missing root memory files were absent in the worktree.

New state:

- Added a dedicated n8n-style deep dive.
- Recreated short root memory files required by the current root instruction.
- Updated `AGENTS.md` and `discussion.md` so future sessions load the n8n-style direction.

Files changed:

- `CLAUDE.md`
- `ARCHITECTURE.md`
- `DECISIONS.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `AGENTS.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- None. Documentation/architecture only.

Risk:

- If n8n is later placed directly in the real-time WhatsApp path, it can add latency and another failure point unless the app still owns webhook verification, idempotency, retries, validation, outbound send, and state.

Validation:

- `git diff --check -- AGENTS.md CLAUDE.md ARCHITECTURE.md DECISIONS.md CHANGELOG.md CONTEXT.md discussion.md architectural_decisions.md docs/13-n8n-style-agent-tools-memory-deep-dive.md` passed.
- ASCII check passed for all changed memory and n8n deep-dive docs.

Follow-up:

- Decide whether n8n is only an architecture reference or an external runtime in some flows.
- Define the exact session key builder.
- Define the final Priya JSON schema and tool request contract.

## 2026-05-26 01:20 IST - Started Priya Contract And Memory Implementation

Decision status:

- Implemented first runtime-compatible slice, not full tool-agent removal.

Decision:

- Move first on chatbot/tool/app connection foundations before AI calling changes.
- Add a simplified Priya WhatsApp output contract in code.
- Add a privacy-safe Priya memory session key and compact memory shape.
- Wire the new memory session summary into agent trace diagnostics.
- Update direct Priya to request the simplified JSON contract.
- Adapt simplified Priya output back into the existing `QualificationResult` pipeline.
- Do not yet remove/demote the normal WhatsApp tool-agent fallback path.

Previous state:

- The simplified Priya contract existed only in docs.
- The memory key idea existed only in docs.
- WhatsApp traces showed unified context/tool catalog but not the new Priya memory session boundary.
- Direct Priya still requested the old large JSON contract with operational fields such as `nextAction` and `shouldTriggerCall`.

New state:

- `src/lib/ai/priya-contract.ts` defines and normalizes Priya output: reply, collected data, lead summary, score/status signals, handoff signal, confidence, and narrow tool requests.
- `src/lib/ai/priya-contract.ts` includes an adapter into the existing `QualificationResult` shape so migration can be staged.
- `src/lib/ai/priya-memory.ts` creates `wa:{workspaceId}:{digest}` session keys without exposing raw phone numbers.
- `src/lib/ai/priya-memory.ts` builds compact app-owned memory from `UnifiedContext`.
- `src/lib/ai/qualify.ts` now appends the simplified Priya JSON contract for direct qualification and adapts the result back to `QualificationResult`.
- `src/lib/ai/whatsapp-direct-advisor.ts` now tells direct Priya not to output `shouldTriggerCall`, booking finality, CRM actions, sequence enrollment, consultant assignment, or durable lead status.
- `src/lib/services/whatsapp-agent.ts` records a compact Priya memory summary in trace diagnostics during prompt preparation.
- `test/priya-contract-memory.test.cjs` covers contract normalization, adapter behavior, privacy-safe session keys, and compact memory summary.

Files changed:

- `src/lib/ai/priya-contract.ts`
- `src/lib/ai/priya-memory.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `src/lib/services/whatsapp-agent.ts`
- `test/priya-contract-memory.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium.
- Direct Priya is now instructed to return the simplified Priya JSON contract.
- The adapter converts that contract into the existing `QualificationResult` shape before lead update, WhatsApp send, automation state, and routing.
- WhatsApp agent trace diagnostics now include the compact Priya memory session summary.
- Tool-agent/direct-advisor routing selection behavior is unchanged.
- Tool-agent fallback still exists.

Risk:

- The adapter is now used by the direct Priya qualification path, but not by the WhatsApp tool-agent fallback path.
- Tool requests are parsed and represented, but app-owned execution for those requests is not fully wired yet.
- The next cutover step will be high risk because it changes side-effect execution timing and demotes the tool-agent path.

Validation:

- `node --test test/priya-contract-memory.test.cjs` passed.
- `node --test test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

Follow-up:

- Add app-owned tool request executor for image/handoff/memory/knowledge requests.
- Only after tests, demote normal WhatsApp `runToolAgent` fallback.

## 2026-05-26 15:25 IST - Added App-Owned Priya Tool Request Execution

Decision status:

- Implemented second runtime-compatible slice.

Decision:

- Execute Priya's simplified `toolRequests` through app-owned services after direct Priya returns JSON.
- Keep the app as the validator and side-effect owner.
- Demote human handoff requests from the old full WhatsApp tool-agent route into direct Priya plus app-owned handoff execution.
- Keep deterministic memory/asset paths and remaining tool-agent fallback in place for now.

Previous state:

- Direct Priya could output `toolRequests`, but the app did not execute them.
- Human handoff phrases were classified away from direct Priya into the old tool-agent path.
- Image asset validation existed in deterministic/tool-agent paths, not as a direct Priya contract executor.

New state:

- `src/lib/services/priya-whatsapp-tools.ts` executes:
  - `LOOKUP_LEAD_CONTEXT` as a read-only compact memory/context trace result.
  - `LOOKUP_KNOWLEDGE` as a read-only TXT/CSV knowledge search result.
  - `SEND_IMAGE` as a workspace-validated asset request that stages `qualification.assetId` and `assetCaption` for the existing WhatsApp send path.
  - `HUMAN_HANDOFF` as an app-owned handoff state transition that disables AI on the conversation, touches automation state, cancels pending routing jobs, records timeline, and refreshes memory.
- `src/lib/services/whatsapp-agent.ts` runs this executor after agent execution and before lead update/reply send.
- `src/lib/ai/priya-contract.ts` preserves Priya tool requests, handoff signal, and confidence on the adapted `QualificationResult`.
- `src/lib/ai/whatsapp-direct-advisor.ts` routes human handoff wording through direct Priya so the new executor owns the side effect.
- `src/lib/business-assets.ts` exposes a workspace-scoped image asset lookup helper for direct asset ID validation.

Files changed:

- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/ai/priya-contract.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `src/lib/business-assets.ts`
- `test/priya-contract-memory.test.cjs`
- `test/whatsapp-direct-advisor.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium.
- Direct Priya tool requests can now create real app-owned side effects for image staging and human handoff.
- Read tools are executed and traced, but they do not trigger a second Priya answer in this slice.
- The existing reply sender still sends the validated image asset and confirmation text.

Risk:

- `LOOKUP_LEAD_CONTEXT` and `LOOKUP_KNOWLEDGE` currently run after Priya has already written the reply, so they are trace/support tools in this slice, not second-pass answer tools.
- Normal visual requests often still hit deterministic asset handling before Priya.
- The old tool-agent path remains for memory/visual fallback and recovery; it is not fully removed yet.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.

Follow-up:

- Decide whether factual knowledge requests should use deterministic prefetch only or a controlled second Priya pass when the first reply asked for `LOOKUP_KNOWLEDGE`.
- Demote remaining visual/memory tool-agent fallback only after equivalent deterministic/app-owned coverage is tested.

## 2026-05-26 15:36 IST - Injected n8n-Style Session Memory Into Direct Priya

Decision status:

- Implemented.

Decision:

- Give direct Priya an attached memory block before she writes the WhatsApp reply.
- Scope memory by workspace plus normalized lead phone using the existing privacy-safe session key.
- Keep durable business memory in the app database; the prompt memory is a compact read model, not the source of truth.

Previous state:

- `src/lib/ai/priya-memory.ts` could build compact memory and a privacy-safe session key.
- WhatsApp traces recorded a summary of that memory.
- Direct Priya still received the broad app context, but not a distinct n8n-style attached memory block.

New state:

- `src/lib/ai/priya-memory.ts` exports `formatPriyaMemoryForPrompt`.
- `src/lib/services/whatsapp-agent.ts` builds the `wa:{workspaceId}:{digest}` memory session for the lead phone and injects a `PRIYA SESSION MEMORY` block before direct Priya replies.
- `src/lib/ai/qualify.ts` now labels the LLM context as app-preloaded context instead of only knowledge-base context.
- The memory block includes lead status/score, assigned consultant label, durable summary, known preferences, open questions, recent messages, and last assistant action.
- The memory block omits raw phone and internal asset IDs in the prompt-facing format.

Files changed:

- `src/lib/ai/priya-memory.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/ai/qualify.ts`
- `test/priya-contract-memory.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `ARCHITECTURE.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium.
- Direct Priya now has session memory before responding, so normal turns should be less forgetful and should avoid asking for details already present in memory.
- No schema change.
- No new external runtime or n8n dependency.

Risk:

- Prompt size increases because memory is now explicit. The memory block is compact and recent-message content is already truncated.
- Durable memory refresh remains post-reply; this change does not create a separate writable chat-memory table.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-direct-advisor.test.cjs` passed.

Follow-up:

- Consider a controlled second-pass answer only for rare cases where Priya asks for `LOOKUP_LEAD_CONTEXT` because preloaded memory was insufficient.

## 2026-05-26 15:58 IST - Replaced Post-Output Priya Tool Requests With Live Priya Tools

Decision status:

- Implemented.

Decision:

- User overrode the prior post-output tool request direction and explicitly wanted Priya to execute tools herself during the WhatsApp turn.
- Accept live tool execution for direct Priya, but keep the tool set bounded and app-owned.
- Remove the old post-output Priya tool-request executor from the WhatsApp runtime so direct Priya does not have two competing tool paths.
- Route memory and visual requests through direct Priya live tools instead of diverting them to the old WhatsApp tool-agent path.

Previous state:

- Direct Priya returned JSON first.
- The app then inspected `toolRequests` and executed a second app-owned request executor after Priya had already written the reply.
- Memory continuity and visual requests were classified away from direct Priya into the older WhatsApp tool-agent route.

New state:

- Direct Priya runs through `runToolAgent<QualificationResult>` with `toolChoice: "auto"` and `parallelToolCalls: false`.
- Direct Priya can call only `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, and `requestHumanHandoff`.
- Direct Priya must finish by calling `finalizePriyaWhatsAppTurn`, which returns the simplified Priya JSON shape adapted into `QualificationResult`.
- The runtime no longer calls `executePriyaWhatsAppToolRequests` after direct Priya output.
- Memory and image requests now stay on direct Priya with live tools.
- `AGENTS.md` now records the user's implementation preference: replace scoped old flows by completely cutting obsolete paths, not by layering or isolating stale fallbacks.

Files changed:

- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `test/whatsapp-direct-advisor.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `agents.md`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium to high.
- Direct WhatsApp Priya can now execute narrow tools before finalizing her reply.
- Tool calls may add model/tool round trips compared with the older one-shot JSON path.
- The old direct post-output tool execution path no longer runs, reducing duplicate ownership.

Risk:

- Live tool mode depends more on provider tool-call reliability.
- Tool calls can increase latency on turns that need memory, knowledge, image, or handoff tools.
- The old broad WhatsApp tool-agent still exists for fallback/recovery surfaces and must be demoted carefully in later work.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.

Follow-up:

- Watch real WhatsApp traces for tool-call latency and finalizer compliance.
- Decide later whether the remaining old WhatsApp tool-agent path should be removed entirely or kept only for explicit recovery.

## 2026-05-26 16:11 IST - Replaced Placeholder LLM Tool Test With Production Dry Run

Decision status:

- Implemented.

Decision:

- The Settings > AI "Test LLM + Tools" action must not pass by using placeholder memory/knowledge data or a fake old tool contract.
- Replace the old simulated validator with a production-style dry run using real workspace-owned database context and Priya live tools.
- Keep the dry run non-destructive for real customer data: create a temporary diagnostic lead/conversation/messages/memory, run the provider/tool action, then delete that diagnostic lead.

Previous state:

- The test made a basic direct "OK" chat call.
- It exposed fake in-memory tools named `lookupInteractionMemory`, `lookupKnowledgeBase`, `replyToLead`, and `finalizeConversationTurn`.
- The fake knowledge tool returned a hard-coded property option, so a provider could pass without proving it works against real app context.

New state:

- `src/lib/ai/runtime-validation.ts` creates a real temporary workspace-owned dry-run lead.
- The dry run loads context through `buildUnifiedContext`.
- The dry run executes the configured provider through `createPriyaWhatsAppLiveTools`.
- The required production dry-run tools are `lookupLeadContext`, `lookupKnowledge`, and `finalizePriyaWhatsAppTurn`.
- The settings page now labels the result as an LLM production dry run and shows a dry-run WhatsApp reply.
- Saving AI settings now validates with the same workspace-aware production dry-run function.

Files changed:

- `src/lib/ai/runtime-validation.ts`
- `src/app/api/integrations/ai/test/route.ts`
- `src/app/api/settings/route.ts`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `test/ai-runtime-test-button.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- Medium.
- Admin AI diagnostics now perform real database setup, context loading, provider tool calling, and cleanup.
- The test remains a dry run: it does not send WhatsApp messages and should not mutate real customer leads.

Risk:

- The test is more realistic and therefore can be slower.
- If cleanup fails, a lead tagged `runtime-diagnostic` may remain and should be safe to delete.
- Models that cannot reliably call tools will now fail instead of passing a placeholder test.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.

Follow-up:

- After deployment, run the button against the configured NVIDIA model and inspect the shown executed tool names and dry-run reply.

## 2026-05-26 16:25 IST - Defined Production Chat Agent Plan For Today's Work

Decision status:

- Planning decision.

Decision:

- Today's work should be governed by a single production chat-agent plan before more runtime changes are made.
- The plan defines the target WhatsApp event flow, ownership model, live Priya tool contract, current gaps, and today's todo order.
- The main technical direction is to cut conflicting old WhatsApp agent paths instead of layering more fallbacks.

Previous state:

- The repo had audits and n8n memory/tool notes, but no single work plan for the production-grade chat-agent cutover.
- Current code already has Priya live tools and production dry-run validation, but the old WhatsApp tool-agent path still exists.

New state:

- Added `docs/14-production-chat-agent-plan.md`.
- Updated `CONTEXT.md` and `discussion.md` so future work starts from this plan.

Files changed:

- `docs/14-production-chat-agent-plan.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- None. Planning/documentation only.

Risk:

- The plan calls for cutting old runtime paths later. Those future cuts will be high-impact and must be done with caller tracing and tests.

Validation:

- Documentation only; no runtime validation needed.

Follow-up:

- Start with Phase 1 and Phase 2 from `docs/14-production-chat-agent-plan.md`.

## 2026-05-26 16:55 IST - Cut Normal WhatsApp Runtime To Direct Priya Live Tools

Decision status:

- Implemented.

Decision:

- Remove the old WhatsApp tool-agent branch from normal inbound WhatsApp model execution.
- Make direct Priya live tools the only model-backed chat-agent runtime path.
- Fail visibly when Priya live mode does not execute `finalizePriyaWhatsAppTurn`.

Previous state:

- `executeWhatsAppAgentTurn` could use deterministic paths, direct Priya live tools, old `agent_execution.tool_agent`, old direct AI fallback, a technical fallback reply, and deterministic tool-context fallback.
- Prompt preparation still built the old `createWhatsAppChatAgentTools` tool catalog and old tool-agent prompt even when direct Priya was the target runtime.
- Deterministic memory/image paths still wrote old synthetic tool names such as `replyToLead`, `finalizeConversationTurn`, and `lookupInteractionMemory`.

New state:

- `src/lib/services/whatsapp-agent.ts` prepares only direct Priya live-tool prompt metadata and direct Priya live-tool catalog for normal WhatsApp traces.
- `executeWhatsAppAgentTurn` has one model-backed path: `agent_execution.direct_priya_live_tools`.
- Old WhatsApp tool-agent runtime branch, old direct fallback, technical fallback reply, and deterministic tool-context fallback were removed from the normal inbound runtime.
- Priya live mode asserts that `finalizePriyaWhatsAppTurn` was executed. If not, the turn fails and the queue can retry instead of sending a fake success reply.
- Deterministic memory and image pre-agent paths remain, but their trace records use `lookupLeadContext` and `requestImageSend`.

Files changed:

- `src/lib/services/whatsapp-agent.ts`
- `test/whatsapp-agent-production-contract.test.cjs`
- `CONTEXT.md`
- `discussion.md`
- `CHANGELOG.md`
- `docs/14-production-chat-agent-plan.md`
- `architectural_decisions.md`

Runtime impact:

- High.
- Normal inbound WhatsApp model execution no longer falls back to the old broad WhatsApp tool-agent contract.
- Provider/tool-call failure can now fail the automation job instead of sending a generic fallback WhatsApp reply.

Risk:

- Workspaces using a provider/model that does not reliably execute tool calls will now fail visibly until provider configuration is fixed.
- Legacy WhatsApp tool-agent source and dashboard descriptions still exist outside the normal runtime and need a later cleanup decision.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/whatsapp-agent-production-contract.test.cjs`
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npm test` still has the pre-existing unrelated failures:
  - `test/agent-identity-prompt.test.cjs`: missing `data/demo/thinkbigpropmgmt/setup/prompts/whatsapp-chat-prompt.txt`.
  - `test/lead-routing-simulation.test.cjs`: scheduled forced call booking guard expectation remains `false` but current result is `true`.

Follow-up:

- Update remaining non-runtime legacy dashboard/descriptive surfaces that still describe `replyToLead` / `finalizeConversationTurn` as the WhatsApp production path.
- Run the broader focused Priya/AI dry-run suite before pushing.

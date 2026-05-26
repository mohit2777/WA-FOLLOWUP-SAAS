# Discussion Memory

Purpose: read this file before planning or changing this repo. It stores the working conversation summary, current product direction, open decisions, and user preferences.

Last updated: 2026-05-26

## Current Situation

The current `WA-FOLLOWUP-SAAS` app has real production pieces: workspace ownership, WhatsApp webhook intake, database jobs, Priya WhatsApp agent, Vapi/Bolna calling, tools, lead routing, bookings, and dashboard visibility.

The current weakness is architectural confusion around the chatbot and calling system. WhatsApp agent logic, tool-agent logic, direct JSON qualification, deterministic routing, voice tools, and provider callbacks all overlap in ownership.

Recent source-code audit created:

- `docs/12-source-code-ai-agent-calling-tool-audit.md`

Main audit conclusion:

- The app should own workflow decisions.
- Priya should own lead-facing wording and extraction.
- Tools should perform narrow verified actions.
- Routing should own business decisions such as calls, follow-ups, handoff, and booking progression.
- Database should own durable state.

## Current User Direction

The user wants the WhatsApp chatbot agent simplified into one smart, lightweight WhatsApp agent.

The user proposed that the chatbot agent should only tell the app:

- what reply to send
- data/preferences collected
- score
- status
- lead summary
- human handoff

The user wants AI calling and other downstream actions handled by app logic, not by the WhatsApp chatbot agent.

Assessment:

This direction is accepted as the working architecture. The agent should not directly own AI calling, follow-up timing, consultant assignment, booking finality, sequence enrollment, durable lead status, durable lead score, or CRM sync. Those should be deterministic app-owned decisions.

Accepted refinement:

The chatbot agent should output:

- `reply`: exact WhatsApp text to send
- `collectedData`: fields or preferences captured in this turn
- `leadSummary`: short current lead summary
- `statusSignal`: conversational state signal, not necessarily final durable lead status
- `scoreSignal`: optional confidence/interest score signal; the app normalizes final durable score
- `handoffRequested`: whether the lead explicitly needs a human
- `confidence`: confidence in the extraction and reply
- `toolRequests`: narrow requests such as image lookup/send or database lookup, if supported by the selected route

The app should compute:

- durable lead status
- durable score
- missing fields
- whether to call
- when to call
- whether to follow up
- consultant assignment
- booking state
- CRM sync
- sequence enrollment

## Proposed Chatbot Prompt Architecture

The user wants the chat agent system prompt split into two layers.

### Layer 1: Workspace-Editable Tone And Collection Layer

This layer can differ across workspaces.

It should define:

- agent tone and identity
- business description
- fields to collect
- how to collect fields naturally
- workspace-specific do/don't language
- business-specific guidance
- supported languages if needed

This layer should not define app mechanics, JSON protocol, tool schemas, database behavior, routing rules, or provider behavior.

### Layer 2: App-Bound Instruction Layer

This layer is controlled by the app and should not be workspace-editable.

It should define:

- exact output format
- required JSON shape
- safety rules
- tool names and tool usage rules
- what the agent may decide
- what the app owns
- what never appears in the WhatsApp reply

This layer should be small, strict, and stable.

## Suggested WhatsApp Agent Tools

The user suggested tools for:

- sending image URL and caption
- looking up into the database

Recommended tool set for a simplified WhatsApp agent:

1. `lookupLeadContext`
   - Read-only.
   - Fetches known lead profile, preferences, memory, previous messages, bookings, and consultant assignment.
   - Should be called only when the preloaded context is insufficient or the lead asks about previous context.

2. `lookupKnowledge`
   - Read-only.
   - Fetches workspace facts such as projects, pricing ranges, amenities, availability notes, policies, FAQs, and process details.
   - Should be used for factual questions only.

3. `requestImageSend`
   - Narrow side-effect request.
   - Agent asks the app to send a known image URL/asset with a caption.
   - The app validates the asset belongs to the workspace before sending.

4. `requestHumanHandoff`
   - Narrow side-effect request.
   - Used only when the lead explicitly asks for a human or the agent confidence is too low.

Avoid giving the WhatsApp agent tools for:

- starting AI calls
- enrolling sequences
- directly changing durable lead status
- directly booking final appointments without app validation
- direct CRM sync
- direct routing decisions

## Open Discussion Items

- Final exact JSON schema for the simplified WhatsApp agent.
- Exact list of fields to collect for real-estate leads.
- Whether image sending should be a tool call or deterministic app path after agent requests an image.
- Whether database lookup should be one generic tool or split into lead memory and knowledge tools.
- How to migrate current `qualifyLead`, tool-agent, and routing logic without breaking production.

## n8n-Style Tool And Memory Direction

The user wants Priya to use tools like an n8n AI Agent uses tools, with simple agent memory disguised/scoped by workspace ID plus phone number.

Assessment:

- This is directionally correct if n8n is treated as the architecture pattern, not automatically as the runtime owner.
- Priya should behave like one n8n-style agent node inside an app-owned workflow.
- The app should remain responsible for Meta webhook verification, tenant isolation, database state, retries, outbound sends, routing, booking finality, calls, and dashboard visibility.
- The memory key should logically be `workspaceId + normalizedPhone`.
- For production privacy, prefer `wa:{workspaceId}:{hmac(normalizedPhone)}` instead of raw phone numbers in logs or third-party execution history.
- Simple agent memory should hold recent conversation continuity only.
- Durable business memory should stay in the app database through `LeadMemory`, messages, timeline, bookings, calls, and outbound records.

New deep dive:

- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Implementation started:

- Added the simplified Priya WhatsApp output contract in `src/lib/ai/priya-contract.ts`.
- Added the privacy-safe Priya memory/session helper in `src/lib/ai/priya-memory.ts`.
- Wired the compact Priya memory session summary into WhatsApp agent trace diagnostics.
- Updated direct Priya qualification to request the simplified Priya JSON contract.
- Added an adapter so simplified Priya output still flows into the existing `QualificationResult` pipeline.
- Added `test/priya-contract-memory.test.cjs`.
- The live WhatsApp reply/send/update/routing pipeline still receives `QualificationResult`, so downstream behavior remains compatible.
- Added app-owned execution for Priya tool requests in `src/lib/services/priya-whatsapp-tools.ts`.
- Direct Priya tool requests now support lead context lookup, knowledge lookup, validated workspace image request, and human handoff request.
- Human handoff phrases now stay on direct Priya and are executed by the app-owned handoff tool executor instead of forcing the old full WhatsApp tool-agent path.
- Direct Priya now receives a preloaded `PRIYA SESSION MEMORY` block before replying.
- The memory block is keyed by `workspaceId + phone` through the privacy-safe `wa:{workspaceId}:{digest}` session key.
- The memory block contains durable summary, known preferences, open questions, recent messages, last assistant action, lead status/score, and assigned consultant label.
- User explicitly corrected the tool direction: Priya should be able to execute the approved tools herself during the turn, like an n8n agent, not only emit tool requests for the app to execute after JSON.
- Direct Priya now runs through bounded live tools: `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, `requestHumanHandoff`, and `finalizePriyaWhatsAppTurn`.
- Memory and visual requests now stay on direct Priya with live tools instead of being diverted to the old WhatsApp tool-agent route.
- The old post-output Priya tool-request executor was removed from the WhatsApp runtime so direct Priya has one tool path, not two competing paths.
- The normal inbound WhatsApp model runtime no longer falls back to the old WhatsApp tool-agent path.
- Direct Priya live tools are now the only model-backed path for normal inbound WhatsApp replies.
- Missing `finalizePriyaWhatsAppTurn` is now a hard failure for Priya live mode, so provider/tool-call failure is visible instead of being hidden by a fake completion.
- The old WhatsApp tool-agent source still exists outside the normal runtime and should be treated as legacy until removed or explicitly repurposed.
- New user preference recorded in `AGENTS.md`: when replacing behavior, completely cut the old flow and rewrite the scoped section cleanly. Do not isolate the old flow as a fallback unless the user explicitly approves that exception.
- User flagged that the Settings > AI "Test LLM + Tools" result was misleading because it used placeholder-style fake memory/knowledge tools. The test path has been changed to a production-style dry run: create a temporary workspace-owned lead/conversation/messages/memory, load real unified context, run the configured provider through Priya's live tools, validate tool order, return the dry-run reply, and delete the temporary lead afterward. It does not send a WhatsApp message.
- Today's stated goal is to make the WhatsApp chat agent run like a real production-grade system. The working plan is now `docs/14-production-chat-agent-plan.md`. Today's work should follow that plan instead of adding unrelated features.

## Current Worktree Warning

As of 2026-05-26, several previously tracked root docs and v2 docs are deleted in the working tree, including uppercase `AGENTS.md`, `CHANGELOG.md`, `CONTEXT.md`, `DECISIONS.md`, and `docs/v2/*`.

Do not restore or delete those unless the user explicitly confirms the desired cleanup/reset state.

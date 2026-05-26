# Current Context

Last updated: 2026-05-26

Current focus:

- Make the WhatsApp chat agent production-grade by following `docs/14-production-chat-agent-plan.md`.

Current working direction:

- Use an n8n-style mental model for tools and memory where helpful.
- Keep app-owned workflow decisions inside the app.
- Use memory scoped by workspace and lead phone, but store durable business memory in the app database.
- Prefer a simple recent-chat memory for the agent and a durable lead memory for business facts.
- Priya contract and memory foundation has started in code.
- Direct Priya now requests the simplified contract, then adapts it back into the existing `QualificationResult` downstream pipeline.
- Priya tool request execution now exists in `src/lib/services/priya-whatsapp-tools.ts`.
- Direct Priya now executes approved tools herself during the turn: lead-context lookup, knowledge lookup, validated workspace image staging, and human handoff.
- The old post-output Priya tool request execution path has been removed from the WhatsApp runtime to avoid competing direct-tool ownership.
- Human handoff wording now stays on direct Priya and app-owned execution disables AI, updates automation state, records timeline, cancels routing, and refreshes memory.
- Direct Priya now receives explicit n8n-style session memory before replying.
- Session memory is differentiated per lead by workspace ID plus normalized phone through the privacy-safe `wa:{workspaceId}:{digest}` key.
- The prompt-facing memory block is compact and read-only; durable business memory remains in database-owned `LeadMemory`, messages, timeline, calls, bookings, and outbound records.
- Memory and visual requests now stay on direct Priya with live tools instead of going to the old WhatsApp tool-agent path.
- Settings > AI "Test LLM + Tools" now runs a production-style Priya dry run against real workspace database context and live Priya tools. It creates and later deletes a temporary diagnostic lead; it does not send WhatsApp.
- User preference recorded in `AGENTS.md`: when replacing behavior, completely cut the obsolete flow and rewrite the scoped path cleanly instead of isolating old logic or layering patches over stale logic.
- Normal inbound WhatsApp model execution now has one model-backed path: direct Priya live tools.
- The old WhatsApp tool-agent branch, old direct fallback, technical fallback reply, and deterministic tool-context fallback were cut from `src/lib/services/whatsapp-agent.ts`.
- If direct Priya fails or the provider does not call `finalizePriyaWhatsAppTurn`, the turn fails visibly and the automation job can retry instead of sending a fake fallback reply.
- Deterministic memory and image fast paths remain as app-owned pre-agent paths, but their trace records now use target Priya tool names instead of old `replyToLead` / `finalizeConversationTurn` names.

Important files:

- `discussion.md`
- `architectural_decisions.md`
- `docs/14-production-chat-agent-plan.md`
- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `docs/11-current-system-plain-language-walkthrough.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Known risk:

- The current source still contains overlapping deterministic routing, voice tool, and callback ownership paths.
- Remaining risk: legacy WhatsApp tool-agent files and dashboard descriptions still exist outside the normal inbound runtime and should be marked legacy or removed in a later cleanup.
- Live Priya tools may increase latency and depend on provider tool-call compliance.
- The AI settings production dry run is more realistic and can be slower than the old placeholder test.
- Prompt size is slightly larger because direct Priya now receives explicit compact memory.

# Current Context

Last updated: 2026-05-26

Current focus:

- Audit and redesign the WhatsApp chatbot agent, tool structure, AI calling ownership, and memory model.

Current working direction:

- Use an n8n-style mental model for tools and memory where helpful.
- Keep app-owned workflow decisions inside the app.
- Use memory scoped by workspace and lead phone, but store durable business memory in the app database.
- Prefer a simple recent-chat memory for the agent and a durable lead memory for business facts.
- Priya contract and memory foundation has started in code.
- Direct Priya now requests the simplified contract, then adapts it back into the existing `QualificationResult` downstream pipeline.
- Priya tool request execution now exists in `src/lib/services/priya-whatsapp-tools.ts`.
- The app now executes direct Priya requests for lead-context lookup, knowledge lookup, validated workspace image staging, and human handoff.
- Human handoff wording now stays on direct Priya and app-owned execution disables AI, updates automation state, records timeline, cancels routing, and refreshes memory.
- Direct Priya now receives explicit n8n-style session memory before replying.
- Session memory is differentiated per lead by workspace ID plus normalized phone through the privacy-safe `wa:{workspaceId}:{digest}` key.
- The prompt-facing memory block is compact and read-only; durable business memory remains in database-owned `LeadMemory`, messages, timeline, calls, bookings, and outbound records.

Important files:

- `discussion.md`
- `architectural_decisions.md`
- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `docs/11-current-system-plain-language-walkthrough.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Known risk:

- The current source still contains overlapping direct advisor, tool-agent, fallback, deterministic routing, voice tool, and callback ownership paths.
- Remaining risk: the old WhatsApp tool-agent path still exists for memory/visual fallback and recovery. Read-only Priya tool lookups currently run after Priya's first reply, so they are not yet second-pass answer tools.
- Prompt size is slightly larger because direct Priya now receives explicit compact memory.

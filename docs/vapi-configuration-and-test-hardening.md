# Vapi Configuration and Test Hardening

Last updated: 2026-05-04

## Official Contract Used

This app follows the current Vapi custom-tool contract:

- Tool-call webhooks receive `message.type = "tool-calls"` with `toolCallList`.
- Tool responses return `{ "results": [{ "toolCallId": "...", "result": "..." }] }`.
- Tool errors should also be returned inside `results` with an `error` string.
- Tool `result` and `error` values should be single-line strings so Vapi does not ignore them.
- Sync tools are preferred for immediate operations like memory lookup, RAG, booking, handoff, and lead-status updates.
- Dynamic call context should be passed through `assistantOverrides.variableValues` when placing calls.

Sources:

- https://docs.vapi.ai/tools/custom-tools
- https://docs.vapi.ai/tools/custom-tools-troubleshooting
- https://docs.vapi.ai/assistants/dynamic-variables
- https://docs.vapi.ai/server-url/setting-server-urls

## Runtime Design

The saved Vapi assistant is managed from Settings -> Vapi.

When the assistant is provisioned, the app attaches these server-side tools:

- `lookupInteractionMemory`: reads prior WhatsApp messages, previous call summaries/transcripts, bookings, outbound follow-ups, and durable lead memory.
- `lookupKnowledgeBase`: retrieves approved knowledge-base chunks for factual answers.
- `bookCustomerAppointment`: creates a booking and persists the lead outcome.
- `requestHumanHandoff`: disables autonomous handling and records the handoff reason.
- `updateLeadStatus`: stores durable lead state changes made during the call.

The assistant webhook is `/api/webhooks/vapi`. Tool routes are separate so Vapi can call each tool directly and receive a small deterministic result.

## Hardening Rules

- Do not return raw objects from Vapi tools. Use the shared Vapi tooling helpers so results are serialized, single-line, and size-limited.
- Do not return HTTP 500 for a single tool execution failure. Return a Vapi `results` item with an `error` string so the assistant can continue the call gracefully.
- Keep Vapi tools sync (`async: false`) unless a tool is intentionally fire-and-forget.
- Keep tool responses short enough for voice-agent context. Long memory or RAG payloads are truncated before returning to Vapi.
- Re-save Vapi settings after changing tool definitions so the remote assistant is updated.

## Test Maker Coverage

The simulator should not bypass production logic for Vapi.

The hardened test path now exercises:

- Real Vapi interaction-memory tool route.
- Real Vapi RAG tool route.
- Real Vapi booking tool route.
- Real Vapi lead-status tool route.
- Real Vapi webhook event processor for call status and end-of-call reports.

Use the full customer journey simulator when checking whether WhatsApp, sequence enrollment, Vapi tools, booking, call logs, memory refresh, and lead status are wired together.

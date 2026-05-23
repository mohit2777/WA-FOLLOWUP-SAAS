# Architecture

## System Shape

- Next.js app with App Router routes under `src/app`.
- Prisma-backed persistence via `src/lib/prisma`.
- Workspace-scoped runtime configuration controls WhatsApp, AI chat, AI calling, assets, sequences, bookings, and consultant assignment.
- WhatsApp inbound handling is orchestrated in `src/lib/services/whatsapp-agent.ts`.
- Sequence automation is orchestrated in `src/lib/services/sequences.ts` and invoked by cron, automation jobs, and enrollment/start flows.
- AI calling is provider-neutral at the app boundary, with Vapi and Bolna adapters sharing common tool and call concepts.
- GitNexus is the code graph reference for impact analysis before structural changes.

## Key Runtime Flows

- WhatsApp webhook or simulation -> `handleIncomingMessage` -> context/memory/assets -> deterministic reply, direct Priya advisor JSON call, or tool-agent path -> persist outbound message -> automation state update.
- Normal WhatsApp advisory/qualification turns use direct advisor mode: app loads lead/database/knowledge context first, then `qualifyLead` makes one structured JSON LLM call. Tool-agent mode remains for side-effect cases such as visual assets, prior-memory recall questions, and human handoff.
- WhatsApp structured state -> `replyToLead.message` becomes the outbound text -> `finalizeConversationTurn` produces intent, summary, data points, missing fields, consultant action, and call recommendation -> `buildRealEstateLeadUpdate` stores `realEstateQualification` and syncs `realEstateProfile`.
- WhatsApp reply delivery is the critical serverless path. After the reply and automation-state update, deterministic routing gets only a bounded budget; memory refresh and trace success are best-effort so webhook-triggered jobs do not stay leased after Vercel timeouts.
- WhatsApp reply-path observability is stage-timed inside `handleIncomingMessage`. Latency diagnostics are emitted to logs and AI turn traces for context build, model path, tool path, WhatsApp send, automation-state update, and deterministic routing.
- On Vercel Hobby, minute-level cron is unavailable. Inline WhatsApp AI processing remains available but bounded until a Pro cron or external worker is configured.
- Sequence enrollment/start/cron/job -> `executeSequenceNode` -> node-specific action -> next-edge recursion or completion/failure.
- Real-estate starter sequence templates live in `src/lib/real-estate/sequence-templates.ts` and are used by `/dashboard/sequences` when creating a new flow. They intentionally use only currently executable linear node types.
- Voice calling route -> provider adapter -> AI-calling tool endpoints -> workspace/lead state updates.

## Current Refactor Area

Batch 3 is restricted to high-risk extraction inside:

- `src/lib/services/sequences.ts`
- `src/lib/services/whatsapp-agent.ts`

No API contracts, route paths, response shapes, or user-facing behavior should change.

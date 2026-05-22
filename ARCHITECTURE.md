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

- WhatsApp webhook -> store inbound lead/conversation/message -> enqueue `PROCESS_INBOUND_MESSAGE` -> Vercel cron or external worker -> `handleIncomingMessage` -> context/memory/assets -> AI or deterministic reply -> persist outbound message -> automation state update.
- WhatsApp structured state -> `replyToLead.message` becomes the outbound text -> `finalizeConversationTurn` produces intent, summary, data points, missing fields, consultant action, and call recommendation -> `buildRealEstateLeadUpdate` stores `realEstateQualification` and syncs `realEstateProfile`.
- WhatsApp reply delivery is the critical serverless path. After the reply and automation-state update, deterministic routing gets only a bounded budget; memory refresh and trace success are best-effort so webhook-triggered jobs do not stay leased after Vercel timeouts.
- Production webhook intake is queue-first by default. Inline WhatsApp AI processing is opt-in only, and `vercel.json` registers `/api/cron/sequences` every minute so Vercel can recover and process queued automation jobs with the `CRON_SECRET` authorization header.
- Sequence enrollment/start/cron/job -> `executeSequenceNode` -> node-specific action -> next-edge recursion or completion/failure.
- Voice calling route -> provider adapter -> AI-calling tool endpoints -> workspace/lead state updates.

## Current Refactor Area

Batch 3 is restricted to high-risk extraction inside:

- `src/lib/services/sequences.ts`
- `src/lib/services/whatsapp-agent.ts`

No API contracts, route paths, response shapes, or user-facing behavior should change.

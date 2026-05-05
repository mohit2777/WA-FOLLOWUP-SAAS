# Orchestration, Memory, And Queue Bugs

Prepared on: 2026-05-05

This file records the runtime reliability bugs found while reviewing the running app in `D:\follow up system`. The product already has the right core primitives: `AutomationJob`, `AgentTurnTrace`, `ProviderEvent`, `LeadMemory`, bookings, sequences, WhatsApp, and Vapi. The issue is not missing product surface; it is the reliability contract between webhook intake, queued processing, tool execution, traces, and memory.

## Current Runtime Contract

The intended WhatsApp inbound path is:

1. `POST /api/webhooks/whatsapp` verifies Meta traffic.
2. The route stores the provider event, lead, conversation, and inbound message.
3. The route creates an `AgentTurnTrace`.
4. The route enqueues an `AutomationJob` with type `PROCESS_INBOUND_MESSAGE`.
5. The automation worker leases the job and calls `handleIncomingMessage`.
6. The pipeline builds context, runs the tool agent, sends the WhatsApp reply, updates lead state, records traces, and refreshes `LeadMemory`.

That contract is good. The bugs below were places where the implementation could violate or weaken it.

## Bug 1: WhatsApp Webhook Defaulted To Inline AI Processing

### Evidence

- `src/app/api/webhooks/whatsapp/route.ts` has `export const maxDuration = 60`.
- The webhook previously treated inline processing as enabled unless `WHATSAPP_WEBHOOK_INLINE_PROCESSING` was exactly `"false"`.
- Local logs showed a `PROCESS_INBOUND_MESSAGE` job taking about 72 seconds, with `executedToolCount: 0` and `usedTechnicalFallback: true`.

### Why This Is A Bug

Long model/tool work inside the webhook can exceed serverless request budgets and leave behavior ambiguous: the inbound message may be stored, but the reply may stall, retry late, or fall back after a slow turn. The webhook should be an intake boundary, not the main worker.

### Fix Applied

- Queue-first behavior is now the default in every environment.
- Inline webhook processing is opt-in through `WHATSAPP_WEBHOOK_INLINE_PROCESSING=true`.
- Inline limits default to one job with one worker and stay bounded even when inline mode is enabled.
- The queue-first worker kick uses a short bounded wait so the webhook does not spend most of its 60-second budget waiting for cron.
- Queue-kick failure inline fallback is disabled by default and controlled by `WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE=true`.
- `test/whatsapp-queue-policy.test.cjs` covers queue-first defaults and inline override limits.

### Files

- `src/app/api/webhooks/whatsapp/route.ts`
- `.env.example`

## Bug 2: Queue Kick Failure Could Re-Enter Inline AI Work

### Evidence

When inline processing was disabled, the webhook attempted `kickAutomationQueueProcessing`. If that kick failed, it could immediately fall back to inline `processAutomationJobsByIds` with the same default inline limit.

### Why This Is A Bug

Disabling inline processing should mean the webhook stays queue-first. A failed worker kick should be visible as an operational problem, not silently converted into long webhook execution.

### Fix Applied

- Queue-kick inline fallback now has its own explicit boolean gate.
- A failed queue kick logs `webhooks.whatsapp.queueKickFailedInlineFallbackSkipped` instead of running the AI turn inside the webhook.
- The related `AgentTurnTrace` diagnostics record that the job remains queued and the worker is expected to pick it up.
- Operators can still opt in to emergency inline fallback with `WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE=true`.

### Files

- `src/app/api/webhooks/whatsapp/route.ts`
- `.env.example`

## Bug 3: Main WhatsApp Agent Context Did Not Include Structured Interaction Memory

### Evidence

- `buildUnifiedContext` supports `includeInteractionMemory`.
- The main inbound `handleIncomingMessage` path called `buildUnifiedContext` without that option.
- `formatContextForPrompt` only includes `INTERACTION MEMORY` when `interactionMemoryContext` exists.
- Therefore the tool agent often received durable `LeadMemory` summary, but not the richer cross-channel memory block unless the model successfully called `lookupInteractionMemory`.

### Why This Is A Bug

The app has memory, but the primary agent path could still act memory-poor on normal turns. This is especially fragile when the tool-agent path fails before tools execute, because a zero-tool turn never reaches `lookupInteractionMemory`.

### Fix Applied

- The main WhatsApp inbound context now prefetches structured interaction memory for memory-sensitive turns when the workspace architecture has lead memory enabled.
- Ordinary turns still receive durable `LeadMemory`, while the heavier interaction-memory lookup is reserved for messages about previous chats, sent assets, calls, bookings, schedules, or follow-ups.
- Trace diagnostics now record whether interaction memory context was present and whether prefetch was enabled for the inbound turn.

### Files

- `src/lib/services/pipeline.ts`

## Bug 4: Operational Visibility Was Split Across Docs And Logs

### Evidence

The system explanation describes common failure modes, but there was no focused bug file for the current reliability problems: stale leases, unsafe inline execution, zero-tool fallbacks, queue-kick failures, and missing interaction memory in the main prompt context.

### Why This Is A Bug

Operators need a short incident-oriented file that says what to inspect first. Without that, debugging drifts into generic AI/provider speculation instead of checking `AutomationJob`, `AgentTurnTrace`, `ProviderEvent`, and `LeadMemory` state.

### Fix Applied

- Added this focused bug file.

## What To Inspect First In Production

For missing WhatsApp replies:

1. `AutomationJob` rows with `status` in `PENDING`, `LEASED`, or `DEAD_LETTER`.
2. Expired `LEASED` jobs where `leaseExpiresAt <= now`.
3. `AgentTurnTrace` rows for the inbound message, especially `status`, `errorStage`, `usedTechnicalFallback`, `usedDirectAiFallback`, and `executedTools`.
4. `ProviderEvent` rows still `PENDING` after the inbound job should have completed.
5. `LeadMemory` freshness versus the lead's latest message/call/booking update.

For repeated generic fallback replies:

1. Check whether traces show `executedTools` as an empty array.
2. Check provider/model/tool-schema logs from `runToolAgent`.
3. Check whether direct fallback also failed.
4. Confirm the model selected in settings supports tool calls with the provider path being used.

## Remaining Follow-Up Work

- Add an admin/API recovery action to requeue stale `LEASED` jobs safely.
- Add a queue health panel that groups jobs by status, age, type, and workspace.
- Add an alert for successful traces with `executedTools = []` and technical fallback.
- Add a production-safe database health script that prints queue, trace, provider-event, and memory coverage without exposing secrets.

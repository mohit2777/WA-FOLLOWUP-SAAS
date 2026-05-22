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
- Queue-kick failure inline fallback is enabled by default for the fresh inbound job only, so a missing or unreachable worker trigger does not make WhatsApp go silent.
- Set `WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE=false` only when an external worker is guaranteed to pick up jobs immediately.
- On Vercel Hobby, minute-level cron is not available. Until the deployment is on Pro or an external worker is running, inline processing stays enabled but bounded.
- The worker now drains a small number of follow-up jobs for the same lead after each completed job, keeping fast back-to-back WhatsApp replies in order.
- `test/whatsapp-queue-policy.test.cjs` covers queue-first defaults and inline override limits.

### Files

- `src/app/api/webhooks/whatsapp/route.ts`
- `.env.example`

## Bug 2: Queue Kick Failure Could Re-Enter Inline AI Work

### Evidence

When inline processing was disabled, the webhook attempted `kickAutomationQueueProcessing`. If that kick failed, it could immediately fall back to inline `processAutomationJobsByIds` with the same default inline limit.

### Why This Is A Bug

Disabling normal inline processing should mean the webhook stays queue-first. But if the worker kick cannot even be requested, the app still needs a bounded rescue path for the fresh inbound message; otherwise customers see read/reply gaps even though the message was stored.

### Fix Applied

- Queue-kick inline fallback has its own explicit boolean gate and is on by default for the newly queued inbound job.
- A failed queue kick now uses a bounded inline rescue unless `WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE=false`.
- If the rescue is disabled, the related `AgentTurnTrace` diagnostics record that the job remains queued and the worker is expected to pick it up.
- The normal path remains queue-first; `WHATSAPP_WEBHOOK_INLINE_PROCESSING=true` is still required to intentionally run webhook inline processing before trying the queue.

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

- The main WhatsApp inbound context now includes structured interaction memory on every AI-dispatched WhatsApp turn when the workspace architecture has lead memory enabled.
- This gives ordinary replies like "yes", "I do need", or "show options" the recent WhatsApp transcript, last assistant action, durable lead memory, calls, bookings, and outbound history without relying on the model to call a memory tool first.
- Trace diagnostics record whether interaction memory context was present for the inbound turn.

### Files

- `src/lib/services/pipeline.ts`

## Bug 4: Operational Visibility Was Split Across Docs And Logs

### Evidence

The system explanation describes common failure modes, but there was no focused bug file for the current reliability problems: stale leases, unsafe inline execution, zero-tool fallbacks, queue-kick failures, and missing interaction memory in the main prompt context.

### Why This Is A Bug

Operators need a short incident-oriented file that says what to inspect first. Without that, debugging drifts into generic AI/provider speculation instead of checking `AutomationJob`, `AgentTurnTrace`, `ProviderEvent`, and `LeadMemory` state.

### Fix Applied

- Added this focused bug file.

## Bug 5: Older Queued Turns Could Reply After Newer User Messages

### Evidence

The WhatsApp thread showed the customer sending specific intent such as `hello, i need 2 bhk` and `rent 2bhk`, while the assistant replied with the first-touch greeting again. That can happen when an older queued job finishes after a newer inbound message has already been stored.

### Why This Is A Bug

A job should only answer the message it was created for. If a newer user message exists in the same conversation, replying to the older job creates confusing duplicate greetings and makes the agent look like it ignored memory.

### Fix Applied

- `handleIncomingMessage` now checks whether its inbound WhatsApp message is still the latest user message before building AI context or sending a reply.
- If a newer user message exists, the old job is marked as a skipped/succeeded stale turn and sends no WhatsApp reply.
- Property-specific messages such as `2 bhk`, `rent 2bhk`, `options`, or budget/location requests now have a deterministic fallback that asks for the missing property details instead of repeating the starter greeting.
- `test/whatsapp-property-intent.test.cjs` covers the exact short BHK/rent cases.

### Files

- `src/lib/services/pipeline.ts`
- `src/lib/ai/whatsapp-property-intent.ts`
- `test/whatsapp-property-intent.test.cjs`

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

- Add an admin action for operators to manually kick/recover the queue from the dashboard.
- Extend the queue health panel to group jobs by age, type, and workspace.
- Add an alert for successful traces with `executedTools = []` and technical fallback.
- Add a production-safe database health script that prints queue, trace, provider-event, and memory coverage without exposing secrets.

# AI Calling

Date written: 2026-05-26 21:30 IST

Status: target AI calling contract for the v3 architecture reset.

Baseline:

- `01-product-operating-model.md` defines app-owned workflow.
- `03-settings-and-configuration.md` defines AI calling configuration readiness.
- `04-lead-conversation-and-handoff.md` defines handoff behavior.
- `06-unified-memory.md` defines memory used before and after calls.

This document defines how outbound AI calling should work, what currently works, what is provider-dependent, and where the current code is broken or risky.

## 1. Purpose

AI calling is the voice follow-up layer.

Its job is to call a lead when the app decides a call is allowed and useful.

The call provider speaks to the lead.

The app owns the business state.

Target principle:

```text
Provider executes the voice call.
App decides when to call, what state changes count, what booking is real, and what happens after the call.
```

## 2. Current Source Reality

The current app supports two AI calling providers:

- Vapi
- Bolna.ai

Both share the same app-owned call log model:

- `CallLog`
- provider call ID
- provider name
- call status
- duration
- transcript
- summary
- outcome
- recording URL
- metadata

Current start path:

- `src/lib/services/vapi-calls.ts`

Current provider utility path:

- `src/lib/vapi.ts`
- `src/lib/ai-calling.ts`

Current callback processors:

- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`

Current public webhook routes:

- `POST /api/webhooks/vapi`
- `POST /api/webhooks/bolna`

Current voice tool operation layer:

- `src/lib/services/ai-calling-tool-operations.ts`

Current generic tool routes:

- `/api/ai-calling/tools/interaction-memory`
- `/api/ai-calling/tools/rag`
- `/api/ai-calling/tools/book`
- `/api/ai-calling/tools/handoff`
- `/api/ai-calling/tools/lead-status`
- `/api/ai-calling/tools/finalize-call`

Current Vapi-specific tool routes:

- `/api/vapi/tools/interaction-memory`
- `/api/vapi/tools/rag`
- `/api/vapi/tools/book`
- `/api/vapi/tools/handoff`
- `/api/vapi/tools/lead-status`
- `/api/vapi/tools/finalize-call`

The app already has real call machinery.

The problem is that call final state is not yet owned by one clean internal state machine.

## 3. Who Starts A Call

Priya WhatsApp should not start a call.

The app starts a call.

Current app-owned call trigger is `triggerAICall`.

Before starting a call, the app checks:

- workspace exists
- lead belongs to workspace
- AI calling config exists and is active
- provider is Vapi or Bolna
- voice calling is enabled in workspace architecture
- lead is not already terminal
- conversation is not in human mode
- automation is not in handoff state
- consultant assignment is attempted before calling
- unified context can be built

This is one of the stronger current boundaries.

Target:

- keep call start app-owned
- do not move call starting into Priya
- do not let provider tools create new calls
- route all scheduled call jobs through the same start guard

## 4. When A Call Should Be Allowed

A call should be allowed only when:

- workspace AI calling is enabled
- provider settings are ready
- lead belongs to the workspace
- lead has a usable phone number
- lead is not terminal
- conversation is not in human-only mode
- handoff state does not block automation
- call policy says this is the right moment
- no active duplicate call is already running
- consultant routing can handle the result

Current code blocks calls for statuses:

- `QUALIFIED`
- `BOOKED`
- `CONVERTED`
- `NOT_INTERESTED`
- `LOST`

Current code also blocks when:

- conversation AI is disabled
- automation status is `HANDOFF_REQUIRED`

Target refinement:

- add duplicate active-call protection as a visible readiness rule
- make call policy explicit in routing docs and dashboard
- show call blocked reasons in timeline and Control Room

## 5. Current Call Start Flow

The current call start flow is:

1. An automation job or API action asks the app to start an AI call.
2. The app checks workspace, lead, and active AI calling configuration.
3. The app normalizes provider to Vapi or Bolna.
4. The app checks architecture policy.
5. The app checks lead state, conversation AI mode, and handoff state.
6. The app assigns a consultant if missing.
7. The app builds unified context.
8. The app builds provider assistant prompt or user data.
9. The app starts the provider call.
10. The app creates a local `CallLog`.
11. The app records `CALL_INITIATED` timeline event.
12. The app sets automation state to waiting for call result.
13. The app refreshes lead memory.

This is production-minded.

The app does not wait for the whole call to happen in the start request.

It stores the provider call ID and waits for callbacks/tools.

## 6. Vapi Start Contract

Vapi call start requires:

- Vapi API key
- Vapi phone number ID
- Vapi assistant ID, unless app-managed assistant provisioning is enabled
- public app base URL
- server secret for callbacks/tools when configured

Current behavior:

1. If assistant ID is missing and app-managed mode is allowed, the app provisions or updates a Vapi assistant.
2. The app builds assistant overrides from unified context.
3. The app passes workspace ID, lead ID, conversation ID, enrollment ID, and provider metadata into the call.
4. The app starts a Vapi call.
5. The app stores provider call ID in `CallLog`.

Target:

- Vapi remains the voice execution provider.
- The app owns call start, context, call log, callbacks, tools, final result, routing, and memory.
- Vapi assistant prompt should be small and generated from app-owned contract.

## 7. Bolna Start Contract

Bolna call start requires:

- Bolna API key
- Bolna agent ID
- Bolna outbound phone number
- public app base URL
- webhook or tool secret

Current behavior:

1. The app validates Bolna config.
2. The app builds user data from Vapi-style variable values plus workspace and lead IDs.
3. The app includes the AI calling tool contract in Bolna user data.
4. The app calls Bolna `/call`.
5. The app stores provider call ID or execution ID in `CallLog`.

Target:

- Bolna remains a provider adapter.
- Provider-specific call payloads should be generated from one app-owned call contract.
- Bolna and Vapi should feed the same internal call outcome state machine.

## 8. Voice Tool Contract

Current voice tools are:

- `lookupInteractionMemory`
- `lookupKnowledgeBase`
- `bookCustomerAppointment`
- `requestHumanHandoff`
- `updateLeadStatus`
- `finalizeAiCallOutcome`

### `lookupInteractionMemory`

Purpose:

- read prior WhatsApp messages, outbound sends, calls, bookings, durable memory, and timeline

Ownership:

- read-only

Good:

- this is the right kind of voice tool

Target:

- preload memory before call start
- use this tool during the call only for explicit continuity questions

### `lookupKnowledgeBase`

Purpose:

- retrieve workspace facts before answering factual questions

Ownership:

- read-only

Good:

- tool checks architecture policy
- search is workspace-scoped

Target:

- voice provider should not guess facts when the tool returns no answer

### `bookCustomerAppointment`

Purpose:

- create a booking after explicit agreement

Ownership:

- app booking service owns actual booking

Good:

- routes through `bookLeadUsingCalendar`
- returns booking result or reason

Risk:

- provider can ask for a booking, but app must still validate enough information and avoid duplicate bookings

### `requestHumanHandoff`

Purpose:

- stop autonomous handling and route to human

Ownership:

- app owns handoff state

Good:

- disables AI on conversation when present
- sets automation state to handoff required
- records timeline
- cancels routing jobs
- refreshes memory

### `updateLeadStatus`

Purpose:

- provider writes a lead status during the call

Current risk:

- this lets the voice provider directly update durable lead status.

Target:

- this should become an observation tool or a constrained state proposal.
- the app should accept or reject status changes through the internal call outcome state machine.

### `finalizeAiCallOutcome`

Purpose:

- provider summarizes final call result before ending

Current behavior:

- updates call log
- maps outcome
- records timeline
- may update lead status
- touches automation state
- refreshes memory
- runs routing

Current risk:

- if `bookingScheduled` is true, the lead can become `BOOKED` even if no booking record exists from the booking tool.

Current implementation note, 2026-05-27:

- This specific risk is now blocked in `src/lib/services/ai-call-outcome-policy.ts` and `src/lib/services/ai-calling-tool-operations.ts`.
- `finalizeAiCallOutcome` may record that the provider claimed booking, but lead status becomes `BOOKED` only when a future confirmed booking record exists.
- If the provider claims booking without that record, the app records the decision and keeps the lead interested/active.
- Provider-facing `updateLeadStatus` schemas no longer expose direct `BOOKED`.

Target:

- finalizing a call should write a call observation.
- final lead status should be decided by app state machine.
- `BOOKED` should require a booking record, or else a separate "booking needed" state.

## 9. Provider Webhook Contract

Providers send callbacks after or during calls.

Current Vapi webhook:

1. rate-limits request
2. verifies secret
3. ignores missing call ID
4. ignores partial transcript events
5. builds an external event ID
6. reads workspace and lead IDs from call metadata
7. records provider event
8. skips duplicate event
9. queues `PROCESS_VAPI_RESULT`
10. requests immediate worker dispatch through the app automation dispatch helper

Current Bolna webhook:

1. rate-limits request
2. verifies shared AI calling or Bolna secret
3. reads provider call ID
4. extracts workspace and lead from metadata or user data
5. records provider event
6. skips duplicate event
7. queues `PROCESS_AI_CALL_RESULT`
8. requests immediate worker dispatch through the app automation dispatch helper

This is correct.

Providers should not mutate the app directly from the public webhook.

They should be recorded and processed through the automation job queue.

## 10. Current Vapi Result Processing

Vapi processing currently:

- appends transcript fragments
- maps status updates
- stores end-of-call report
- stores transcript, recording, duration, and ended time
- enriches analysis from inline report or Vapi fetch
- derives outcome from structured data and ended reason
- records call completed timeline event
- records call summarized timeline event
- updates lead status for non-booked outcomes
- updates automation state
- if outcome is booked, attempts booking
- if booking fails, downgrades lead back to interested and active
- refreshes memory in full mode
- applies lead routing

Good:

- stores provider data locally
- has booking repair logic when booking fails
- refreshes memory and routing after call

Risk:

- Vapi analysis is a second brain separate from live tool finalization.
- A call may be finalized by live tool and then later by provider analysis.
- Durable lead state can be changed from more than one path.

## 11. Current Bolna Result Processing

Bolna processing currently:

- reads provider call ID
- maps provider status to app call status
- stores transcript, summary, recording, duration, ended time, and extracted data
- detects final statuses
- records call completed timeline event
- records call summarized timeline event
- derives outcome from extracted data or raw status
- updates lead status
- updates automation state
- if booked, attempts booking
- if booking fails, downgrades lead back to interested and active
- refreshes memory
- applies lead routing

Good:

- provider-specific status normalization exists
- booking failure is handled
- routing and memory refresh are triggered

Risk:

- outcome derivation is separate from Vapi outcome derivation.
- Bolna and Vapi can drift in how statuses, outcomes, bookings, and lead states are mapped.

## 12. Target Internal Call State Machine

The target system needs one internal call state machine.

Suggested states:

```text
CALL_REQUESTED
CALL_BLOCKED
CALL_STARTED
CALL_RINGING
CALL_IN_PROGRESS
CALL_TOOL_OBSERVATION_RECEIVED
CALL_PROVIDER_EVENT_RECEIVED
CALL_PROVIDER_FINAL_RECEIVED
CALL_OUTCOME_READY
CALL_OUTCOME_APPLIED
CALL_FAILED
CALL_NO_ANSWER
CALL_RETRY_SCHEDULED
CALL_HANDOFF_REQUIRED
CALL_COMPLETED
```

Provider events and tool calls should feed observations into this state machine.

Only the state machine should decide:

- final call status
- final call outcome
- durable lead status
- booking action
- handoff action
- routing trigger
- memory refresh mode
- retry or stop

Current implementation note, 2026-05-27:

- Phase 7 now routes Vapi final callbacks, Bolna final callbacks, and live `finalizeAiCallOutcome` through `src/lib/services/ai-call-outcome-policy.ts`.
- `updateLeadStatus` is now observation-only; it records a proposed status in call metadata/timeline and does not directly write durable lead status.
- Vapi and Bolna event processors now own provider parsing only. They no longer own final lead status, booking finality, timeline, memory refresh, or routing side effects.
- The shared policy writes final call status/outcome, durable lead status, automation state, timeline events, memory refresh, and routing from one place.
- A `BOOKED` final state requires a future confirmed booking record.
- Voice booking creation from tools or provider final analysis requires `preferredDate`; provider text alone cannot create an arbitrary fallback booking.

## 13. Target Call Outcome Object

Both Vapi and Bolna should be normalized into one object before changing business state.

Target object:

```json
{
  "provider": "VAPI",
  "providerCallId": "provider-call-id",
  "workspaceId": "workspace-id",
  "leadId": "lead-id",
  "statusObservation": "COMPLETED",
  "outcomeObservation": "INTERESTED",
  "summary": "short factual summary",
  "transcript": "optional transcript",
  "recordingUrl": "optional recording URL",
  "durationSeconds": 120,
  "bookingRequested": false,
  "bookingConfirmedByTool": false,
  "humanHandoffRequested": false,
  "alreadySpokeWithConsultant": false,
  "followUpNeeded": true,
  "confidence": null,
  "sourceEvents": []
}
```

Then app policy decides:

- call status
- call outcome
- lead status
- booking state
- handoff state
- follow-up state

## 14. Booking From Calls

Booking can come from:

- live voice `bookCustomerAppointment` tool
- Vapi final analysis outcome
- Bolna extracted outcome
- final call tool field `bookingScheduled`

Target rule:

Lead status `BOOKED` should require a real booking record.

If provider says booked but booking tool did not create a booking:

- lead should not become final booked
- app should create `booking_needed` or handoff-required state
- dashboard should show "booking claimed by provider, no booking record"
- consultant should be alerted

Current Vapi and Bolna callback processors already attempt booking for booked outcomes and downgrade if booking fails.

Current `finalizeAiCallOutcome` now has the same guard for the live tool path.

## 15. Handoff From Calls

Handoff can come from:

- `requestHumanHandoff` voice tool
- call outcome requiring human
- low confidence
- compliance risk
- provider failure
- repeated no-answer policy

Target handoff behavior:

- disable WhatsApp AI when needed
- set automation state to handoff required
- store call-linked handoff reason
- show call summary to consultant
- cancel conflicting routing jobs
- refresh memory
- show in My Leads and Inbox

Current voice handoff tool does most of this.

Target improvement:

- normalize voice handoff with WhatsApp handoff reasons.
- show provider call ID and call summary in the handoff brief.

## 16. AI Calling Settings Readiness

Settings should prove AI calling is ready before app-owned routing can trigger calls.

Readiness should include:

- provider selected
- provider active
- API key present
- caller number configured
- Vapi assistant ID or app-managed provisioning ready
- Bolna agent ID configured
- webhook URL configured in provider
- webhook secret configured
- tool secret configured
- workspace ID and lead ID labels configured
- memory tool test passed
- knowledge tool test passed if enabled
- booking tool test passed if enabled
- final outcome path tested
- latest callback received
- latest call produced normalized result

Current Settings stores provider values.

It does not yet prove the entire callback and tool loop.

## 17. Dashboard Visibility

### Lead Detail

Should show:

- latest call status
- provider
- provider call ID
- summary
- transcript
- recording
- outcome
- tools called
- booking result
- handoff result
- routing result

### Bookings

Should show:

- booking source Vapi or Bolna
- linked call
- whether booking came from tool or provider analysis

### AI Traces or Calling Traces

Should show:

- call start context
- provider payload snapshot without secrets
- tool calls
- webhook events
- final normalized outcome
- app-applied state transition

### Control Room

Should show:

- calls waiting for result
- failed calls
- no-answer calls requiring follow-up
- provider webhook failures
- tool failures
- booked-without-booking-record risks

## 18. Current Working Parts

The current app already has:

- Vapi start path
- Bolna start path
- active provider selection
- app-owned call log
- call start guards
- consultant assignment before call
- unified memory/context before call
- provider metadata with workspace and lead IDs
- Vapi webhook verification
- Bolna webhook verification
- provider event dedupe
- queued processing jobs
- transcript/status handling
- booking creation from call outcomes
- handoff voice tool
- memory refresh after calls
- routing after call completion
- generic AI calling tool routes
- Vapi-specific tool routes
- Bolna custom function template generation

## 19. Current Gaps

1. Lead Detail and AI calling trace surfaces do not yet show the normalized call outcome observations as a rich state timeline.

2. Vapi and Bolna outcome extraction still live in provider adapters and can drift before they feed the shared policy.

3. Live tool finalization and provider end-of-call analysis can both produce observations for the same call. They now share one policy, but dashboard visibility for multiple observations is thin.

4. Full dashboard visibility for provider-claimed booking without a booking record is still thin, although the runtime no longer marks the lead booked in that case.

5. Vapi-specific and generic AI calling tool routes overlap.

6. Bolna custom function templates and Vapi tool schemas are generated separately.

7. Settings does not yet verify the full provider callback and tool loop.

8. Dashboard does not yet show a clear call state timeline and recovery path.

9. Call retry and no-answer follow-up policy needs to be expressed as app-owned routing policy.

10. Voice prompt still asks for early memory lookup, even though memory is already preloaded.

11. Provider-supplied workspace and lead IDs are checked against the database, but a short-lived call session token would be safer than passing repeated IDs in tool payloads.

## 20. What Should Change Later

Do not rebuild AI calling by adding more provider-specific patches.

The safer order is:

1. Define one internal call outcome object.
2. Convert Vapi final events into that object.
3. Convert Bolna final events into that object.
4. Convert live `finalizeAiCallOutcome` tool output into that object.
5. Create one app-owned call outcome policy.
6. Make provider status tools observation-first.
7. Enforce `BOOKED` only when a booking record exists.
8. Build dashboard call recovery.
9. Generate Vapi and Bolna tool schemas from one tool contract.
10. Add full Settings readiness checks.

## 21. Rules That Must Not Be Broken

Do not let Priya WhatsApp start calls.

Do not let a provider become the source of lead truth.

Do not mark a lead booked without a booking record or visible booking-needed state.

Do not process unauthenticated tool or webhook calls.

Do not let provider callbacks bypass the automation queue.

Do not lose provider event payloads before processing.

Do not allow a call result to route a lead from the wrong workspace.

Do not hide call failures from dashboard.

Do not make a second call while one active call is unresolved unless forced by an operator.

## 22. Acceptance Criteria

AI calling is production-ready when:

1. App-owned routing decides to call.
2. Call start guard checks lead, workspace, status, handoff, provider readiness, and duplicate active calls.
3. Vapi and Bolna start calls through provider adapters.
4. Every provider event is recorded and deduped.
5. Webhooks queue jobs instead of applying heavy work inside the public request.
6. Voice tools verify secret and workspace/lead ownership.
7. All provider events and tool outputs normalize into one call outcome object.
8. Only app policy applies final lead status, booking, handoff, routing, and memory changes.
9. `BOOKED` requires a booking record.
10. Dashboard shows call state, failures, provider events, tool calls, and recovery actions.

## 23. Source Areas Checked

This document is based on source inspection of:

- `src/lib/services/vapi-calls.ts`
- `src/lib/vapi.ts`
- `src/lib/ai-calling.ts`
- `src/lib/ai-calling-tools.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`
- `src/app/api/webhooks/vapi/route.ts`
- `src/app/api/webhooks/bolna/route.ts`
- `src/app/api/ai-calling/tools/*/route.ts`
- `src/app/api/vapi/tools/*/route.ts`
- `src/lib/automation/process.ts`
- `src/app/api/settings/route.ts`
- `prisma/schema.prisma`
- `test/ai-calling-contract.test.cjs`
- `test/lead-routing-simulation.test.cjs`

This document does not change code.

## 24. Next Document

The next document should be:

`08-bookings-and-calendar.md`

It should define:

- booking ownership
- calendar config
- local fallback booking
- booking from WhatsApp, calls, tools, and manual action
- what counts as booked
- consultant ownership
- dashboard booking actions
- current booking gaps

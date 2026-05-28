# WhatsApp Agent Contract

Date written: 2026-05-26 20:55 IST

Status: target Priya WhatsApp agent contract for the v3 architecture reset.

Implementation note, 2026-05-27:

- Phase 1 dashboard truth cleanup is implemented.
- Phase 2 Priya contract cleanup is implemented.
- Phase 3 app-owned post-turn decision layer is implemented.
- The active normal WhatsApp model-backed path is direct Priya live tools with `finalizePriyaWhatsAppTurn`.
- Retired broad WhatsApp tool-agent files have been removed from source.
- The remaining `QualificationResult` shape is a downstream compatibility adapter, not Priya's live-tool contract.
- `src/lib/services/whatsapp-post-turn-decision.ts` now owns durable post-Priya WhatsApp status, score, handoff, booking intent policy handoff, routing/follow-up/call consideration, CRM trigger, automation state, timeline event, and trace diagnostics.
- WhatsApp auto-booking repair that created synthetic `bookCustomerAppointment` records after Priya has been removed from the active runtime.

Baseline:

- `00-current-app-inventory.md` records the real current app.
- `01-product-operating-model.md` defines app-owned workflow ownership.
- `02-dashboard-and-roles.md` defines dashboard visibility and roles.
- `03-settings-and-configuration.md` defines readiness and prompt configuration.
- `04-lead-conversation-and-handoff.md` defines conversation and handoff behavior.

This document defines exactly what Priya, the WhatsApp agent, owns and what the app owns.

## 1. Purpose

Priya is the lead-facing WhatsApp advisor.

Priya should not be the workflow engine.

The target contract is:

1. The app receives and stores the WhatsApp event.
2. The app loads the workspace, lead, memory, recent conversation, knowledge, assets, and policy context.
3. Priya receives only the context needed for the turn.
4. Priya may use a small set of live tools.
5. Priya must finalize the turn through the app-bound finalizer.
6. The app sends only the lead-facing reply.
7. The app owns durable workflow state after Priya responds.

This keeps the system understandable:

- Priya speaks to the lead and extracts what she understood.
- The app decides what the business does next.

## 2. Current Source Reality

The current normal model-backed WhatsApp path now uses direct Priya live tools.

The active runtime path is:

1. Load runtime AI config for the workspace.
2. Build compact Priya memory.
3. Build the workspace Priya prompt layer.
4. Build the app-bound live-tool instruction layer.
5. Build the Priya tool catalog.
6. Record the prepared agent trace.
7. Run Priya through the tool-agent runner with direct Priya tools.
8. Require `finalizePriyaWhatsAppTurn`.
9. Convert the final Priya result into the existing qualification result pipeline.
10. Send the reply through the normal WhatsApp send path.

Important current source facts:

- `src/lib/services/whatsapp-agent.ts` is the normal inbound Priya runtime.
- `src/lib/services/priya-whatsapp-tools.ts` defines Priya's live WhatsApp tools.
- `src/lib/ai/priya-contract.ts` defines the simplified Priya output contract.
- `src/lib/ai/whatsapp-direct-advisor.ts` defines Priya prompt guidance.
- `src/lib/ai/qualify.ts` still contains the older `QualificationResult` shape and adapter support for downstream compatibility.
- `src/lib/ai/chat-agent.ts` is the shared tool-call runner used by Priya.
- `src/lib/ai/turn-trace.ts` records prompt layers, available tools, executed tools, final payload, reply, and failures.
- `src/lib/agent-transparency.ts` has been updated to describe the active direct Priya live-tool path.

## 3. Priya's Business Boundary

Priya owns:

- exact WhatsApp reply text
- facts or preferences collected in this turn
- short current lead summary
- advisory interest score signal
- advisory conversation status signal
- confidence in her reply and extraction
- request for human handoff when needed
- use of approved read and request tools during the turn

Priya does not own:

- durable lead status
- durable lead score
- AI call timing
- booking finality
- consultant assignment
- sequence enrollment
- CRM sync
- retry policy
- provider event state
- WhatsApp delivery state
- routing state
- database truth
- production readiness

The easiest way to reason about it:

Priya decides what to say and what she understood.

The app decides what to do.

## 4. App-Owned Workflow Boundary

The app owns every durable business action.

After Priya finalizes, the app may:

- normalize and persist lead data
- update lead status
- update lead score
- refresh memory
- schedule a no-reply follow-up
- trigger app-owned routing
- assign a consultant
- start handoff
- schedule or start an AI call
- create or update a booking
- sync CRM
- write timeline events
- write provider events
- mark traces succeeded or failed
- retry failed jobs

Priya can suggest and request.

The app validates and executes.

## 5. One Active WhatsApp Agent

There should be one WhatsApp chat agent for production:

- Priya, working inside the app-owned WhatsApp job.

There should not be competing WhatsApp agent brains for the same lead turn.

Current source has already cut the old normal runtime branch named `agent_execution.tool_agent`.

Remaining risk:

- The downstream pipeline still adapts Priya output into `QualificationResult`.
- That adapter is needed until Phase 3 creates one app-owned post-turn decision layer.
- Some dashboard activity history can still display old tool names, but they are explicitly labeled as legacy.

The target UI should call the active path:

```text
Direct Priya live-tool WhatsApp turn
```

Not:

```text
Old WhatsApp tool agent
```

## 6. The Two Prompt Layers

Priya's prompt must stay split into two layers.

### Layer 1: workspace-editable Priya layer

This is business-owned and workspace-specific.

It should contain:

- Priya's tone
- Priya's identity
- workspace name
- business description
- business type
- target audience
- offer summary
- value proposition
- fields to collect
- how to ask naturally
- booking language
- escalation language
- prohibited claims
- supported languages
- timezone guidance

It should not contain:

- tool schemas
- database table names
- JSON protocol
- finalizer rules
- retry policy
- routing algorithms
- CRM workflow rules
- provider secrets
- app internals

Current source:

- The editable base prompt is read from workspace AI settings.
- Business profile values are rendered into the prompt.
- `buildDirectWhatsAppAdvisorPrompt` adds direct WhatsApp advisor behavior and workspace profile details.

Target dashboard:

- Settings should show this layer as editable.
- Prompt Preview should clearly label it as workspace-editable.
- The user should be able to see what profile fields feed it.

### Layer 2: app-bound instruction layer

This is app-controlled and stable.

It should contain:

- allowed live tools
- required finalizer
- exact output shape
- what Priya owns
- what the app owns
- never-leak rules
- tool side-effect rules
- WhatsApp safety rules
- durable workflow restrictions

Current source:

- `buildDirectPriyaLiveToolInstructionLayer` appends this layer.
- The current live-tool layer tells Priya to use only:
  - `lookupLeadContext`
  - `lookupKnowledge`
  - `requestImageSend`
  - `requestHumanHandoff`
- It tells Priya to always finish with `finalizePriyaWhatsAppTurn`.

Target dashboard:

- Settings and Prompt Preview should show this layer as read-only.
- Workspace users should not edit it.
- The version of this layer should be visible in traces later.

## 7. Priya Input Package

For each normal WhatsApp model turn, Priya should receive:

- latest user message
- recent conversation history
- compact Priya session memory
- app database context
- lead profile
- assigned consultant label, if any
- recent call context
- booking context
- lead memory
- temporal context
- relevant knowledge matches
- available business assets
- workspace prompt layer
- app-bound instruction layer
- live tool catalog

The input must not include:

- raw provider secrets
- unrelated workspace data
- raw phone numbers in memory session identifiers
- internal routing job payloads
- raw database table names unless needed for debugging outside the model path

Current source already builds:

- compact Priya memory through `buildCompactPriyaMemory`
- reference context through priority-truncated app database context
- prompt layers for trace storage
- available tool catalog for trace storage

## 8. Priya Output Contract

Priya must finalize the turn with a small app-bound result.

The target result shape is:

```json
{
  "reply": "exact WhatsApp message to send",
  "collectedData": {
    "budget": null,
    "timeline": null,
    "location": null,
    "propertyType": null,
    "purpose": null,
    "loanApproval": null,
    "otherPreferences": []
  },
  "leadSummary": "short current lead summary",
  "scoreSignal": 50,
  "statusSignal": "QUALIFYING",
  "handoffRequested": false,
  "confidence": 0.82,
  "toolRequests": []
}
```

Field meanings:

- `reply`: the exact text the app may send to WhatsApp after cleanup and validation.
- `collectedData`: facts Priya understood from the latest turn and context.
- `leadSummary`: short summary for app memory and operator visibility.
- `scoreSignal`: Priya's advisory interest signal from 0 to 100.
- `statusSignal`: Priya's advisory conversation state.
- `handoffRequested`: true when Priya believes a human should take over.
- `confidence`: Priya's confidence in her extraction and reply.
- `toolRequests`: kept for compatibility and trace explanation, but live side effects should be handled by actual tool calls before finalization.

Allowed `statusSignal` values:

- `NEW`
- `QUALIFYING`
- `INTERESTED`
- `QUALIFIED`
- `NOT_INTERESTED`
- `HANDOFF_NEEDED`
- `UNKNOWN`

Allowed `toolRequests` types:

- `LOOKUP_LEAD_CONTEXT`
- `LOOKUP_KNOWLEDGE`
- `SEND_IMAGE`
- `HUMAN_HANDOFF`

Important rule:

`scoreSignal` and `statusSignal` are not durable database truth.

The app uses them as inputs, then computes durable state.

## 9. Live Tool Contract

Priya can use live tools during the WhatsApp turn, like an n8n-style agent node.

The tools are narrow.

They are not business authority.

### `lookupLeadContext`

Purpose:

- Read current lead memory and conversation continuity.

Use when:

- the lead asks what happened before
- Priya needs prior context not obvious from the preloaded memory
- Priya needs to avoid repeating a question

Returns:

- session key
- lead status and score snapshot
- durable summary
- known preferences
- open questions
- last assistant action
- recent message count

Side effect:

- none

Durable owner:

- app database

### `lookupKnowledge`

Purpose:

- Search workspace TXT/CSV knowledge for grounded business facts.

Use when:

- the lead asks about price, project, amenities, availability, process, policy, location, configuration, or other factual workspace information
- preloaded knowledge is not enough

Returns:

- whether an answer appears available
- matching source titles and labels
- short content previews
- similarity values

Side effect:

- none

Durable owner:

- app knowledge system

### `requestImageSend`

Purpose:

- Ask the app to validate and stage a workspace-owned image asset for WhatsApp delivery.

Use when:

- the lead asks for a brochure, floor plan, project photo, logo, map, layout, image, or other visual

Important rules:

- Priya must not send arbitrary external image URLs.
- Priya should pass a query or known workspace asset ID.
- The app validates the asset belongs to the workspace.
- The actual WhatsApp media send is owned by the app.

Returns:

- accepted or rejected
- selected workspace asset ID if accepted
- asset title
- whether caption exists
- rejection reason if rejected

Side effect:

- stages an app-validated asset for the normal WhatsApp send path

Durable owner:

- app asset and outbound message system

### `requestHumanHandoff`

Purpose:

- Ask the app to stop autonomous AI handling and move the lead into human mode.

Use when:

- the lead asks for a human
- confidence is low
- compliance risk appears
- a high-value lead needs human attention
- Priya cannot safely continue

Returns:

- success or rejection
- normalized handoff reason

Side effects:

- disables AI on the conversation
- sets automation state to handoff required
- stores handoff reason
- cancels pending routing jobs
- records lead timeline
- refreshes memory

Durable owner:

- app handoff and automation system

### `finalizePriyaWhatsAppTurn`

Purpose:

- Required terminal tool.
- Ends the model turn with the exact Priya output contract.

Use when:

- after Priya has used any needed tools
- once Priya is ready for the app to send the reply

Returns:

- accepted final payload
- final lead-facing reply
- advisory signals
- staged asset state, if any
- handoff state, if any

Side effect:

- stops the tool loop and returns final payload to the app

Critical rule:

If Priya does not call this tool, the turn must fail visibly.

The app should not pretend the turn succeeded.

## 10. Tool Rules Priya Must Follow

Priya may:

- call `lookupLeadContext`
- call `lookupKnowledge`
- call `requestImageSend`
- call `requestHumanHandoff`
- finalize with `finalizePriyaWhatsAppTurn`

Priya must:

- answer the latest user message first
- use app-provided context as the source of truth
- ask at most one focused follow-up question in the reply
- call image or handoff tools before finalization when those actions are needed
- finish exactly once with the finalizer
- avoid exposing internal tool names to the lead

Priya must not:

- call tools for durable status
- call tools for durable score
- start an AI call
- create a final booking
- assign a consultant
- enroll a sequence
- sync CRM
- write provider state
- invent unknown property facts
- mention prompts, tools, databases, traces, or architecture to the lead

## 11. App Validation After Priya

The app must validate the final Priya result before it becomes business state.

Validation should include:

- did the finalizer run?
- is `reply` present and WhatsApp-safe?
- does the reply contain raw JSON or internal fields?
- did Priya use only allowed tools?
- were tool side effects accepted or rejected?
- is any image asset workspace-owned?
- is handoff allowed by workspace policy?
- does app policy accept or reject the status signal?
- does app policy accept or reject the score signal?
- should routing continue, stop, or hand off?
- can WhatsApp send this reply inside Meta rules?

Current source already has:

- required finalizer assertion
- internal JSON cleanup checks
- image asset validation
- handoff capability check
- trace progress updates
- qualification adapter into current lead update pipeline

Remaining target:

- show app acceptance or rejection of Priya's status and score signal in dashboard.
- show finalizer failure as a clear agent trace failure.
- show tool rejection reasons inline with the conversation.

## 12. Memory In The Contract

Priya receives memory before replying.

Memory is keyed by workspace plus phone through a privacy-safe session key.

Current session shape:

```text
wa:{workspaceId}:{digest}
```

Priya sees memory as a compact read model:

- session key
- lead status and score snapshot
- assigned consultant label
- durable summary
- known preferences
- open questions
- recent messages
- last assistant action

Priya does not own memory persistence.

After the turn:

- the app refreshes durable memory
- the app stores messages
- the app stores timeline
- the app stores traces
- the app stores automation state

Doc 06 defines memory in full.

## 13. Trace Obligations

Every production Priya turn should expose:

- workspace
- lead
- conversation
- inbound message
- provider
- model
- prompt layers
- available tools
- compact memory summary
- app database context snapshot
- knowledge matches
- executed tools
- tool durations
- final payload
- final reply text
- WhatsApp send result
- failure stage, if any
- latency breakdown

Current source records most of this in `AgentTurnTrace`.

Target dashboard:

- AI Traces should show the active direct Priya live-tool path.
- Conversation Detail should show the latest Priya decision package inline.
- Prompt Preview should show both prompt layers in the same language as the actual runtime.

## 14. Failure Behavior

The production contract should prefer visible failure over fake success.

If provider tool calling fails:

- the turn should fail
- the trace should say where it failed
- the queue may retry
- the dashboard should show recovery options
- the app should not send an invented fallback reply as if Priya succeeded

If Priya does not call `finalizePriyaWhatsAppTurn`:

- the app throws a hard failure
- the automation job can retry
- the trace must show finalizer missing

If image request fails:

- Priya can still send a text reply if the finalizer produces one
- the tool result must show why the image was not staged
- the dashboard should show the rejected image request

If handoff request fails because handoff is disabled:

- tool result should show `human_handoff_disabled`
- app should not disable AI
- Priya should not claim a human is taking over unless the tool succeeded

If WhatsApp send fails after Priya succeeds:

- Priya trace should not be treated as the send result
- outbound message state should record send failure
- the conversation should show recovery action

## 15. Current Working Parts

Based on current source, these parts are real:

- direct Priya live tools are the normal model-backed WhatsApp path
- `lookupLeadContext` exists
- `lookupKnowledge` exists
- `requestImageSend` exists
- `requestHumanHandoff` exists
- `finalizePriyaWhatsAppTurn` exists
- finalizer is required
- tool calls are traced
- compact Priya memory is injected
- production dry run uses real diagnostic database context
- dry run requires lead-context, knowledge, and finalizer tools
- deterministic memory and asset paths still exist as app-owned pre-agent paths
- old normal WhatsApp tool-agent runtime branch has been cut from the normal path

## 16. Current Gaps

1. The current runtime adapts Priya output into the older `QualificationResult` shape after the Priya turn. This is useful for compatibility around reply cleanup, fast paths, send, and existing routing inputs, but should be treated as a migration adapter, not Priya's final product contract.

2. `toolRequests` still exists in the final contract even though live tools should perform side effects before finalization. It should remain only as explanation or compatibility unless a later design reintroduces post-output requests.

3. The production dry run validates one diagnostic scenario. It does not prove every live conversation path.

4. Provider tool-call reliability is now critical. Workspaces using weak tool-call models will fail visibly.

5. Dashboard does not yet show app-accepted versus Priya-suggested score/status clearly, even though the trace now stores `appPostTurnDecision`.

6. Conversation Detail does not yet show the full decision package inline.

7. Booking intent is now handed to app policy instead of auto-booking, but the later booking operations phase still needs explicit booking-pending, slot, reschedule, cancel, complete, and no-show behavior.

8. There is no visible app-bound prompt versioning yet.

9. The finalizer rule is enforced in runtime, but the UI must explain it in operator language.

## 17. What Should Be Removed Later

When runtime cleanup resumes, remove or repurpose old WhatsApp agent descriptions that imply Priya owns broad workflow.

Remove from the active WhatsApp production contract:

- `replyToLead`
- `finalizeConversationTurn`
- `bookCustomerAppointment` as a Priya WhatsApp tool
- `enrollDefaultFollowUpSequence` as a Priya WhatsApp tool
- `updateLeadStatus` as a Priya WhatsApp tool
- CRM sync as a Priya-owned action
- auto-booking as a Priya-owned action
- sequence enrollment as a Priya-owned action
- durable status updates from Priya directly
- durable score updates from Priya directly

Keep or repurpose:

- shared tool-runner infrastructure if it still helps direct Priya live tools
- voice tools, but document them under AI calling, not WhatsApp Priya
- follow-up template agents, if they are not part of the inbound WhatsApp reply path

## 18. Target Dashboard Behavior

### Settings

Settings should show:

- workspace-editable Priya layer
- read-only app-bound Priya layer
- active tool list
- required finalizer rule
- last production dry-run result
- last runtime failure
- whether the selected model supports tools

### Prompt Preview

Prompt Preview should show:

- current workspace layer
- current app-bound layer
- compact memory example
- available tools
- what Priya may output
- what the app owns after Priya

It should not show the old `replyToLead` and `finalizeConversationTurn` path as the active contract.

### AI Traces

AI Traces should show:

- prompt layers
- available tools
- executed tools
- finalizer call
- final Priya output
- app validation
- WhatsApp send result
- routing decision after reply

### Conversation Detail

Conversation Detail should show:

- latest Priya reply
- collected data
- summary
- score signal
- status signal
- confidence
- handoff signal
- tools used
- app action taken

### Lead Detail

Lead Detail should show:

- Priya's latest advisory signals
- app's durable accepted state
- difference between suggested and accepted state
- timeline link to the related trace

## 19. Acceptance Criteria

The WhatsApp agent contract is production-ready when:

1. A real inbound WhatsApp text message creates a queued job.
2. The job loads compact memory scoped to the correct workspace and phone.
3. Priya receives the two prompt layers.
4. Priya can call the approved tools.
5. Priya calls `finalizePriyaWhatsAppTurn`.
6. The app sends only the final `reply`.
7. Tool side effects are validated by the app.
8. Durable status and score are computed by the app, not blindly copied from Priya.
9. Handoff disables AI and exposes human mode.
10. Image send validates workspace asset ownership.
11. Failure to finalize creates a visible failed trace.
12. AI settings dry run uses real database context and real tools.
13. Dashboard language matches the real active runtime.

## 20. Source Areas Checked

This document is based on source inspection of:

- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/whatsapp-post-turn-decision.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/ai/priya-contract.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/chat-agent.ts`
- `src/lib/ai/chat-agent-types.ts`
- `src/lib/ai/prompting.ts`
- `src/lib/ai/turn-trace.ts`
- `src/lib/ai/runtime-validation.ts`
- `src/lib/agent-transparency.ts`
- `test/whatsapp-agent-production-contract.test.cjs`
- `test/priya-contract-memory.test.cjs`
- `test/ai-runtime-test-button.test.cjs`

This document does not change code.

## 21. Next Document

The next document should be:

`06-unified-memory.md`

It should define:

- workspace plus phone memory identity
- compact Priya memory
- durable lead memory
- recent chat memory
- interaction memory
- call and booking memory
- memory refresh timing
- privacy boundaries
- what Priya can read
- what only the app can write

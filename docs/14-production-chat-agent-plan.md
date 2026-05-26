# Production Chat Agent Plan

Date: 2026-05-26

Purpose: define exactly how the WhatsApp chat agent should work in this system, where the current code stands, and what today's work should follow. This is the working plan for making Priya production-grade.

## 1. Non-Negotiable Goal

The WhatsApp chat agent must behave like a real production lead-conversion system, not a demo chatbot and not a placeholder tool test.

The system must handle this event flow:

1. Meta webhook receives a WhatsApp message.
2. App verifies the workspace phone number and signature.
3. App stores the provider event, lead, conversation, inbound message, and timeline.
4. App queues or leases the inbound job.
5. App loads the correct workspace, lead, recent messages, durable memory, knowledge, assets, and current automation state.
6. Priya runs as one live WhatsApp agent for that lead.
7. Priya may use only approved app-owned tools during the turn.
8. Priya finalizes one app-bound JSON result.
9. App validates every tool side effect.
10. App sends only the final lead-facing reply or validated media through Meta.
11. App updates durable lead state, memory, automation state, trace, and routing.
12. Dashboard shows what happened and where it failed if anything broke.

The chat agent is not production-grade until the full path above is coherent, observable, and testable.

## 2. Ownership Model

### Priya Owns

Priya owns the conversation brain for one WhatsApp reply:

- understand the latest user message
- use memory and tools when needed
- write the exact WhatsApp reply
- extract data/preferences from this turn
- summarize the lead's current intent
- produce advisory score and status signals
- request human handoff when needed
- finish with the app-bound JSON contract

Priya does not own durable workflow decisions.

### App Owns

The app owns the business workflow:

- Meta webhook verification
- tenant isolation
- event/message persistence
- job leasing and retry
- durable lead status
- durable lead score
- no-reply follow-up
- AI call timing
- booking finality
- consultant assignment
- CRM sync
- sequence state
- WhatsApp send rules
- dashboard visibility
- error recovery

### Database Owns

The database owns durable truth:

- lead profile
- messages
- conversations
- lead memory
- timeline
- outbound messages
- automation jobs
- agent traces
- bookings
- call logs
- provider events

Prompt memory is only a read model. It must never replace database state.

## 3. Target Production Chat-Agent Flow

### Step 1: Inbound Event Already Stored

By the time Priya runs, the app should already have:

- workspace ID
- lead ID
- conversation ID
- latest inbound message
- provider event link if available
- trace ID if queued

Priya should never be called before the message is stored.

### Step 2: Stale Turn Guard

Before any model call, the app checks if a newer inbound message exists.

If newer message exists:

- do not call Priya
- mark trace as superseded
- do not send WhatsApp reply

This protects against out-of-order replies.

### Step 3: Runtime Configuration

The app loads:

- workspace AI config
- WhatsApp config
- workspace metadata
- workspace agent architecture
- business profile
- provider/model/API key

If any required config is missing:

- fail visibly
- mark trace/job failed where appropriate
- do not fake a reply

### Step 4: Context Loading

The app builds one context package:

- recent WhatsApp messages
- lead profile
- lead memory
- interaction memory
- assigned consultant
- call context
- booking context
- business assets
- knowledge matches when relevant
- temporal context

Current implementation uses `buildUnifiedContext`.

Production rule:

- context must come from real database state
- no hard-coded property facts
- no fake memory strings
- no placeholder tool outputs

### Step 5: Priya Session Memory

The app builds a memory session key:

```text
wa:{workspaceId}:{digest(phone)}
```

This key is used only internally.

Priya receives compact memory:

- lead status and score
- assigned consultant label
- durable summary
- known preferences
- open questions
- recent messages
- last assistant action

Priya must not mention this session key.

### Step 6: Priya Live Tools

Priya may execute only these tools:

1. `lookupLeadContext`
   - reads compact lead/session memory
   - used when lead asks about history or preloaded memory is insufficient
   - no durable mutation

2. `lookupKnowledge`
   - searches real workspace TXT/CSV knowledge
   - used for factual business/property questions
   - no hard-coded facts

3. `requestImageSend`
   - stages only a workspace-owned validated image asset
   - never accepts arbitrary external image URL as trusted
   - app later sends media through Meta if allowed

4. `requestHumanHandoff`
   - disables AI for the conversation
   - marks automation handoff state
   - records timeline
   - cancels deterministic routing jobs
   - refreshes memory

5. `finalizePriyaWhatsAppTurn`
   - required final action
   - returns the simplified app-bound JSON
   - app sends only the `reply` field

No other tools belong to the production WhatsApp chat agent today.

### Step 7: Final JSON Contract

Priya must finalize with:

```json
{
  "reply": "exact WhatsApp text to send",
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
  "scoreSignal": 0,
  "statusSignal": "QUALIFYING",
  "handoffRequested": false,
  "confidence": 0.8,
  "toolRequests": []
}
```

`toolRequests` exists for compatibility and trace visibility, but production live tools should be called before finalization when a tool is needed.

### Step 8: App Normalization

The app adapts Priya's result into the current downstream `QualificationResult` shape only as a temporary compatibility adapter.

Adapter rule:

- keep the adapter only while old downstream code still expects `QualificationResult`
- do not let the adapter become a second business brain
- do not reintroduce old fields as Priya-owned decisions

### Step 9: WhatsApp Send

The app sends:

- text reply from `reply`, or
- validated workspace media plus caption

Before sending, the app must:

- strip internal JSON if anything leaks
- obey 24-hour WhatsApp free-text/template rules
- create outbound message record
- store assistant message
- update conversation timestamp

### Step 10: Post-Reply State

After send, the app updates:

- lead extracted fields
- lead score/status through deterministic app logic
- automation state
- trace success/failure
- memory refresh
- routing jobs

Routing may later schedule:

- follow-up
- AI call
- booking attempt
- consultant handoff
- stop/completion

Priya does not schedule these directly.

## 4. Current Code State

### Already Good

- WhatsApp webhook and queued job structure exist.
- Database-owned lead/conversation/message objects exist.
- `buildUnifiedContext` loads real messages, memory, knowledge, assets, consultant, temporal context.
- `src/lib/ai/priya-memory.ts` creates privacy-safe session memory.
- `src/lib/ai/priya-contract.ts` defines the simplified Priya contract.
- `src/lib/services/priya-whatsapp-tools.ts` defines live Priya tools.
- Direct Priya can call:
  - `lookupLeadContext`
  - `lookupKnowledge`
  - `requestImageSend`
  - `requestHumanHandoff`
  - `finalizePriyaWhatsAppTurn`
- Settings AI test now runs a production dry run with real database context and Priya live tools.
- Human handoff is app-owned and performs real state transition.
- Normal inbound WhatsApp model execution now uses direct Priya live tools as the only model-backed chat-agent path.
- Missing `finalizePriyaWhatsAppTurn` now fails the Priya live turn instead of being hidden by fallback completion.

### Still Broken Or Not Production-Grade

1. There are still multiple WhatsApp agent paths:
   - deterministic memory path
   - deterministic asset path
   - direct Priya live tools
   - deterministic fast path

2. The old WhatsApp tool-agent source still exists outside the normal inbound runtime and still exposes old tools:
   - `lookupInteractionMemory`
   - `lookupKnowledgeBase`
   - `replyToLead`
   - `finalizeConversationTurn`
   - asset tools
   - booking tools
   - sequence/handoff tools depending on config

3. The live Priya path still adapts into `QualificationResult`, so old operational fields still exist downstream.

4. Generic `runToolAgent` still contains repair and fallback behavior for other tool-agent users, but Priya live mode now rejects completion unless `finalizePriyaWhatsAppTurn` actually executed.

5. Some deterministic branches can answer before Priya, which may be useful, but they must not compete with Priya ownership.

6. Production trace must clearly show:
   - selected route
   - memory loaded
   - tools called
   - final JSON
   - reply sent
   - side effects
   - failures

7. The AI settings production dry run validates the live tool path but does not yet simulate the full Meta outbound send path.

## 5. Today's Work Rule

Today's work must follow this rule:

> When replacing behavior, completely cut the old flow. Do not isolate it as a fallback unless explicitly approved.

This means:

- no adding a third path beside two old paths
- no keeping old tool contracts as hidden fallback
- no placeholder test results
- no fake knowledge or memory
- no "temporary" old behavior unless it is explicitly marked as a migration adapter and still required by a caller

## 6. Today's Todo

### Phase 1: Freeze Target Contract

Status: started, needs final cleanup.

Tasks:

- Confirm `PriyaWhatsAppAgentOutput` is the only chat-agent output contract.
- Confirm direct Priya finalizer is `finalizePriyaWhatsAppTurn`.
- Confirm old `replyToLead` and old `finalizeConversationTurn` are not part of the target chat-agent runtime.
- Update docs/tests to call the old contract legacy only.

Done when:

- tests assert the production chat agent uses the Priya live-tool contract
- no target docs describe old WhatsApp tool-agent as normal production flow

### Phase 2: Cut Old WhatsApp Tool-Agent From Normal Runtime

Status: implemented for normal inbound WhatsApp runtime.

Tasks:

- Trace every caller of the old WhatsApp tool-agent path.
- Remove the normal runtime branch that falls into old `runToolAgent` for WhatsApp replies.
- Remove old route reasons that send memory/image/factual turns to the legacy tool-agent.
- Keep only direct Priya live-tool path for model-based WhatsApp replies.
- If a deterministic answer exists, either keep it as a true pre-agent fast path or remove it; do not let it overlap with Priya for the same intent.

Done when:

- `executeWhatsAppAgentTurn` has one model-based WhatsApp path: direct Priya live tools
- old WhatsApp tool-agent is not reachable for normal inbound messages

Risk:

- fallback behavior changes
- some old tests will need rewriting
- if direct Priya provider fails, failure path must be clean and visible

### Phase 3: Replace Old Tool Names In Chat-Agent Tests And UI

Status: partly done for AI settings test, not done everywhere.

Tasks:

- Replace production chat-agent references to:
  - `lookupInteractionMemory`
  - `lookupKnowledgeBase`
  - `replyToLead`
  - `finalizeConversationTurn`
- Target names must be:
  - `lookupLeadContext`
  - `lookupKnowledge`
  - `requestImageSend`
  - `requestHumanHandoff`
  - `finalizePriyaWhatsAppTurn`
- Keep old tool names only in files explicitly marked legacy, if still needed.

Done when:

- production chat-agent docs/tests/UI describe Priya live tools only
- old names do not appear in target production chat-agent surfaces

### Phase 4: Make Priya Finalizer The Only Completion Path

Status: implemented for Priya live mode.

Tasks:

- Audit `runToolAgent` fallback behavior.
- For Priya live mode, fail if the provider does not call `finalizePriyaWhatsAppTurn`.
- Do not allow a fallback finalizer to make the test or production turn look successful.
- Dashboard/trace should show "model did not finalize" as failure.

Done when:

- production Priya live path cannot pass without finalizer tool execution
- dry run cannot pass without finalizer tool execution
- traces expose missing finalizer clearly

### Phase 5: Real Context And Tool Validation

Status: partly done.

Tasks:

- Ensure dry run uses real database lead/memory/messages.
- Ensure `lookupKnowledge` calls real workspace knowledge search.
- Ensure `requestImageSend` validates real workspace asset ownership.
- Ensure `requestHumanHandoff` does real app state transition only when explicitly called.
- Add tests that no hard-coded fake property facts remain in production test path.

Done when:

- dry run fails honestly if workspace knowledge is empty or provider does not call tools
- tool results are real app results

### Phase 6: Observability

Status: partly done.

Tasks:

- Ensure trace records:
  - route selected
  - memory session key hash
  - knowledge match count
  - tools called
  - final payload
  - reply preview
  - send result
  - failures
- Ensure settings dry run displays:
  - provider/model
  - real tools executed
  - database context loaded
  - knowledge match count
  - dry-run reply
  - failure reason

Done when:

- operator can see what broke without reading server logs

### Phase 7: Production Safety

Status: not done.

Tasks:

- Ensure no dry-run diagnostic lead remains if cleanup succeeds.
- Add clear tag/metadata for diagnostic records.
- Ensure no WhatsApp send happens during dry run.
- Ensure handoff tool in dry run is discouraged and visible if called.
- Ensure test runs are rate-limited or admin-only.

Done when:

- settings dry run is safe to run in production workspace

### Phase 8: Regression Test Pack

Status: partly done.

Required tests:

- direct Priya live tools contract test
- AI settings production dry run test
- memory scoped by workspace plus phone
- finalizer required
- no old post-output tool request executor
- no placeholder fake knowledge in LLM test
- visual request uses Priya/image tool or deterministic pre-agent path, not old tool-agent
- human handoff uses Priya/handoff tool, not old tool-agent
- production WhatsApp webhook remains queue-first

Done when:

- focused suite passes
- full suite has no new failures beyond known unrelated failures

## 7. Where We Are Right Now

Current state:

- Priya live-tool foundation exists.
- Memory foundation exists.
- Simplified contract exists.
- AI settings dry run is real enough to catch provider/tool-call issues.
- Old WhatsApp tool-agent is cut from normal inbound runtime, but legacy source and dashboard descriptions still exist outside that path.

The main job today is not to add more features.

The main job today is to cut conflicting paths until the chat-agent runtime has one clear production shape.

## 8. Recommended Work Order For Today

Follow this exact order:

1. Freeze the target contract and update tests that define it.
2. Trace and cut the old WhatsApp tool-agent branch from normal inbound runtime.
3. Make missing `finalizePriyaWhatsAppTurn` a hard failure in Priya live mode.
4. Update observability so the dashboard/dry run shows real route/tool/failure details.
5. Run focused tests.
6. Run full tests and record known unrelated failures separately.
7. Push only after the runtime shape is cleaner than before.

Do not start AI calling work today unless the chat-agent path is first coherent.

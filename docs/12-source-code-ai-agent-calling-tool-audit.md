# Source-Code Audit: Priya, Chatbot Agent, AI Calling, And Tools

Date reviewed: 2026-05-26

Update note, 2026-05-27:

- This audit captured the code before the Phase 1 and Phase 2 v3 cutover work.
- The normal WhatsApp runtime has since been cleaned to direct Priya live tools.

Update note, 2026-05-28:

- The worker dispatch details in this audit are now superseded. Active code has removed Inngest, uses `/api/automation/worker`, and protects WhatsApp chatbot replies with outbound idempotency.
- Later on 2026-05-28, WhatsApp webhook-created AI jobs changed from self-HTTP worker kick dispatch to Next after-response scheduling that requests a separate deferred `/api/automation/worker` invocation. Direct Priya execution inside the webhook after-response callback was removed after production logs showed it could still time out with the webhook function.
- `src/lib/ai/chat-agent-tools.ts` and `src/lib/ai/compose-agent-prompt.ts` have been removed.
- The active WhatsApp finalizer is now `finalizePriyaWhatsAppTurn` returning `PriyaWhatsAppAgentOutput`.
- Phase 3 added `src/lib/services/whatsapp-post-turn-decision.ts` as the app-owned WhatsApp post-turn decision layer.
- WhatsApp auto-booking repair that created synthetic `bookCustomerAppointment` records after Priya has been removed from the active runtime.
- Phase 7 added `src/lib/services/ai-call-outcome-policy.ts` as the provider-neutral final voice outcome owner for Vapi, Bolna, and live voice finalization.
- Voice `updateLeadStatus` is now observation-only, and voice booking creation requires a concrete `preferredDate` plus a confirmed booking record before durable `BOOKED`.
- Keep this file as historical diagnosis; use `docs/v3-production-architecture/05-whatsapp-agent-contract.md` and `docs/v3-production-architecture/12-build-cutover-plan.md` for the current WhatsApp contract and phase status.

Scope: actual source code only. This audit is based on the live code paths under `src/lib` and `src/app/api`, especially:

- `src/lib/services/whatsapp-agent.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `src/lib/ai/chat-agent.ts`
- `src/lib/ai/chat-agent-tools.ts`
- `src/lib/ai/prompting.ts`
- `src/lib/ai/context.ts`
- `src/lib/services/lead-routing.ts`
- `src/lib/services/vapi-calls.ts`
- `src/lib/vapi.ts`
- `src/lib/ai-calling.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`
- `src/app/api/webhooks/vapi/route.ts`
- `src/app/api/webhooks/bolna/route.ts`

I am not using the existing docs as evidence for the conclusions below.

## 1. Direct Verdict

The app has the right product ambition but the current agent architecture is over-layered and internally conflicting.

The current system is trying to make Priya do too many things in one turn:

1. Sound natural in WhatsApp.
2. Answer factual real-estate questions.
3. Search knowledge.
4. Search memory.
5. Select images.
6. Book appointments.
7. Decide whether a lead should get a call.
8. Produce structured qualification state.
9. Update lead status.
10. Avoid leaking internal JSON.
11. Stay under serverless/provider timeouts.
12. Also behave similarly in voice calls.

The result is not one clean agent. It is a stack of overlapping decision systems:

- deterministic fast paths
- deterministic memory path
- deterministic asset path
- direct WhatsApp advisor
- tool-calling WhatsApp agent
- direct fallback after tool failure
- technical fallback after direct failure
- deterministic tool-context fallback
- post-send routing
- voice-provider tools
- voice-provider analysis callbacks
- deterministic call-result routing

Some of those layers are useful. Together, they create a confused control system. That is why language quality, latency, and tool behavior are unstable.

## 2. What The Code Currently Does When A WhatsApp Message Arrives

When a queued WhatsApp job reaches `handleIncomingMessage`, the app does this:

1. Checks whether the inbound message is stale.
2. Loads AI config, WhatsApp config, and workspace metadata.
3. Checks whether WhatsApp qualification is enabled.
4. Builds unified context.
5. Prepares tools and prompt.
6. Chooses one of several agent paths.
7. Creates a qualification result.
8. Optionally repairs missing booking behavior.
9. Persists lead updates.
10. Creates lead-facing reply.
11. Sends WhatsApp reply.
12. Updates automation state.
13. Runs deterministic routing with a bounded budget.
14. Schedules post-reply memory/trace maintenance.

That flow is reasonable at a high level. The problem is inside steps 4 to 7.

## 3. The Core Break: There Is No Single Priya Contract

There should be one contract:

> Given the latest lead message and app-owned context, Priya returns one short lead-facing message and one internal structured decision.

The source code does not enforce one contract. It has two incompatible contracts.

### Contract A: Direct advisor JSON

`qualifyLead` expects the model to return raw JSON. That JSON includes:

- lead-facing message
- score
- status
- reasoning
- extracted info
- intent
- real-estate data points
- missing fields
- asked-for fields
- consultant action
- should-trigger-call
- asset fields

The direct advisor path then parses that JSON and sends only the message.

### Contract B: Tool-agent workflow

The tool-agent path tells Priya:

1. Use tools.
2. Call `replyToLead`.
3. Then call `finalizeConversationTurn`.
4. Do not write raw JSON.

That is a different mental model. In this path, the lead-facing reply is staged by one tool and the structured state is finalized by another tool.

### Why this is broken

The app asks Priya to sometimes be a JSON API and sometimes be a tool-using assistant. The same business goal is represented in two different formats.

Even though the code tries to separate them, the system still carries both contracts everywhere:

- direct prompt says return JSON
- tool prompt says do not return JSON
- fallback tries to parse JSON from plain text
- reply builder strips internal JSON if it leaks
- tool-agent fallback creates fake tool-backed finalization if the model did not call tools

That is a sign the contract is not stable.

## 4. The Language Problem

The language issue is not only "prompt wording." It is structural.

The app gives Priya too many instructions at once:

- be calm and premium
- answer like advisor
- ask one question
- never invent facts
- use knowledge base
- shortlist 2-3 options
- select assets
- book calls
- choose data points
- decide call routing
- never expose JSON
- don't mention tools
- continue memory
- respect business profile
- respect channel rules
- respect capability policy
- respect strict rules

This creates contradictory pressure:

- "Answer directly" conflicts with "ask qualification question."
- "Keep short" conflicts with "shortlist 2-3 options."
- "Use tool" conflicts with "direct advisor no tools available."
- "Select assetId" conflicts with "direct mode keep assetId null."
- "Move toward booking" conflicts with "app-owned routing decides callback."
- "Return only JSON" conflicts with natural WhatsApp language.

The code then adds fallback cleanup because the model predictably sometimes mixes these instructions.

The correct architecture is not more prompt rules. The correct architecture is a smaller language task.

## 5. Direct Advisor Path Audit

The direct advisor path is the best current path for latency, but it is still too heavy.

Current plan:

1. App loads context first.
2. App asks Priya for one JSON object.
3. App parses JSON.
4. App sends the JSON message field.

This is directionally right.

What is wrong:

### It still asks Priya to decide too much

Priya is not just writing a reply. She is also asked to fill scoring, qualification, data points, missing fields, asked-for fields, consultant next action, and call trigger.

That makes the answer slower and less reliable.

What should happen:

- Priya should return only:
  - lead-facing message
  - extracted facts from this turn
  - intent confidence
  - whether human handoff was requested
  - whether the lead explicitly asked for a call or site visit

The deterministic app should compute:

- score
- status
- missing fields
- asked-for fields
- should call after no reply
- consultant next action

### It depends on provider JSON discipline

`qualifyLead` expects valid JSON. If the provider returns mixed text and JSON, the code tries to extract the first balanced object. If parsing fails, it creates a safe fallback response.

This is defensive, but it means the main path depends on the model obeying a large JSON contract.

What should happen:

- Use a smaller strict output contract.
- Treat the LLM as a text/fact extractor, not as the final owner of operational routing state.

### It can still answer like a form

Because the JSON contract puts qualification fields beside the reply, Priya tends to optimize for collecting data instead of sounding like an advisor.

What should happen:

- The reply planner should first classify the user intent:
  - greeting
  - answer to previous question
  - property question
  - visual request
  - booking request
  - human request
  - not interested
  - unclear
- Then each intent should have a smaller response policy.

## 6. Direct Advisor Routing Classifier Audit

The direct classifier sends normal turns to direct advisor and diverts memory, visual, and handoff turns to tool-agent.

Current behavior:

- memory questions skip direct advisor
- visual requests skip direct advisor
- human handoff requests skip direct advisor
- everything else goes direct

This is too blunt.

Examples:

- "Call me" is classified as human handoff because the handoff regex includes `call me`.
- But "call me" could mean book a callback, not human handoff.
- "owner call" may be a booking intent, not necessarily handoff.
- A visual request goes to tool-agent even though the code also has deterministic asset handling before tool-agent.

What should happen:

There should be a deterministic intent router before any LLM:

1. `VISUAL_SEND_REQUEST`
2. `MEMORY_RECALL_REQUEST`
3. `HUMAN_HANDOFF_REQUEST`
4. `CALL_OR_VISIT_BOOKING_REQUEST`
5. `PROPERTY_FACT_QUESTION`
6. `QUALIFICATION_ANSWER`
7. `GREETING_OR_ACK`
8. `NOT_INTERESTED`
9. `UNCLEAR`

Each intent should choose exactly one route. Right now, multiple routes can claim the same message.

## 7. Tool-Agent Path Audit

The tool-agent path is powerful but it is the wrong default for real-time WhatsApp.

Current plan:

1. Model receives system prompt, reference context, conversation history, and tools.
2. Model must call tools.
3. If it does not call tools, the app sends a repair prompt.
4. If it still fails, fallback finalization runs.
5. If tool-agent throws, the app may try deterministic fallback or direct fallback.

What is wrong:

### It forces tool calls even when not needed

The WhatsApp tool-agent is run with `toolChoice: "required"`.

For a simple message, this forces at least:

- `replyToLead`
- `finalizeConversationTurn`

If the model fails to call tools, the app adds a repair turn. That means a simple inbound message can become multiple provider calls.

What should happen:

- The normal WhatsApp path should not use tool-calling at all.
- Tool-calling should be reserved for actual side effects:
  - send image
  - create booking
  - human handoff

### Tool-agent has too many tools

The WhatsApp tool surface includes:

- memory lookup
- knowledge lookup
- asset listing
- image sending
- booking
- human handoff
- sequence enrollment
- reply
- finalization

This is not one tool domain. It mixes read tools, write tools, conversation tools, media tools, booking tools, and orchestration tools.

What should happen:

- Split into deterministic services:
  - memory reader
  - knowledge retriever
  - asset selector
  - booking service
  - handoff service
- Priya should not see all write tools unless the deterministic router has already selected that exact task.

### Tool-agent fallback hides failure

If the model does not use tools, `runToolAgent` can build a tool-backed fallback by internally calling `replyToLead` and `finalizeConversationTurn`.

This makes the trace look tool-complete even though Priya did not actually follow the tool protocol.

What should happen:

- Separate "model used tool correctly" from "server repaired the turn."
- The dashboard should show repair as a degraded state, not normal completion.

### Parallel tool calls are risky here

The app asks for parallel tool calls. But the business contract requires ordering:

1. maybe retrieve facts
2. maybe perform action
3. reply
4. finalize

Parallel calls can conflict with that mental model. The code tries to handle tool calls in sequence, but the model is invited to emit them in parallel.

What should happen:

- For WhatsApp side effects, do not ask for parallel tool calls.
- Better: do not expose side-effect tools until the deterministic router has selected the side-effect path.

## 8. Prompt Context Audit

The app builds large context, then later truncates it.

Current context includes:

- lead profile
- assigned consultant
- chat history
- call outcomes
- lead memory
- interaction memory
- temporal context
- business assets
- knowledge matches

The code later builds a priority-truncated reference context for the tool-agent.

What is wrong:

### Context is loaded before route certainty

The app loads broad context before it knows what is needed.

For example:

- A greeting does not need knowledge search.
- A yes/no answer does not need business assets.
- A visual request needs assets, not full qualification prompt.
- A memory question needs memory, not a full real-estate qualification contract.

What should happen:

1. Run deterministic intent router first.
2. Load only the context required for that intent.
3. Call model only if deterministic service cannot answer.

### Knowledge is both preloaded and available as a tool

The direct path receives knowledge context. The tool path can also call `lookupKnowledgeBase`.

This means the system may:

- search knowledge before the model
- then ask the model to call a knowledge tool again

What should happen:

- Either preload knowledge for direct answer, or expose knowledge tool for tool-agent.
- Do not do both for the same turn.

## 9. WhatsApp Reply Safety Audit

The reply builder has many guards to prevent internal JSON from leaking.

This is good defensive coding, but it also proves the upstream contract is unstable.

Current safeguards:

- detect internal JSON payload
- parse JSON from reply
- strip internal JSON
- fallback to property-specific reply
- fallback to knowledge-backed reply
- fallback to generic "could you share more"

What is wrong:

The app is spending a lot of code cleaning up output that should never exist in the first place.

What should happen:

- The model should never be asked to produce lead-facing text and operational state in a format that can leak.
- Use a small structured object where lead-facing message is one field and internal fields are separated.
- Better: use deterministic post-processing to compute most internal fields.

## 10. Booking Audit

Booking exists in both WhatsApp tools and voice tools.

Current WhatsApp booking behavior:

- Tool-agent can call `bookCustomerAppointment`.
- Direct advisor can set `nextAction = BOOK_CALL`.
- There is an auto-repair path that creates booking if qualification says booking but tool did not call booking.

Problem:

There are three booking decision paths:

1. Tool explicitly books.
2. Direct JSON says book.
3. Auto-repair decides booking should have happened.

This creates uncertainty about who owns booking intent.

What should happen:

- Priya should only extract booking intent and preferred slot.
- App booking service should decide:
  - enough details?
  - calendar available?
  - consultant needed?
  - human confirmation needed?
  - template/free-text rules?

The model should not be the booking authority.

## 11. Call Trigger Audit

The app asks Priya to output `shouldTriggerCall`.

This is dangerous as a primary call trigger.

The app does say routing owns final scheduling, but the LLM-provided boolean still influences routing.

What is wrong:

Priya is asked to decide a business operation that should be deterministic:

- call after no reply
- not immediate call
- call only if no WhatsApp response
- do not call terminal/resolved leads

This is policy logic. It should not be a language-model boolean.

What should happen:

Priya should output facts:

- lead asked for call: yes/no
- lead gave phone permission: yes/no
- preferred time: value
- urgency: low/medium/high
- explicit disinterest: yes/no

Then deterministic routing should decide whether and when to call.

## 12. AI Calling Start Path Audit

`triggerAICall` is a strong app-owned boundary.

Good parts:

- It checks workspace.
- It checks lead belongs to workspace.
- It checks calling config is active.
- It checks voice calling is enabled in workspace architecture.
- It blocks calls for terminal statuses.
- It blocks calls when conversation AI is disabled.
- It blocks calls when automation is in handoff.
- It assigns consultant before calling.
- It builds unified context.
- It stores an app-owned call log.

This is one of the better-designed areas.

Main weakness:

It still prepares a large provider-specific voice prompt and relies on provider tools to update the app correctly during the call.

What should happen:

- Keep `triggerAICall` as the boundary.
- Shrink the voice prompt.
- Make final call state app-owned, not provider-owned.
- Treat provider tool calls as hints/actions, not as the only source of truth.

## 13. Vapi Voice Prompt Audit

The Vapi assistant prompt has a mandatory first action:

> Before your first spoken sentence, call lookupInteractionMemory.

This is conceptually useful but operationally risky.

Why:

- It delays the first spoken response.
- If the tool is slow, the call starts awkwardly.
- If the tool fails, the prompt says proceed using pre-loaded context anyway.
- The app already injects a conversation summary into assistant overrides.

This duplicates memory.

What should happen:

- Preload memory before starting the call.
- Do not require a tool before first spoken sentence.
- Use memory lookup only if the caller asks a continuity question or the preloaded context is insufficient.

## 14. Voice Tool Audit

Voice tools are better separated than WhatsApp tools, but they still have ownership issues.

Current voice tools:

- interaction memory
- knowledge lookup
- booking
- human handoff
- lead status
- finalize call outcome

Good:

- Tool routes verify workspace/lead ownership.
- Tools update app-owned data.
- Handoff cancels routing jobs.
- Finalize call updates call log and lead status.

Problems:

### Previous risk: `finalizeAiCallOutcome` could mark a lead booked without creating booking

If `bookingScheduled` is true, it maps lead status to `BOOKED`. But it does not itself create a booking. Booking creation is a separate tool.

What can happen:

- Voice provider says bookingScheduled=true.
- Lead becomes BOOKED.
- No booking record exists if booking tool was not actually called.

What should happen:

- `BOOKED` status should require a booking record or an explicit manual-booking-needed state.
- Finalize should not mark BOOKED just because provider says bookingScheduled.

Current implementation note, 2026-05-27:

- This specific path is now blocked.
- `src/lib/services/ai-call-outcome-policy.ts` decides whether a booked claim has a future confirmed booking record.
- `finalizeAiCallOutcome` keeps booking claims without a booking record as interested/active and records the app decision.
- Provider-facing `updateLeadStatus` schemas no longer expose direct `BOOKED`.

### `updateLeadStatus` lets provider set durable lead status

The voice provider can call `updateLeadStatus` and set lead status directly.

This is useful, but risky.

What should happen:

- Voice tools should write "voice-observed status."
- App deterministic policy should convert that into durable lead status.
- Or at least status changes should be constrained by call state and confidence.

### Tool context depends on provider-supplied IDs

The tool body must include workspaceId and leadId. The app checks that the lead belongs to the workspace, which is good.

But provider configuration must correctly pass those IDs. If placeholders fail, tools fail.

What should happen:

- Provider call start should create a short-lived app call session token.
- Tool calls should identify the call session, not trust repeated workspaceId/leadId payloads from provider templates.

## 15. Bolna Tool Audit

Bolna receives a tool contract through `user_data`.

The app builds custom function templates separately from the Vapi tool configuration.

Problem:

The same conceptual tools are defined in at least two ways:

- Vapi native tool schema
- Bolna custom task templates
- App generic `/api/ai-calling/tools/*` routes
- App Vapi-specific `/api/vapi/tools/*` routes

This creates schema drift risk.

What should happen:

- Define one app-owned voice tool contract.
- Generate Vapi and Bolna provider schemas from that one contract.
- All tool routes should call the same operation layer.

The app already has shared operations, but the provider-facing schemas still live in separate places.

## 16. Vapi/Bolna Callback Audit

The webhook handlers do the right first step:

- verify secret
- dedupe provider event
- queue processing job

The result processors then update call logs, lead status, booking, memory, and routing.

What is wrong:

Current implementation note, 2026-05-27:

- Vapi and Bolna webhooks now call `dispatchAutomationJobImmediately` after enqueue.
- Call-result jobs can be sent to Inngest immediately when configured, with cron kick fallback.
- The remaining callback risk is outcome-policy drift, not missing immediate dispatch.

### Vapi and Bolna outcome processing are separate brains

Vapi outcome derivation and Bolna outcome derivation live in separate files. They map status, outcome, booking, automation status, and routing separately.

This can cause provider drift.

What should happen:

- Normalize both provider callbacks into one internal `CallOutcomeEvent`.
- Then run one call-result policy:
  - update call log
  - update lead facts
  - decide booking
  - decide handoff
  - decide retry/follow-up
  - run routing

### Provider analysis competes with voice tool finalization

Vapi can produce analysis in `end-of-call-report`. Voice tools can also call `finalizeAiCallOutcome`.

That means the same call can be finalized by:

1. Tool call during the live call.
2. End-of-call provider analysis.
3. Later webhook processing.

What should happen:

- There should be one call finalization state machine.
- Provider analysis and tool finalization should both feed observations into that state machine.
- Only the state machine should decide final lead status.

## 17. Knowledge Tool Audit

Knowledge retrieval is deterministic TXT/CSV keyword search.

That is acceptable for small real-estate knowledge.

The problem is when and how it is used.

Current behavior:

- Direct advisor may receive preloaded knowledge.
- Tool-agent may call knowledge tool.
- Voice prompt tells agent to call knowledge tool for factual answers.
- Voice assistant also receives knowledge catalog and conversation summary.

What should happen:

- For WhatsApp:
  - app should classify factual question
  - app should retrieve knowledge
  - Priya should answer from that context
  - no knowledge tool needed in normal WhatsApp
- For voice:
  - preload likely context before call
  - use knowledge tool only for new factual questions during the call

## 18. Asset Tool Audit

The current code has both deterministic asset selection and tool-agent asset selection.

This is duplication.

Current paths:

- deterministic asset turn searches catalog and creates synthetic tool records
- tool-agent can list assets and send image
- direct advisor is told to keep assetId null and say the app will route visuals through tool path

What should happen:

- Visual request should be deterministic:
  - detect visual intent
  - search asset catalog
  - if found, send image
  - send short confirmation
  - if not found, ask human or explain

No LLM tool-agent is needed for most visual sends.

## 19. Memory Tool Audit

The app has useful structured memory.

Problem:

Memory is used in too many ways:

- preloaded into unified context
- optionally included as interaction memory
- deterministically answered by memory recall path
- available as WhatsApp tool
- required as first voice tool

What should happen:

- For WhatsApp:
  - if message is memory question, deterministic memory response should answer.
  - otherwise memory should be a short preloaded summary only.
- For voice:
  - preload summary before call.
  - tool only for explicit continuity questions.

## 20. Latency Root Cause From Code Shape

The high latency is not one line. It is the architecture.

A normal message can involve:

1. stale check
2. workspace config load
3. context build
4. knowledge search
5. business asset list
6. prompt build
7. trace prepared write
8. direct advisor LLM call
9. if skipped/failed, tool-agent LLM call
10. tool execution
11. possible repair LLM call
12. possible direct fallback LLM call
13. lead update
14. WhatsApp send
15. automation state update
16. routing
17. memory refresh
18. trace completion

That is too much for a realtime WhatsApp reply path.

What should happen:

Critical path should be:

1. load latest lead + last few messages
2. classify intent
3. retrieve only required context
4. produce one reply
5. send WhatsApp
6. persist minimal state

Everything else should be after-send jobs.

## 21. What Should Be The New Architecture

### One Priya WhatsApp contract

Priya should be one smart, lightweight WhatsApp agent. Her job is not to run the business workflow. Her job is to tell the app what to say and what she understood from the lead.

Priya should return this kind of app-bounded JSON:

```json
{
  "reply": "exact lead-facing WhatsApp message to send",
  "collectedData": {
    "budget": null,
    "timeline": null,
    "location": null,
    "propertyType": null,
    "purpose": null,
    "loanApproval": null,
    "otherPreferences": []
  },
  "leadSummary": "short current summary of what the lead wants",
  "scoreSignal": 0,
  "statusSignal": "NEW | QUALIFYING | INTERESTED | QUALIFIED | NOT_INTERESTED | HANDOFF_NEEDED | UNKNOWN",
  "handoffRequested": false,
  "confidence": 0.0,
  "toolRequest": {
    "type": "NONE | LOOKUP_DATABASE | SEND_IMAGE | HUMAN_HANDOFF",
    "query": null,
    "imageUrl": null,
    "caption": null,
    "reason": null
  }
}
```

Important ownership rule:

- `reply` is the exact WhatsApp text to send.
- `collectedData` and `leadSummary` are Priya's understanding of the conversation.
- `scoreSignal` and `statusSignal` are advisory signals from Priya, not final durable database truth.
- `handoffRequested` means the lead needs a human or the agent is not confident enough.
- `toolRequest` can ask for a narrow app action such as database lookup, image send, or human handoff.
- Priya does not output `shouldTriggerCall`.
- Priya does not schedule AI calls.
- Priya does not enroll sequences.
- Priya does not directly finalize bookings.
- Priya does not trigger CRM sync.
- Priya does not decide consultant assignment.

The app computes or owns:

- durable lead score
- durable lead status
- missing fields
- next question policy
- no-reply follow-up
- AI call scheduling
- booking progression and final booking state
- consultant handoff and assignment
- CRM sync
- sequence or automation routing

### One deterministic router before Priya

Before model call:

1. classify inbound message
2. choose route
3. load only required context
4. decide whether model is needed

Routes:

- greeting or acknowledgement
- answer to previous question
- factual property question
- visual request
- memory request
- booking request
- handoff request
- not interested
- unclear

### No normal WhatsApp tool-agent

The normal WhatsApp path should not use `runToolAgent`.

Use direct structured response only.

Use deterministic services for side effects:

- image send
- booking
- handoff
- sequence enrollment

For the simplified WhatsApp agent, the allowed tool surface should stay narrow:

- `lookupLeadContext`: read known lead memory, previous messages, bookings, consultant assignment, and saved preferences.
- `lookupKnowledge`: read workspace facts such as projects, pricing ranges, amenities, policies, FAQs, process details, and availability notes.
- `requestImageSend`: ask the app to send a validated workspace image URL/asset with a caption.
- `requestHumanHandoff`: ask the app to pause AI handling and alert a human.

Avoid giving the WhatsApp agent tools for starting AI calls, updating durable status, enrolling sequences, direct CRM sync, or broad routing decisions.

### Two prompt layers

The WhatsApp agent prompt should be split into two layers.

Layer 1: workspace-editable tone and collection layer.

This layer can differ by workspace and should define:

- Priya's tone and identity
- business description
- fields to collect
- how to ask naturally
- workspace-specific guidance
- supported languages or local preferences

This layer must not define app internals, JSON protocol, tool schemas, routing rules, database table names, or provider behavior.

Layer 2: app-bound instruction layer.

This layer is controlled by the app and should define:

- exact JSON output contract
- what Priya owns
- what the app owns
- allowed tool requests
- never-leak rules
- safety and fallback rules

This layer should be stable, small, and not workspace-editable.

### Tool-agent only for rare controlled operations

If tool-agent remains, it should be behind a selected operation:

- "choose among these 3 assets"
- "draft a follow-up template"
- "summarize memory"

It should not own the whole WhatsApp turn.

### Voice state machine

AI calling needs one internal state machine:

1. call requested
2. call started
3. call in progress
4. tool observations received
5. provider final report received
6. final outcome decided
7. lead routing applied

Provider tools and provider webhooks should both feed observations. Neither should directly own final lead state alone.

### One tool contract

Define app-owned tools once:

- memory lookup
- knowledge lookup
- booking request
- handoff request
- call finalization observation

Generate Vapi and Bolna schemas from that single contract.

## 22. What To Keep

Do not throw away everything.

Keep:

- workspace ownership model
- WhatsApp webhook intake and DB storage
- automation job table
- provider event table
- lead timeline
- agent traces
- lead memory
- knowledge TXT/CSV search
- business asset storage
- consultant assignment
- deterministic routing idea
- Vapi/Bolna provider boundary
- voice tool operation layer
- booking service

But simplify who owns decisions.

## 23. What To Remove Or Demote

Demote or remove from the critical WhatsApp path:

- full WhatsApp tool-agent for normal replies
- repair prompt loop
- direct fallback after tool-agent failure
- LLM-owned `shouldTriggerCall`
- LLM-owned durable lead status
- LLM-owned durable score
- LLM-owned consultant next action
- LLM-owned booking finality
- LLM-owned sequence enrollment
- LLM-owned CRM sync
- duplicate knowledge retrieval plus knowledge tool
- duplicate deterministic asset path plus asset tool-agent path
- mandatory first voice memory tool

## 24. Practical Rebuild Sequence

Do not start by changing provider infrastructure. Start by fixing ownership.

### Step 1: Define app-owned message intent router

The app classifies the inbound WhatsApp message before Priya.

### Step 2: Shrink Priya direct response

Priya returns exact reply, collected data/preferences, lead summary, score signal, status signal, handoff request, confidence, and a narrow tool request when needed.

### Step 3: Move qualification state to deterministic service

The app computes:

- data points
- missing data
- asked-for field
- durable status
- durable score
- next routing action
- AI call scheduling
- consultant assignment
- booking finality
- CRM sync

### Step 4: Remove normal WhatsApp tool-agent path

Keep it only for explicitly selected side-effect operations, or remove it entirely from lead reply path.

### Step 5: Normalize voice call finalization

Create one internal call outcome object and route both Vapi and Bolna through it.

### Step 6: Make voice tools observation-only where possible

Voice tools should record observed facts and explicit requests. App policy should decide durable state.

### Step 7: Build control-room visibility

Operators need to see:

- last inbound
- selected intent
- selected route
- model call duration
- reply sent or not
- provider event status
- job status
- call state
- booking state
- handoff state

## 25. Final Diagnosis

The current app is not failing because it lacks enough tools. It is failing because too many tools and prompts are competing to own the same business decision.

The chatbot language is unstable because Priya is asked to be both a natural advisor and an internal workflow engine.

The agent structure is unstable because the same WhatsApp turn can move through direct JSON, tool calls, repair prompts, deterministic fallbacks, and direct fallback.

The AI calling structure is closer to correct, but final call state is still split between provider tools, provider webhooks, provider analysis, and deterministic routing.

The fix is not "better prompt." The fix is a cleaner architecture:

- deterministic app owns workflow
- Priya owns human wording and extraction
- provider tools perform narrow verified actions
- routing owns business decisions
- database owns state
- dashboard shows every decision and failure clearly

That is the architecture this product needs before adding more capabilities.

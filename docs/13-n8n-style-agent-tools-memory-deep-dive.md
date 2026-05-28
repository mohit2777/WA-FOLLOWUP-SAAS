# n8n-Style Agent Tools And Memory Deep Dive

Date reviewed: 2026-05-26

Scope: how n8n-style AI agent workflows should influence Priya's WhatsApp architecture, especially tool usage and memory keyed by workspace plus phone number. This is an architecture note, not a runtime implementation.

Sources used:

- Current app source and docs in this repo.
- n8n official docs for AI Agent, tools, memory, structured output, webhooks, and queue mode.

## 1. Direct Verdict

Your n8n direction is mostly correct, but only if we copy the right part of n8n.

The good part of n8n is the agent shape:

1. A message arrives.
2. The agent receives a scoped session memory.
3. The agent can use a small set of named tools.
4. Each tool has a clear job.
5. The workflow returns a final answer.

That is exactly the mental model Priya needs.

The bad move would be to let n8n, or an n8n-style agent, own the business workflow:

- durable lead status
- durable score
- AI call timing
- booking finality
- consultant assignment
- CRM sync
- retry policy
- tenant isolation
- Meta delivery state

Those must stay app-owned.

So the target is:

> Priya should use tools like an n8n AI Agent, but the app should remain the workflow engine and source of truth.

## 2. What n8n's AI Agent Model Really Is

In n8n, an AI agent workflow is usually built from:

- a trigger
- an AI Agent node
- a chat model
- optional memory
- optional tools
- output handling

In plain architecture language:

1. A trigger starts one execution.
2. The execution gives the agent a user message and context.
3. The agent decides whether it can answer directly or needs a tool.
4. A tool gives the agent outside information or performs a controlled action.
5. Memory stores the recent conversation under a session key.
6. The workflow returns the final response.

This is clean because the agent has a defined boundary.

The current app already has the raw ingredients:

- WhatsApp webhook trigger
- database lead/conversation/message storage
- Priya agent call
- memory table
- knowledge lookup
- business assets
- handoff
- booking
- routing
- AI calling

The problem is not missing capability. The problem is that the current app does not enforce a clean n8n-like boundary around Priya.

## 3. The Right Comparison: n8n Workflow Versus This App

### In n8n

The workflow canvas is the orchestrator.

The agent is one node inside the workflow.

Tools are attached to the agent.

Memory is attached to the agent.

Other nodes after the agent decide what to do with the output.

### In this app

The app should be the workflow canvas.

Priya should be the agent node.

App services should be the tools.

The database should be the memory.

Routing services after Priya should decide operational actions.

That means we should not think:

> Put the whole lead conversion system inside Priya.

We should think:

> Build a Priya turn that behaves like a well-scoped n8n AI Agent node inside an app-owned workflow.

## 4. Memory Key: Workspace ID Plus Phone Number

Your idea of memory disguised by `workspaceId + phoneNo` is correct at the logical level.

The current database already supports this identity:

- `Lead` has `workspaceId`.
- `Lead` has `whatsappPhone`.
- `Lead` has a unique rule: one lead per `workspaceId + whatsappPhone`.
- `LeadMemory` belongs to one `leadId`.
- `LeadMemory` also stores `workspaceId`.

So the app already has the business equivalent of:

```text
session = workspaceId + whatsappPhone
```

The production version should not expose raw phone numbers as agent memory keys if avoidable.

Recommended session key:

```text
wa:{workspaceId}:{hmac(normalizedPhone)}
```

Why:

- It keeps memory isolated per workspace.
- It prevents two workspaces with the same phone lead from sharing memory.
- It avoids raw phone numbers appearing in n8n execution logs, traces, provider logs, or debugging tools.
- It is stable across retries.
- It can be regenerated from the incoming message.

If we do not care about log privacy during early development, the simple readable key can be:

```text
wa:{workspaceId}:{normalizedPhone}
```

But for production, use the HMAC form.

## 5. Two Kinds Of Memory Are Needed

n8n-style memory and business memory are not the same thing.

### Simple agent memory

This is the short conversation window the agent uses to avoid sounding forgetful.

It should contain:

- last few user messages
- last few assistant replies
- the current asked question
- recently shared image or offer
- immediate conversational continuity

It should not be treated as the durable CRM truth.

### Durable lead memory

This is the app-owned business memory.

The current app already has `LeadMemory` for this:

- summary
- latest user intent
- relationship stage
- next best action
- last inbound time
- last outbound time
- last call time
- last call outcome
- extracted facts
- open questions

This is the correct place for business memory.

The target should be:

1. Agent receives simple recent-chat memory.
2. App stores durable business memory.
3. App refreshes durable memory after the turn.
4. Priya can ask for memory lookup only when she needs history not already loaded.

Do not use only n8n Simple Memory as the business source of truth.

## 6. How n8n Memory Maps To Priya

In n8n, memory is attached to the AI Agent by session key.

For this app, the equivalent memory block should be:

```json
{
  "sessionKey": "wa:{workspaceId}:{hmacPhone}",
  "recentMessages": [],
  "lastAssistantAction": {},
  "durableLeadSummary": {},
  "knownPreferences": {},
  "openQuestions": []
}
```

The app should load this before calling Priya.

Priya should not have to call a memory tool at the start of every turn. That is one source of latency in the current design. Memory should be preloaded for normal turns. The memory tool should exist only for explicit continuity questions, such as:

- "What did you send me?"
- "What did we discuss earlier?"
- "What was the price you told?"
- "Did I already book?"

## 7. Correct Tool Philosophy

n8n tools are best when they are narrow and named clearly.

For Priya, tools should look like app actions, not business authority.

Good tools:

- `lookupLeadContext`
- `lookupKnowledge`
- `requestImageSend`
- `requestHumanHandoff`

Possible later tools:

- `requestBookingSlots`
- `requestCallbackPreference`
- `lookupPreviouslySentAssets`

Bad tools for Priya:

- `updateLeadStatus`
- `setLeadScore`
- `startAICall`
- `enrollSequence`
- `syncCRM`
- `assignConsultant`
- `markBookedFinal`

Reason:

These are workflow decisions. The agent can report facts and intent. The app should decide the operation.

## 8. What A Tool Should Return

Each tool should return a small result that Priya can use in the next reply.

### `lookupLeadContext`

Purpose:

- Read lead memory and recent history.

Input:

```json
{
  "query": "what the lead is asking about"
}
```

Output:

```json
{
  "summary": "lead wants 3BHK near Kokapet, budget around 1.5Cr",
  "lastAssistantAction": "sent brochure for Project A",
  "knownPreferences": {
    "budget": "1.5Cr",
    "location": "Kokapet",
    "propertyType": "3BHK"
  },
  "openQuestions": ["timeline unknown"]
}
```

### `lookupKnowledge`

Purpose:

- Read workspace facts.

Input:

```json
{
  "query": "3BHK pricing in Project A"
}
```

Output:

```json
{
  "facts": [
    {
      "title": "Project A pricing",
      "content": "3BHK starts from ...",
      "confidence": "high"
    }
  ],
  "answerable": true
}
```

### `requestImageSend`

Purpose:

- Ask the app to send a validated image.

Input:

```json
{
  "imageIntent": "floor plan for 3BHK Project A",
  "caption": "Here is the 3BHK floor plan."
}
```

Output:

```json
{
  "accepted": true,
  "assetId": "asset_123",
  "imageUrl": "validated app media URL",
  "caption": "Here is the 3BHK floor plan."
}
```

Important:

The app validates the asset belongs to the workspace before Meta receives anything.

### `requestHumanHandoff`

Purpose:

- Ask the app to pause AI and alert a human.

Input:

```json
{
  "reason": "lead asked to speak with a human",
  "urgency": "normal"
}
```

Output:

```json
{
  "accepted": true,
  "handoffState": "requested"
}
```

## 9. Should Priya Actually Call Tools, Or Only Request Tools?

There are two possible designs.

### Option A: Real tool calling

Priya can call tools during the model turn, like n8n.

Flow:

1. App calls Priya.
2. Priya asks `lookupKnowledge`.
3. App executes tool.
4. Tool result returns to Priya.
5. Priya writes final reply.

Benefit:

- Natural for complex factual answers.
- Closest to n8n.

Cost:

- More model round trips.
- Higher latency.
- More failure states.
- Harder to keep under WhatsApp realtime expectations.

### Option B: Tool request output

Priya returns a structured `toolRequest`.

Flow:

1. App calls Priya once.
2. Priya says reply plus optional tool request.
3. App either performs the side effect or runs a second controlled action path.

Benefit:

- Lower latency.
- Easier to trace.
- App keeps control.
- Better for WhatsApp.

Cost:

- Complex factual answers may need a second turn or deterministic pre-retrieval.

### Current accepted hybrid

Use deterministic pre-retrieval first.

For common routes:

- memory question: app loads memory before Priya
- factual question: app retrieves knowledge before Priya
- visual request: app resolves candidate assets before Priya
- booking request: app loads availability/booking state before Priya

Then Priya usually answers in one model call.

Accepted update after implementation:

- Direct Priya may now execute the approved tools herself during the turn.
- The allowed tools are `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, and `requestHumanHandoff`.
- Direct Priya must finish with `finalizePriyaWhatsAppTurn`.
- The app still validates every side effect and still owns durable workflow decisions.
- The old post-output `toolRequests` executor is no longer the direct WhatsApp runtime path.

This keeps the n8n tool model without copying n8n's latency into every WhatsApp turn.

## 10. What If n8n Runs The WhatsApp Agent Externally?

This is possible, but it is not my recommended primary runtime for this app.

If n8n is used externally, the clean boundary is:

1. App receives Meta webhook.
2. App verifies signature and workspace.
3. App stores provider event and inbound message.
4. App calls an internal n8n webhook with sanitized context.
5. n8n runs Priya agent with tools and memory.
6. n8n returns structured result to app.
7. App validates result.
8. App sends WhatsApp reply through Meta.
9. App owns state, routing, retry, and dashboard.

Do not let n8n receive Meta directly unless the app still stores and verifies everything afterward. Direct Meta-to-n8n makes tenant isolation, idempotency, and dashboard recovery weaker.

## 11. n8n-Style Workflow For This App

The app-owned equivalent of an n8n canvas should be:

```text
Meta webhook received
-> verify workspace phone and signature
-> store event/message
-> lease job
-> derive session key from workspace + phone
-> load simple memory + durable lead memory
-> classify intent
-> prefetch needed context
-> call Priya
-> validate Priya output
-> execute allowed side effects
-> send WhatsApp response
-> update durable lead state
-> refresh memory
-> route follow-up/call/handoff
-> dashboard trace
```

This is n8n's pattern translated into this production SaaS.

## 12. What The Current App Already Has

The current code already has:

- unique lead identity by `workspaceId + whatsappPhone`
- `LeadMemory`
- `getLeadInteractionMemory`
- `refreshLeadMemory`
- knowledge lookup
- business asset lookup/send
- handoff
- booking
- AI call tools
- agent turn traces
- database automation jobs
- provider event dedupe

This means we do not need to add n8n to get tools and memory.

We need to simplify the contract and make the current tool system behave like a clean n8n agent.

## 13. Where The Current App Is Different From n8n In A Bad Way

n8n agent workflows are visually clear:

- trigger
- agent
- tools
- memory
- response

The current app has the same parts, but the ownership is mixed:

- direct advisor returns JSON
- tool-agent calls reply/finalize tools
- deterministic memory path can answer
- deterministic asset path can answer
- fallback can fake tool completion
- routing later makes more decisions
- voice tools can also update status

So the problem is not that the app lacks n8n-style tools.

The problem is that the app has too many versions of the same n8n workflow hidden in code.

## 14. Recommended Target Priya Contract

Priya should return:

```json
{
  "reply": "exact WhatsApp message",
  "collectedData": {
    "budget": null,
    "timeline": null,
    "location": null,
    "propertyType": null,
    "purpose": null,
    "loanApproval": null,
    "otherPreferences": []
  },
  "leadSummary": "short summary",
  "scoreSignal": 0,
  "statusSignal": "QUALIFYING",
  "handoffRequested": false,
  "confidence": 0.82,
  "toolRequests": []
}
```

`toolRequests` can include:

```json
[
  {
    "type": "SEND_IMAGE",
    "query": "3BHK floor plan Project A",
    "caption": "Here is the 3BHK floor plan."
  }
]
```

The app decides whether to execute the request.

## 15. Recommended Memory Shape

Priya should receive memory like this:

```json
{
  "sessionKey": "wa:workspace_123:hmac_abc",
  "lead": {
    "status": "QUALIFYING",
    "score": 45,
    "assignedConsultant": null
  },
  "durableSummary": "Lead is looking for 3BHK near Kokapet, budget around 1.5Cr.",
  "knownPreferences": {
    "budget": "1.5Cr",
    "location": "Kokapet",
    "propertyType": "3BHK"
  },
  "openQuestions": ["timeline", "loan approval"],
  "recentMessages": [
    {
      "role": "USER",
      "content": "Send me floor plan"
    },
    {
      "role": "ASSISTANT",
      "content": "Sure, I can share that."
    }
  ],
  "lastAssistantAction": {
    "kind": "image_sent",
    "assetTitle": "Project A brochure"
  }
}
```

This should be assembled by the app before the model call.

## 16. Recommended Prompt Split With n8n Tool Thinking

### Workspace-editable layer

This is business/admin editable.

It defines:

- who Priya is
- tone
- language style
- business description
- fields to collect
- how to ask naturally
- what not to say for this workspace

It should not include:

- database details
- app routes
- provider names
- JSON protocol
- tool internals
- routing policy

### App-bound layer

This is controlled by the app.

It defines:

- output JSON
- allowed tool request types
- how to use memory
- what Priya owns
- what app owns
- never leak internal data
- never invent unknown facts

This is the layer that makes Priya behave like a clean n8n agent.

## 17. Should We Use n8n Simple Memory?

For production WhatsApp, do not rely on n8n Simple Memory as the only memory.

Use this rule:

- simple short-window memory is fine for conversation continuity
- app database memory is required for durable business truth

If n8n is external:

- use a session key based on workspace plus phone
- use Postgres Chat Memory or another persistent memory service for reliability
- keep `LeadMemory` in this app as the source of truth
- do not store raw phone numbers in memory keys if avoidable

If n8n is only an architecture reference:

- implement the same pattern inside this app
- use the existing `LeadMemory` and recent messages
- no n8n dependency required

## 18. Reliability Position

n8n can be reliable when self-hosted properly, especially in queue mode with workers and Redis.

But adding n8n to the live WhatsApp reply path adds another network hop and another runtime to monitor.

For this app, the reliable production split should be:

- app handles Meta webhook, database write, dedupe, job lease, outbound send
- Priya runs inside app-owned job processor
- n8n can be used for back-office automations, CRM enrichment, admin experiments, or non-critical workflows
- if n8n is used for Priya, app still validates and owns final output

Do not make n8n the primary source of truth for lead conversion.

## 19. What Should Change In The Current App Later

Implementation has started with the first safe foundation. The likely migration is:

1. Add a stable `sessionKey` builder: implemented in `src/lib/ai/priya-memory.ts`.
   - input: workspace ID and normalized WhatsApp phone
   - output: privacy-safe session key

2. Add a compact memory loader: implemented in `src/lib/ai/priya-memory.ts`.
   - recent messages
   - durable `LeadMemory`
   - last assistant action
   - known preferences

2a. Inject compact memory into direct Priya before reply: implemented.
   - direct Priya receives `PRIYA SESSION MEMORY`
   - memory is keyed by workspace plus normalized phone through `wa:{workspaceId}:{digest}`
   - prompt memory is read-only and does not replace durable database memory

3. Define the simplified Priya output contract: implemented in `src/lib/ai/priya-contract.ts`.

4. Use the simplified contract in direct Priya: implemented in `src/lib/ai/qualify.ts` and `src/lib/ai/whatsapp-direct-advisor.ts`.

5. Replace the current large tool-agent default with a single Priya structured call.

6. Keep tools as app services:
   - memory lookup
   - knowledge lookup
   - image request
   - human handoff request

7. Give direct Priya bounded live tools: implemented in `src/lib/services/priya-whatsapp-tools.ts` and `src/lib/services/whatsapp-agent.ts`.
   - `lookupLeadContext`: read-only compact memory/context result.
   - `lookupKnowledge`: read-only TXT/CSV knowledge search result.
   - `requestImageSend`: validates a workspace image asset and stages it for the existing WhatsApp media send path.
   - `requestHumanHandoff`: disables AI on the conversation, updates automation state, cancels pending routing, records timeline, and refreshes memory.
   - `finalizePriyaWhatsAppTurn`: returns the simplified Priya JSON adapted into the existing `QualificationResult` pipeline.

8. Record every decision in the agent trace:
   - session key hash
   - intent
   - memory used
   - tool request
   - tool execution result
   - reply sent
   - routing decision

Current runtime note:

- WhatsApp traces now include compact Priya memory session diagnostics.
- Direct Priya now receives explicit `PRIYA SESSION MEMORY` before generating the WhatsApp reply.
- Direct Priya now uses bounded live tools and finalizes through the simplified Priya contract.
- The live downstream pipeline still uses the existing `QualificationResult` flow through an adapter.
- The old post-output Priya tool-request executor was removed from the WhatsApp runtime.
- Human handoff, memory continuity, factual lookup, and image request turns now stay on direct Priya live tools instead of the old full WhatsApp tool-agent route.
- WhatsApp webhook-created AI jobs now use after-response scheduling only to request a separate deferred app-worker invocation, so the Meta webhook response is not tied to Priya/model execution.
- Provider/tool failure in Priya no longer creates a hardcoded app-owned recovery reply; it stays visible to the durable queue and trace retry path.

## 20. Final Recommendation

Use n8n as the architecture pattern, not necessarily the runtime dependency.

Best target:

```text
App workflow engine
-> Priya as n8n-style agent
-> memory scoped by workspace + phone
-> narrow tools
-> structured result
-> app-owned side effects
-> app-owned durable state
```

Your memory idea is correct, but I would tighten it:

> Memory should be scoped by workspace plus normalized phone, privacy-safe in logs, short for the agent, durable in the app database, and never allowed to replace app-owned lead state.

That is the clean version.

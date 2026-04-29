# Architecture: LeadFlow AI Agent Orchestration

## 1. System Overview

The right shape for this product is not "one smart prompt with all tools." It is an event-driven orchestration system with:

- one deterministic orchestrator
- three channel specialists
- a shared memory layer
- a narrow set of domain tools
- provider-facing executors for WhatsApp and Vapi

The orchestrator owns state transitions, scheduling, retries, idempotency, and human handoff. The LLM agents should decide content and next-step intent, but they should not directly own low-level delivery loops, provider retries, or raw database access.

That design matches current agent guidance from GitHub, OpenAI, Anthropic, and Vapi:

- GitHub custom agents use separate prompts, tools, and optional MCP servers per specialist agent.
- OpenAI recommends workflows made from agents, tools, and control-flow logic, with human review for risky steps.
- Anthropic recommends starting from an augmented LLM with retrieval, tools, and memory, and adding orchestration only where it is clearly needed.
- Vapi supports tool-based voice assistants plus server messages and hooks, which fits a "voice specialist inside a larger system" model.

For your product, the winning architecture is:

1. Provider events come in from WhatsApp and Vapi.
2. The orchestrator normalizes the event and stores it.
3. A job runner evaluates the lead state and chooses the next action.
4. A specialist agent is invoked with scoped tools and structured context.
5. The agent returns a structured decision.
6. An executor sends the message, starts the call, updates CRM or booking, or routes to human handoff.
7. The result is written back into durable memory and timeline records.

## 2. Recommended Agent Topology

### A. Orchestrator Agent

This is not a conversational agent. It is the decision engine that determines:

- should we reply now, wait, or stop
- should the next touch be WhatsApp or Vapi
- do we have enough context to act safely
- do we need a human
- are we inside or outside the WhatsApp 24-hour window
- is the lead already booked, lost, or in quiet hours

Inputs:

- normalized provider event
- lead status and automation state
- last interaction timestamps
- recent summaries
- channel policy flags

Outputs:

- `REPLY_IN_CHAT`
- `CREATE_FOLLOW_UP_DRAFT`
- `SEND_TEMPLATE_MESSAGE`
- `SCHEDULE_VAPI_CALL`
- `WAIT`
- `HANDOFF_TO_HUMAN`
- `STOP_AUTOMATION`

This layer should stay mostly deterministic and rule-driven. Use LLM reasoning only for ambiguous cases.

### B. Follow-Up Message Maker Agent

Responsibility:

- generate a personalized outbound message
- decide whether the message should be free text, template-backed, or deferred
- optionally recommend an image asset
- produce a structured reason for the message

It should not own provider retries or raw Meta API logic. It should return a structured draft such as:

```json
{
  "decision": "send_now",
  "channel": "whatsapp",
  "mode": "free_text",
  "message": "Hi Rahul, following up on the pricing question from Monday...",
  "templateCandidate": "followup_after_call",
  "assetId": "asset_123",
  "why_now": "3 days since last touch and lead asked to revisit this week",
  "confidence": 0.87
}
```

The orchestrator or executor then:

- validates policy
- checks the 24-hour window
- switches to template mode if needed
- submits or syncs template state
- sends the message
- stores delivery receipts

### C. WhatsApp Chat Agent

Responsibility:

- respond to inbound customer messages
- qualify intent
- answer factual questions via RAG
- book when appropriate
- switch to human handoff when needed
- update lead status safely

This agent should be allowed to act only within the current conversation and domain-safe tools. It should not have a generic database tool. Give it explicit domain tools instead.

### D. Vapi Voice Agent

Responsibility:

- handle the live phone conversation
- retrieve facts from RAG
- qualify interest
- book if the caller agrees
- mark outcome and next step
- transfer to human if required

Important design point:

The Vapi assistant should not be your main orchestrator. It is a voice channel specialist running inside Vapi. Your application should prepare the voice prompt, pass lead-specific overrides, receive server messages, and own the post-call state transitions.

## 3. Prompt Strategy

## Decision

Do not use one fixed prompt across all businesses.
Do not use fully custom prompts from scratch for every business either.

Use a hybrid prompt architecture:

1. Core system prompt per channel
2. Business overlay per workspace
3. Runtime context block per lead and event
4. Retrieved knowledge snippets only when needed

### Why

One fixed prompt will sound generic and will fail on industry-specific objections, policies, and booking rules.

Fully custom prompts per business become unmaintainable, hard to test, and hard to compare.

The stable pattern is:

- fixed behavior contract
- business-specific facts and tone as configuration
- lead-specific context injected at runtime

### Prompt Layers

#### Layer 1: Invariant channel skeleton

This should define:

- role
- success criteria
- tone rules
- compliance rules
- output schema
- when to use tools
- when to hand off

#### Layer 2: Workspace business profile

Store structured business context outside the prompt body where possible:

- business type
- target customer
- offers or services
- approved claims
- forbidden claims
- booking rules
- escalation rules
- supported languages
- voice or brand tone

This should live in structured config plus RAG, not only in raw prose.

#### Layer 3: Runtime lead context

Every run should inject structured data like:

```json
{
  "current_datetime": "2026-04-29T10:30:00+05:30",
  "lead_timezone": "Asia/Kolkata",
  "lead_local_datetime": "2026-04-29T10:30:00+05:30",
  "lead_status": "INTERESTED",
  "last_inbound_at": "2026-04-27T18:14:00+05:30",
  "last_outbound_at": "2026-04-26T11:00:00+05:30",
  "last_call_at": "2026-04-25T15:00:00+05:30",
  "last_call_outcome": "CALLBACK_REQUESTED",
  "days_since_last_touch": 2,
  "quiet_hours_active": false
}
```

#### Layer 4: Retrieved knowledge

RAG should be used for factual business knowledge, not for everything.

Use it for:

- pricing
- policy
- offer details
- FAQ
- objections
- appointment preparation

Do not use RAG as the only memory source for lead history.

### Prompt Visibility in Admin

Yes, show prompts in the admin dashboard, but show them in three forms:

1. editable base prompt
2. resolved preview with sample placeholders
3. last-run prompt trace for debugging

Also version prompts. Without prompt versioning, you will not know which prompt caused a bad outcome.

## 4. Date and Time Handling

Your instinct here is correct: the agents must know dates, timestamps, and outcomes.

Do not rely only on natural-language summaries like "we spoke last week." Pass structured dates every time.

Each agent run should receive:

- current server datetime
- workspace timezone
- lead timezone if known
- last inbound timestamp
- last outbound timestamp
- previous call timestamps
- previous call outcomes
- booking timestamps
- next scheduled action timestamp

The agent should also receive derived fields:

- `days_since_last_inbound`
- `days_since_last_outbound`
- `days_since_last_call`
- `is_whatsapp_24h_window_open`
- `is_within_quiet_hours`
- `follow_up_due`

Keep placeholders such as `{{dateandtime}}` only for display or convenience. Internally, pass a typed `temporal_context` object.

## 5. Memory Model

Real-time memory is mandatory, but the answer is not "send the full chat every time."

Use a three-layer memory model:

### A. Durable state

This is the operational truth:

- lead status
- score
- tags
- booking state
- last channel touched
- automation state
- handoff state

### B. Timeline events

Every meaningful interaction becomes an event:

- inbound WhatsApp message
- outbound WhatsApp message
- template approval failure
- call started
- call ended
- booking created
- handoff triggered
- human reply sent

These events must always be timestamped.

### C. Summarized episodic memory

After each meaningful interaction, generate or update:

- short conversation summary
- latest objections
- latest intent
- next best action
- unresolved questions

This summary should be what the agent reads first. Raw transcripts should be fallback context, not the default.

### Recommended data additions

Add these models:

- `LeadTimelineEvent`
- `LeadMemory`
- `AgentRun`
- `PromptVersion`
- `ToolExecution`
- `BusinessAsset`
- `HandoffQueue`

Suggested responsibilities:

- `LeadTimelineEvent`: immutable event log
- `LeadMemory`: latest summary and extracted facts
- `AgentRun`: each orchestration decision and prompt trace
- `PromptVersion`: track prompt changes by workspace and channel
- `ToolExecution`: audit side effects and failures
- `BusinessAsset`: images and media metadata
- `HandoffQueue`: active human takeover work

## 6. Tool Design

This is the most important correction to your draft:

Do not give all tools to all three agents.

Give each agent only the minimum domain tools it needs.

### Follow-Up Message Maker Agent

Allowed tools:

- `getLeadContext`
- `getLeadMemory`
- `searchKnowledgeBase`
- `listBusinessAssets`
- `recommendWhatsAppMode`
- `createOutboundDraft`

Do not give it:

- raw database write access
- direct Meta retry loops
- direct provider send tools

Reason:

This agent should produce a draft and decision, not execute low-level side effects. That keeps it testable and lowers failure risk.

### WhatsApp Chat Agent

Allowed tools:

- `searchKnowledgeBase`
- `listBusinessAssets`
- `sendChatReply`
- `sendImageReply`
- `updateLeadStatus`
- `createBooking`
- `requestHumanHandoff`
- `appendLeadMemory`

Optional:

- `createFollowUpTask`

Remove:

- generic database tool

Use domain actions instead.

### Vapi Voice Agent

Allowed tools:

- `lookupKnowledgeBase`
- `bookCustomerAppointment`
- `updateLeadStatus`
- `requestHumanTransfer`
- `createCallbackTask`

Use Vapi default tools where appropriate:

- `endCall`
- `transferCall`
- optionally `sms`

Avoid:

- raw database writes
- many long-running tools
- large tool outputs

### Tool Design Rules

Each tool should be:

- narrow
- strongly typed
- idempotent where possible
- easy to describe in one sentence
- easy to evaluate independently

That matches Anthropic's guidance that tools work best when they are clearly defined, context-aware, and composable.

## 7. Orchestration Flows

### A. Inbound WhatsApp Flow

1. Receive webhook
2. Verify signature
3. Store provider event idempotently
4. Store inbound message
5. Cancel conflicting scheduled follow-up if needed
6. Build lead context
7. Run chat agent
8. Validate result
9. Execute reply or handoff
10. Update memory and automation state

### B. Scheduled Follow-Up Flow

1. Scheduler or cron finds eligible leads
2. Quiet-hours and cooldown policy runs first
3. Build memory and timing context
4. Run follow-up maker agent
5. Decide free text vs template
6. If template is needed:
7. Check approved template or create approval workflow
8. Send via executor
9. Record outbound message and delivery state
10. Update next action timestamp

### C. Vapi Call Flow

1. Orchestrator decides a call is appropriate
2. Build lead-specific Vapi overrides
3. Include metadata: workspaceId, leadId, runId, promptVersion
4. Start or schedule Vapi call
5. Vapi assistant uses scoped tools during the call
6. Your webhook receives status and end-of-call report
7. Post-call processor normalizes summary and outcome
8. Booking, status, and callback tasks are updated
9. If follow-up is still required, queue WhatsApp task

### D. Human Handoff Flow

Trigger handoff when:

- confidence is low
- customer asks for a human
- compliance or claim risk exists
- repeated delivery failures occur
- template approval blocks outreach
- high-value lead rules require human review
- customer sentiment turns negative

On handoff:

- set conversation to human mode
- create a queue item
- summarize context for the human
- stop autonomous outbound actions until resumed

## 8. Vapi Configuration Guide

Use one saved assistant per workspace, not one saved assistant per lead.

At call time, pass lead-specific data through assistant overrides or variables:

- lead name
- company
- status
- score
- recent summary
- knowledge catalog
- prompt version

Recommended Vapi setup:

- assistant prompt = stable voice skeleton
- assistant overrides = lead and workspace runtime context
- server messages = `status-update`, `end-of-call-report`
- tools = knowledge lookup, booking, lead-status update, transfer or handoff
- hooks = pipeline error fallback and safe end-call behaviors
- metadata = `workspaceId`, `leadId`, `agentRunId`, `promptVersion`

Also add hooks for:

- pipeline errors
- voicemail path
- idle timeout
- safe end-call cleanup

Your current Vapi implementation is already close to the right pattern because it:

- builds a saved voice prompt
- passes `knowledgeCatalog`
- passes `conversationSummary`
- receives `status-update` and `end-of-call-report`
- uses tool webhooks for RAG and booking

What it still needs:

- lead status update tool
- human transfer tool
- prompt version tracking
- richer post-call decision schema
- explicit callback scheduling tool

## 9. What Is Already Strong in the Current Codebase

You already have several good architectural decisions:

- `LeadAutomationState` gives you per-lead orchestration state.
- `AutomationJob` gives you a queue and retry mechanism.
- `ProviderEvent` gives you idempotent webhook processing.
- `OutboundMessage` separates delivery state from chat messages.
- `CallLog` stores transcript, summary, and outcome.
- `KnowledgeDocument` and chunks already support RAG.
- Admin and dashboard settings already expose prompt fields for WhatsApp and Vapi.

Relevant current files:

- `prisma/schema.prisma`
- `src/lib/ai/context.ts`
- `src/lib/ai/follow-up.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/services/pipeline.ts`
- `src/lib/vapi.ts`
- `src/lib/vapi-events.ts`
- `src/lib/whatsapp-templates.ts`
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/cron/sequences/route.ts`

## 10. Where the Current System Is Still Lacking

### Missing or weak data structures

- no dedicated image or business asset table
- no prompt versioning table
- no lead timeline event table
- no lead memory summary table
- no agent run trace table
- no handoff queue

### Missing operational rules

- no explicit confidence thresholds
- no quiet-hours policy per lead
- no per-workspace compliance policy
- no formal stop conditions
- no retry policy by tool class

### Missing orchestration boundaries

- follow-up generation and sending are too tightly coupled
- agents still rely too much on raw conversation text instead of structured memory
- Vapi tools are useful but too narrow for full production orchestration

### Missing evaluation layer

- no prompt regression testing
- no agent trace review workflow
- no offline replay dataset
- no structured grading of tool choice, handoff quality, or outcome quality

## 11. Concrete Changes to Your Tool List

### Keep

- RAG lookup
- booking tool
- lead status update
- human handoff
- image selection

### Add

- `getLeadMemory`
- `appendLeadMemory`
- `createOutboundDraft`
- `validateWhatsAppPolicy`
- `recommendChannel`
- `createCallbackTask`
- `requestHumanTransfer`
- `updateLeadStatus`
- `recordToolFailure`

### Remove or avoid

- generic "see database" tool
- generic "make changes in database" tool
- direct provider retry logic inside prompt-driven agents

These should become specific domain actions owned by server code.

## 12. Delivery Plan

### Phase 1: Data and tracing

- add timeline, memory, prompt version, asset, agent run, and handoff tables
- write all inbound and outbound actions as events
- add prompt version ids to outbound messages and calls

### Phase 2: Context builder

- centralize `temporal_context`, `lead_memory`, `channel_policy`, `business_profile`
- make all three agents consume the same structured context contract

### Phase 3: Follow-up draft pipeline

- split draft generation from message sending
- add template-policy decision layer
- add image recommendation support

### Phase 4: WhatsApp chat hardening

- confidence thresholds
- human handoff policy
- structured memory updates after each exchange

### Phase 5: Vapi hardening

- add status-update tool
- add callback and transfer flows
- add better post-call structured extraction
- add hook-based error fallback

### Phase 6: Evaluation

- create replay datasets
- score agent traces
- track delivery, booking, and handoff metrics by prompt version

## 13. Final Recommendation

Your overall direction is correct. The main thing you were missing is the separation between:

- orchestration
- specialist reasoning
- side-effect execution
- durable memory

If you keep those separated, the system can become robust, debuggable, and improvable.

If you merge them into "one big smart agent with all tools," it will be much harder to control, evaluate, and trust.

## 14. Alignment Check With The Current Product

After checking the current repository, this system is clearly:

- a workspace-based internal orchestration platform
- for running client-specific lead qualification and follow-up
- across WhatsApp, Vapi voice, booking, CRM sync, and RAG
- from one Next.js + Prisma + Supabase application

The current product is not a generic "agent builder." It is a lead-conversion operating system for businesses or agencies that want to:

- respond to inbound WhatsApp leads
- qualify them automatically
- continue follow-ups over time
- escalate to AI voice calls when needed
- book meetings
- sync outcomes back to CRM

That means the plan above aligns well with the existing product in these areas:

- multi-workspace client model
- separate WhatsApp and Vapi prompt surfaces
- follow-up sequence execution
- Vapi as a specialist voice channel
- RAG-backed factual answering
- booking and CRM as downstream actions
- human handoff support

But the plan should be interpreted in the context of the current app, not as a greenfield rewrite.

### What should stay exactly aligned to the current system

- Keep the existing monolith structure centered on Next.js API routes, Prisma, and Supabase.
- Keep `AutomationJob` and `LeadAutomationState` as the orchestration backbone instead of introducing a separate workflow service first.
- Keep workspace-level configuration as the control surface for prompts, Vapi, WhatsApp, and CRM.
- Keep sequence-driven follow-up logic as a product feature, not a hidden agent behavior.

### What was slightly over-ambitious in the first draft

- Adding too many new models at once would slow down delivery if done before proving the messaging and calling loop.
- A fully generalized agent-run tracing layer is useful, but it should come after core business outcomes are stable.
- The system does not need to become a broad multi-agent platform; it needs to become a reliable lead-conversion machine.

### Best interpretation of the plan for this repo

Treat the plan as a strengthening of the current architecture:

1. preserve the current product shape
2. tighten the orchestration boundaries
3. improve memory and prompt structure
4. add only the missing data models that directly improve lead outcomes
5. harden evaluation, retries, and handoff before expanding agent complexity

## Sources

- GitHub Docs: About GitHub Copilot cloud agent
  - https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-cloud-agent
- GitHub Docs: About custom agents
  - https://docs.github.com/en/copilot/concepts/agents/copilot-cli/about-custom-agents
- GitHub Docs: Custom agents and sub-agent orchestration
  - https://docs.github.com/en/copilot/how-tos/copilot-sdk/use-copilot-sdk/custom-agents
- OpenAI Docs: Agents
  - https://developers.openai.com/api/docs/guides/agents
- OpenAI Docs: Using tools
  - https://developers.openai.com/api/docs/guides/tools
- OpenAI Docs: Evaluate agent workflows
  - https://developers.openai.com/api/docs/guides/agent-evals
- Anthropic Engineering: Building effective agents
  - https://www.anthropic.com/engineering/building-effective-agents
- Anthropic Engineering: Writing effective tools for agents
  - https://www.anthropic.com/engineering/writing-tools-for-agents
- Vapi Docs: Introduction to Tools
  - https://docs.vapi.ai/tools/
- Vapi Docs: Default Tools
  - https://docs.vapi.ai/tools/default-tools
- Vapi Docs: Assistant hooks
  - https://docs.vapi.ai/assistants/assistant-hooks
- Vapi Docs: Server Message
  - https://docs.vapi.ai/api-reference/webhooks/server-message

# Product Operating Model

Date written: 2026-05-26 19:01 IST

Status: target operating model for the next architecture reset.

Baseline: `docs/v3-production-architecture/00-current-app-inventory.md` records what the current app actually has today. This document defines what the product should operate like when the system is cleaned up.

## 1. Purpose

This document defines the business operating system behind `WA-FOLLOWUP-SAAS`.

It does not describe screen design. It defines what the system must do from the moment a lead message arrives until the lead is replied to, qualified, handed to a consultant, called, booked, marked closed, or stopped.

The operating model must be stable before more runtime rebuilding happens. Without this model, the app will keep collecting pages, prompts, tools, and provider routes without one clear owner for each decision.

## 2. Product In One Sentence

The product is a multi-workspace lead-conversion system where WhatsApp is the primary conversation channel, Priya is the lead-facing AI advisor, the app owns business decisions and durable state, consultants take over when human work is needed, and the dashboard shows every decision, failure, and recovery point.

## 3. Non-Negotiable Operating Principles

### Workspace isolation

Every lead, message, call, booking, consultant, knowledge item, image, trace, setting, and provider event belongs to exactly one workspace.

A lead with the same phone number in two workspaces must be treated as two different business relationships.

### Database-owned truth

Meta, Vapi, Bolna, calendar providers, CRM providers, and LLM providers are external systems. They send events and accept requests, but they are not the source of business truth.

The app database must own:

- lead identity
- lead status
- lead score
- messages
- outbound send attempts
- memory
- timeline
- jobs
- provider events
- traces
- call logs
- bookings
- consultant assignment
- CRM sync status

### Priya is not the workflow owner

Priya is the WhatsApp conversation brain for one reply.

Priya owns:

- understanding the latest lead message
- writing the exact WhatsApp reply
- extracting preferences from the turn
- summarizing current intent
- giving advisory score and status signals
- asking for human handoff when needed
- using narrow tools for memory, knowledge, image request, and handoff

Priya does not own:

- durable lead status
- durable lead score
- AI call timing
- booking finality
- consultant assignment
- CRM sync
- sequence enrollment
- retry policy
- provider recovery

### The app owns workflow

The app decides what happens after each event.

The app owns:

- webhook verification
- tenant mapping
- event storage
- job queueing
- stale message protection
- WhatsApp send rules
- handoff state
- call scheduling
- booking rules
- consultant routing
- no-reply follow-up
- CRM sync
- trace completion
- recovery actions

### Providers are replaceable channels

Meta is the WhatsApp channel.

Vapi and Bolna are voice-call channels.

Calendar providers are meeting-placement channels.

CRM providers are external destination systems.

None of these providers should own the final business state alone. They report what happened. The app converts that into app-owned state.

### Failures must be visible

If a model does not finalize, the system should fail the turn visibly.

If Meta send fails, the outbound attempt should show failed.

If a worker is stuck, the dashboard should show it.

If a provider callback is rejected, the provider event should show failed.

Production behavior must not hide broken paths behind fake successful replies.

## 4. Main Actors

### Lead

The external person who messages the workspace, receives WhatsApp replies, answers qualification questions, takes AI calls, or books a meeting.

### Priya

The WhatsApp AI advisor. Priya speaks to the lead and extracts what she understood. Priya uses approved tools only when the current reply needs them.

### App workflow engine

The internal operating layer. It receives events, stores records, leases work, calls Priya, sends WhatsApp messages, applies routing policy, schedules calls, creates bookings, and updates dashboards.

### Workspace owner or admin

The user who configures WhatsApp, AI model, prompt layer, calling, consultants, CRM, knowledge, assets, booking policy, and operational settings.

### Consultant

The human advisor who receives assigned leads, takes handoffs, reviews Priya summaries, manually replies, joins bookings, and converts opportunities.

### Sales manager

The operator who watches workload, routing fairness, booking flow, consultant performance, and stuck jobs.

### External providers

Meta delivers WhatsApp events and accepts outbound WhatsApp sends.

The LLM provider gives Priya her language and tool-use capability.

Vapi or Bolna places AI calls and reports call events.

Calendar and CRM providers receive app-owned requests after the app decides they should happen.

## 5. Workspace Boundary

The workspace is the highest product boundary.

Every public provider event must be mapped back to one workspace before any business action happens.

For WhatsApp, the primary workspace mapping is:

1. Meta sends an event to the app.
2. The app reads the Meta phone number ID.
3. The app finds the workspace WhatsApp configuration for that phone number.
4. The app verifies the event using the workspace's secret when configured.
5. The app stores the event and only then continues.

For voice providers, the primary workspace mapping should be:

1. The app starts a call and stores an app-owned call record.
2. Provider callback includes the app-owned call identity or provider call identity.
3. The app maps the callback to the stored call.
4. The app verifies provider secret.
5. The app stores the provider event and queues call-result processing.

For manual dashboard actions, the workspace is taken from the logged-in user's active workspace membership.

No provider request should be allowed to update a lead unless the workspace relationship is proven.

## 6. Production Readiness Definition

The system is production-ready only when a workspace can operate this full path:

1. Configure WhatsApp, AI model, prompt layer, consultants, knowledge, assets, and calling policy.
2. Receive a Meta WhatsApp message.
3. Store the event, lead, conversation, message, and timeline.
4. Queue work outside the public webhook.
5. Load memory, recent messages, lead state, workspace settings, and relevant business context.
6. Run Priya with the current workspace prompt layer and app-bound rules.
7. Let Priya use approved tools only.
8. Require Priya to finalize one structured result.
9. Send the lead-facing reply through Meta.
10. Store the outbound message and assistant message.
11. Refresh memory and timeline.
12. Apply routing policy.
13. Assign consultant, schedule follow-up, start call, create booking, hand off, or stop automation as needed.
14. Show the whole event in Control Room, Inbox, Leads, AI Traces, and consultant views.
15. Retry or surface failures without silent loss.

If any step is invisible or owned by the wrong layer, the product is not clean enough.

## 7. Core Business Records

### Workspace

The customer account and tenant boundary.

### Lead

The person being converted. A lead has contact details, status, score, metadata, real-estate preferences, consultant assignment, and relationship history.

### Conversation

The WhatsApp thread or other channel thread. It stores whether AI is active or paused for human handling.

### Message

The inbound or outbound conversation item that the operator and Priya can read.

### Outbound message

The app-owned record that says the system attempted to send something through Meta, with delivery status when Meta reports it.

### Provider event

The raw external event from Meta, Vapi, or Bolna. This record protects against duplicates and gives operators a recovery trail.

### Automation job

The durable work item. Jobs let the app accept webhooks quickly and process heavy work with retries.

### Agent turn trace

The record of one Priya or AI turn. It must show what context was loaded, what tools were called, what final result was produced, and where failure happened.

### Lead memory

The durable summary and extracted facts about the relationship.

### Timeline event

The human-readable audit trail for what happened to a lead.

### Consultant

The human advisor who can receive leads, handoffs, and bookings.

### Booking

The scheduled appointment. A booked lead should have a booking record or a clear pending/manual-booking state.

### Call log

The app-owned voice-call record, regardless of whether Vapi or Bolna handled the call.

### Knowledge item

Workspace-owned business facts that Priya and voice flows can use.

### Asset

Workspace-owned media, currently mainly images, that the app may send through WhatsApp after validation.

## 8. Lead Lifecycle

The lead lifecycle should be understandable without reading prompts or provider logs.

### New

A lead has entered the system, but the app has not yet learned enough to understand intent.

### Engaged

The lead has replied or interacted meaningfully.

### Qualifying

Priya is collecting the required fields and answering questions.

### Interested

The lead has shown meaningful buying intent, but the app still needs more information, human follow-up, call, or booking.

### Qualified

The lead has enough useful information and interest for consultant action or conversion workflow.

### Handoff required

AI should pause and a human should take over.

### Assigned

A consultant owns the next human action.

### Call pending

The app has decided an AI call should happen or has already queued one.

### Call completed

The call has ended and the app has normalized the outcome.

### Booking pending

The lead wants an appointment, but the app still needs slot confirmation, calendar placement, or human confirmation.

### Booked

A booking exists or has been deliberately confirmed by the app's booking policy.

### Not interested

The lead has explicitly declined or opted out.

### Stopped

Automation should not continue unless a human reactivates it or the lead sends a new qualifying message.

### Completed

The lead has reached the end of the current conversion workflow.

## 9. WhatsApp Operating Model

### Before WhatsApp can operate

A workspace must have:

- Meta phone number ID
- active WhatsApp configuration
- valid access token
- verify token
- webhook secret when used
- approved templates for outside-window sends
- AI provider settings
- prompt layer
- enough workspace business profile to answer safely

If the workspace lacks any required part, the app should show configuration status instead of pretending the channel is ready.

### When a WhatsApp webhook is received

The app should do this in order:

1. Accept the request only if rate and shape are valid.
2. Read the raw event.
3. Identify the workspace by Meta phone number ID.
4. Verify signature when the workspace has a secret.
5. Record the provider event.
6. Process delivery updates separately from inbound messages.
7. For inbound messages, create or update the lead.
8. Create or update the conversation.
9. Store the inbound message.
10. Record timeline activity.
11. Cancel active follow-up wait states that should stop when the lead replies.
12. Decide whether AI should run or human mode should stay active.
13. Queue a job if AI should process the message.
14. Return to Meta quickly.

Heavy AI work should not run inside the public webhook.

### When a WhatsApp job runs

The app should:

1. Lease the job.
2. Check if a newer inbound message exists.
3. Stop the job if the turn is stale.
4. Load workspace settings.
5. Load lead and conversation state.
6. Load compact memory and recent messages.
7. Load only relevant knowledge and assets.
8. Run Priya.
9. Require Priya to finalize.
10. Validate tool side effects.
11. Send through Meta.
12. Store outbound records.
13. Update trace, memory, timeline, and routing state.

### WhatsApp send rules

The app sends only:

- Priya's final lead-facing reply, or
- a validated workspace image with a safe caption, or
- an approved template when the 24-hour window requires it.

The app must never send:

- Priya's internal JSON
- tool records
- memory session keys
- database identifiers
- provider secrets
- unvalidated external media URLs

## 10. Priya WhatsApp Agent Model

Priya should be one agent for WhatsApp.

Priya receives:

- current lead message
- recent conversation
- compact memory
- workspace-editable tone and collection guidance
- app-bound instruction layer
- relevant knowledge or tool access
- relevant asset catalog or asset tool access
- current channel constraints

Priya can call:

- `lookupLeadContext`
- `lookupKnowledge`
- `requestImageSend`
- `requestHumanHandoff`
- `finalizePriyaWhatsAppTurn`

Priya must finish with one final result:

- exact reply to send
- data and preferences collected
- lead summary
- score signal
- status signal
- handoff requested flag
- confidence
- tool-use visibility

Priya's score and status are signals only. The app can use them, but it must normalize durable state itself.

Priya should not receive tools for:

- starting AI calls
- assigning consultants
- marking durable lead status
- setting durable lead score
- enrolling sequences
- syncing CRM
- finalizing bookings without app validation

## 11. Prompt Layer Operating Model

The prompt system has two layers.

### Workspace-editable layer

This layer belongs to the workspace admin.

It defines:

- Priya identity
- tone
- business profile
- target audience
- fields to collect
- how to ask naturally
- local language guidance
- prohibited claims
- escalation instructions
- booking wording preferences

It must not define:

- internal JSON protocol
- tool schemas
- provider names unless customer-facing
- database details
- routing rules
- retry behavior
- CRM behavior

### App-bound layer

This layer belongs to the app.

It defines:

- exact final output contract
- allowed tools
- tool rules
- what Priya owns
- what the app owns
- never-leak rules
- handoff rules
- safety rules
- failure behavior

Admins should see enough of this layer to trust the system, but they should not freely edit the app protocol.

## 12. Unified Memory Operating Model

Memory has two forms.

### Prompt-facing session memory

This is the compact memory Priya receives before replying.

It should be scoped by workspace plus lead phone through a privacy-safe key:

```text
wa:{workspaceId}:{digest(phone)}
```

This memory should include:

- durable summary
- known preferences
- open questions
- recent messages
- last assistant action
- current status and score
- assigned consultant label
- last call or booking context when relevant

It should not include:

- raw provider secrets
- internal database identifiers
- raw phone in the session key
- irrelevant old history

### Durable lead memory

This is app-owned business memory.

It should be refreshed after meaningful events:

- WhatsApp reply sent
- lead answered a key question
- handoff started
- AI call completed
- booking created
- consultant action recorded

The dashboard should expose memory in one understandable place, even if the underlying data comes from messages, timeline, calls, bookings, and memory records.

## 13. Lead Routing Model

Routing is the app's decision layer after each meaningful event.

Routing should consider:

- current lead status
- lead score
- missing fields
- last inbound time
- last outbound time
- whether AI is enabled
- whether handoff is active
- whether consultant is assigned
- whether a booking exists
- whether a call is pending or completed
- WhatsApp 24-hour window
- workspace policies

Routing may decide:

- wait for lead reply
- ask Priya to continue qualification on next inbound
- schedule no-reply follow-up
- start AI call later
- assign consultant
- request human handoff
- attempt booking
- stop automation
- mark workflow completed

Routing should not be a hidden side effect of Priya's prompt.

The dashboard should show the latest routing decision and why it happened.

## 14. Human Handoff Operating Model

Human handoff means AI should pause for that conversation and a human should own the next response.

Handoff can be triggered by:

- lead explicitly asks for a human
- lead asks for owner, manager, consultant, or salesperson
- lead is angry or confused
- Priya confidence is too low
- compliance or sensitive-topic risk appears
- consultant action is required
- admin manually switches the conversation to human mode

When handoff starts, the app should:

1. Disable AI for the conversation.
2. Mark lead automation as handoff required.
3. Record the reason.
4. Cancel pending automated routing jobs that would conflict.
5. Assign or queue consultant ownership.
6. Add a system message in the conversation.
7. Record timeline activity.
8. Refresh memory.
9. Show it in Inbox, Leads, My Leads, and Control Room.

Handoff resolution should be explicit.

A human should be able to:

- reply manually
- assign consultant
- mark resolved
- re-enable AI
- change lead status
- add note
- create booking

## 15. AI Calling Operating Model

AI calling is a downstream app decision, not a Priya decision.

Priya may report:

- lead asked for a call
- lead gave preferred time
- lead appears urgent
- lead is qualified enough for a call
- lead needs human follow-up

The app decides:

- whether calls are enabled for the workspace
- whether calling is allowed for this lead
- whether the lead is in human handoff
- whether a call already exists
- whether enough consent and context exist
- when to call
- which provider to use
- which consultant should be connected later

### Before starting a call

The app should verify:

- workspace voice calling is enabled
- provider credentials exist
- lead belongs to workspace
- lead is not stopped or not interested
- conversation is not in human-only mode unless explicitly allowed
- automation state permits a call
- consultant assignment is prepared if required
- call context is loaded

### During the call

Vapi or Bolna may use voice tools, but those tools should be app-owned and narrow.

Voice tools may:

- read interaction memory
- read knowledge
- request booking creation
- request handoff
- report observed call outcome

Voice tools should not independently own final durable lead state.

### After the call

All provider callbacks, tool observations, transcripts, summaries, recordings, and call statuses should feed one app-owned call outcome state machine.

The state machine should decide:

- call completed or failed
- callback needed
- lead interested
- lead not interested
- booking requested
- booking confirmed
- handoff required
- routing should continue
- routing should stop

This prevents Vapi, Bolna, provider analysis, and tool calls from becoming separate business brains.

## 16. Booking Operating Model

Booking is app-owned.

A booking should be created when:

- the lead asked for an appointment or site visit
- enough required information exists
- the app has a slot or a controlled fallback
- the booking policy permits it
- consultant/calendar ownership is clear

Booking flow:

1. Capture booking intent and preferred time.
2. Check if a future booking already exists.
3. Assign consultant if required and missing.
4. Check calendar configuration.
5. Create real calendar event when possible.
6. If no calendar is configured, create only a clearly labeled local fallback booking.
7. Store booking record.
8. Update lead state through app policy.
9. Record timeline.
10. Complete or pause conflicting follow-ups.
11. Refresh memory.
12. Show booking in Bookings, Lead Detail, My Leads, and Control Room.

Booked status should mean the app can point to a real booking record or a deliberate local fallback state.

Provider language alone should not mark a lead booked.

## 17. Consultant Routing And Performance Model

Consultant routing has two jobs:

1. distribute work fairly
2. measure who is handling leads effectively

### Assignment policy

The default production policy should support:

- active consultants only
- equal distribution
- manual override
- handoff queue
- consultant workload limit
- optional project/location/skill matching later
- clear timeline record for assignment changes

The current least-loaded assignment is acceptable as a first policy, but the dashboard must make its limits clear.

### Performance tracking

Consultant performance should track:

- assigned leads
- active leads
- handoffs accepted
- average first response time
- average handoff acceptance time
- booked leads
- qualified-to-booked conversion
- missed handoffs
- overdue leads
- manual replies sent
- bookings completed
- no-shows or cancellations when available

This should appear in Consultants, My Leads, Analytics, and Control Room.

## 18. Knowledge And Asset Operating Model

### Knowledge

Knowledge is workspace-owned business truth that Priya and voice flows can use for factual answers.

Knowledge should support:

- project facts
- pricing ranges
- amenities
- location notes
- eligibility rules
- policies
- FAQs
- scripts or objection handling
- process details

Runtime behavior:

1. App retrieves relevant knowledge when needed.
2. Priya answers only from retrieved or preloaded knowledge.
3. If knowledge is missing, Priya should say she will check or ask a consultant, not invent.
4. The dashboard should show what knowledge matched in traces.

The current TXT/CSV/text search is acceptable for clean small knowledge. Larger document intelligence can be a later upgrade.

### Assets

Assets are workspace-owned media items that may be sent to leads.

Assets should include:

- title
- description
- usage guide
- tags
- public preview URL
- workspace ownership
- active/inactive state

Runtime behavior:

1. Lead asks for brochure, floor plan, photo, or visual.
2. Priya or deterministic asset policy identifies the need.
3. App validates the asset belongs to the workspace.
4. App sends the image through Meta.
5. App records outbound media.
6. Memory records what was sent.

Priya should never trust or send arbitrary external image URLs.

## 19. Dashboard Operating Model

The dashboard must behave like an operating console, not a decorative admin panel.

### Control Room

Control Room should answer:

- Are leads coming in?
- Are WhatsApp jobs processing?
- Are AI turns failing?
- Are provider events stuck?
- Are calls failing?
- Are bookings happening?
- Are handoffs waiting?
- Are consultants overloaded?
- Which failures need action now?

It should show health and provide recovery actions.

### Inbox

Inbox should show:

- active WhatsApp conversations
- AI active versus human mode
- last message
- lead status and score
- handoff state
- consultant owner
- latest Priya reply
- manual reply controls when AI is paused
- latest trace link

### Leads

Leads should show:

- lead list
- status
- score
- source
- requirements
- latest activity
- consultant owner
- booking state
- call state
- memory summary
- routing state

Lead detail should be the single page where a human can understand the full relationship.

### My Leads

My Leads should be the consultant workbench.

It should show:

- assigned leads
- handoffs needing response
- upcoming bookings
- latest conversation
- Priya brief
- missing information
- next best human action
- overdue follow-ups

### Consultants

Consultants should show:

- active/inactive consultants
- assignment load
- handoff load
- booking count
- response time
- conversion metrics
- manual assignment controls
- routing policy visibility

### Bookings

Bookings should show:

- upcoming bookings
- past bookings
- pending booking requests
- calendar placement status
- consultant owner
- lead link
- meeting link
- reschedule/cancel/no-show actions

### Analytics

Analytics should show:

- lead volume
- conversion funnel
- response time
- call success
- booking rate
- consultant performance
- channel health
- automation savings only when based on measured data

### Knowledge And Assets

These pages should show what Priya is allowed to know and send.

They should include:

- upload/create
- processing status
- active/inactive state
- usage guidance
- last used in a conversation when possible
- trace visibility when matched

### AI Traces

AI Traces should show:

- selected route
- memory used
- prompt layers
- tools called
- knowledge matches
- final structured result
- reply preview
- send result
- error stage
- provider/model timing

### Prompt Preview

Prompt Preview should show the exact current production prompt layers:

- workspace-editable layer
- app-bound instruction layer
- memory block example
- allowed tools
- final output contract

It must not show stale old tool names as the production path.

### Settings

Settings should be the go-live checklist for a workspace.

It should not be a pile of toggles with unclear ownership.

## 20. Settings Operating Model

Settings should be organized by operational readiness.

### Workspace Profile

Defines:

- business name
- business description
- target audience
- offer summary
- value proposition
- tone guidance
- prohibited claims
- escalation rules
- supported languages
- timezone

This is the editable business layer for Priya.

### WhatsApp

Defines:

- Meta phone number ID
- business account ID
- access token
- verify token
- webhook secret
- display phone
- active state
- template status
- token status

This section should show whether live inbound and outbound WhatsApp are ready.

### AI Chat

Defines:

- LLM provider
- model
- API key status
- production dry run
- workspace-editable Priya instructions
- prompt preview link
- tool-call readiness

The dry run should clearly say it does not send WhatsApp.

### Agent Architecture

This should separate:

- app-owned policies
- Priya-visible tools
- provider capabilities

It should not imply Priya owns booking, CRM, sequence enrollment, durable score, or durable status.

### AI Calling

Defines:

- Vapi or Bolna provider
- enabled state
- provider credentials
- phone/assistant/agent IDs
- webhook URLs
- tool URLs
- voice prompt guidance
- call test status

This should show whether outbound calling is actually ready, not just configured.

### Consultants

Defines:

- active consultants
- contact details
- routing eligibility
- workload limit
- manual override
- future skill/location tags

### Bookings And Calendar

Defines:

- calendar provider
- active calendar connection
- fallback booking policy
- booking duration
- consultant relationship
- reschedule/cancel policy

### Knowledge And Assets

Defines:

- uploaded knowledge
- processing state
- allowed asset types
- active media
- usage guidance

### CRM

Defines:

- provider
- credentials
- active state
- sync on qualified
- sync on booked
- minimum score
- latest test result

### Notifications And Recovery

Defines:

- failed job alerts
- handoff alerts
- booking alerts
- provider failure alerts
- consultant notifications

## 21. Reliability Operating Model

The app should operate with event durability.

### Idempotency

Duplicate provider events must not create duplicate messages, calls, bookings, or replies.

### Queue-first processing

Public webhooks should store and queue. Heavy work should happen after queueing.

### Leases

Only one worker should process a job at a time. Expired leases should be recoverable.

### Stale turn protection

If a newer inbound message exists, older pending replies should not be sent.

### Retry policy

Temporary provider, model, or network failures should retry with limits.

Permanent failures should become visible in dashboard health.

### Dead-letter state

Jobs that exhaust retries should stop and show why.

### Latency budget

WhatsApp reply latency should be controlled by:

- minimal critical path
- compact memory
- relevant context only
- bounded tool calls
- no fake fallback success
- after-send jobs for non-critical work

### Recovery

Operators should be able to:

- retry failed job
- replay provider event
- resend WhatsApp message when safe
- force handoff
- re-enable AI
- mark provider issue resolved
- inspect trace

## 22. Security And Privacy Operating Model

The app handles sensitive lead and workspace data.

Rules:

- public provider routes must verify secrets or signatures
- API keys must be stored securely
- raw phone numbers should not appear in prompt-facing memory keys
- workspace data must never cross tenants
- Priya must not see provider secrets
- dashboard users see only their workspace unless super-admin
- media URLs must be workspace-owned or safely public
- audit logs should record sensitive admin actions

## 23. Current Position Against This Model

### Already aligned

The current app already has:

- multi-workspace ownership
- WhatsApp provider-event storage
- inbound message storage
- automation jobs
- retries and dead-letter state
- direct Priya live tools
- compact memory scoped by workspace plus phone
- human handoff state
- consultant assignment
- AI calling through Vapi and Bolna
- booking records
- knowledge and image assets
- dashboard surfaces
- AI traces
- production dry run for LLM and tools

### Partially aligned

These areas exist but need clearer product contract:

- durable lead status and score normalization
- routing explanations
- consultant performance metrics
- booking management actions
- one voice call outcome state machine
- one memory product view
- one authoritative worker mode
- prompt preview that matches actual runtime
- agent transparency that uses current Priya tool names

### Not aligned enough

These areas should be corrected in later docs and implementation:

- old WhatsApp tool-agent descriptions still appear in product/debug surfaces
- architecture toggles imply Priya may own app-owned decisions
- voice tools can influence durable status too directly
- provider call outcomes are split across multiple paths
- booking can look final without a real calendar event unless labeled carefully
- Control Room shows health but not enough recovery actions

## 24. Documentation Dependencies

This document is the foundation for the next docs:

1. `02-dashboard-and-roles.md` should define exactly what each dashboard page shows and what each role can do.
2. `03-settings-and-configuration.md` should turn settings into a workspace go-live checklist.
3. `04-lead-conversation-and-handoff.md` should define lead lifecycle, inbox lifecycle, AI mode, human mode, and recovery.
4. `05-whatsapp-agent-contract.md` should define Priya's final output, tools, prompt layers, and app validation rules.
5. `06-unified-memory.md` should define session memory, durable memory, refresh rules, and dashboard visibility.
6. `07-ai-calling.md` should define voice-provider boundaries and the single call outcome state machine.
7. `08-bookings-and-calendar.md` should define booking ownership and calendar fallback behavior.
8. `09-consultant-routing-and-performance.md` should define routing fairness, handoff queues, and consultant metrics.
9. `10-knowledge-and-assets.md` should define upload, retrieval, asset validation, and runtime use.
10. `11-reliability-and-observability.md` should define workers, retries, traces, provider events, and recovery actions.
11. `12-build-cutover-plan.md` should decide what to keep, what to remove, and what to refactor first.

Do not restart the app blindly. Use this operating model to decide what existing code should survive, what should be renamed or surfaced better, and what should be cut.

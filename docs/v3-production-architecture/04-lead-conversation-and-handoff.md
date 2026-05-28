# Lead Conversation And Handoff

Date written: 2026-05-26 20:35 IST

Status: target lead, conversation, WhatsApp inbox, and human handoff contract for the v3 architecture reset.

Baseline:

- `00-current-app-inventory.md` records the real current app.
- `01-product-operating-model.md` defines the app-owned workflow boundary.
- `02-dashboard-and-roles.md` defines the dashboard and role contract.
- `03-settings-and-configuration.md` defines readiness and configuration.

This document defines how a lead conversation should move from WhatsApp inbound message, to Priya, to app-owned state, to human handoff, to manual reply, to memory refresh.

## 1. Purpose

Lead conversation is the center of the product.

Everything else exists to support this flow:

1. A lead sends a WhatsApp message.
2. The app identifies the workspace and lead.
3. The app stores the provider event, conversation, message, and timeline.
4. The app decides whether AI is allowed to reply.
5. If AI is allowed, the app queues a Priya turn.
6. Priya replies and extracts a small structured result.
7. The app validates and sends the reply.
8. The app updates durable lead state, automation state, memory, routing, calls, bookings, and traces.
9. If a human is needed, the app disables AI and exposes the thread in human mode.
10. A consultant or team member replies manually.

The target system must make this flow visible and recoverable.

## 2. Core Objects

Workspace:

- Owns the lead, conversation, messages, memory, jobs, provider events, traces, calls, bookings, and settings.

Lead:

- The business record for a person.
- Stores phone, name, email, status, score, metadata, tags, and consultant assignment.
- Unique by workspace and WhatsApp phone.

Conversation:

- The communication thread for a lead.
- Usually WhatsApp.
- Has an active flag and an AI-enabled flag.

Message:

- The stored inbound, outbound, or system message inside a conversation.
- Inbound WhatsApp messages are stored as user messages.
- Priya and human replies are stored as assistant messages.
- Mode changes are stored as system messages.

Outbound message:

- The app-owned send attempt record.
- Tracks provider, channel, content, external message ID, send mode, and delivery status.

Provider event:

- The raw event received from Meta or another provider.
- Used for dedupe, processing state, and recovery.

Automation job:

- Durable unit of work for AI or routing.
- Prevents heavy AI work from being owned by the public webhook.

Lead timeline:

- Human-readable event history for a lead.
- Records inbound messages, AI queueing, handoff changes, outbound sends, status changes, bookings, calls, and routing.

Lead memory:

- Durable app-owned summary and extracted facts for future turns.

## 3. Current Inbound WhatsApp Flow

The current source flow is:

1. Meta sends an event to the WhatsApp webhook.
2. The app rate-limits the webhook request.
3. The app parses the raw request body.
4. The app checks the object type is a WhatsApp business account.
5. The app separates delivery status updates from inbound messages.
6. For each phone number ID, the app finds an active workspace WhatsApp configuration.
7. The app verifies the webhook signature against the saved webhook secret.
8. The app records a provider event.
9. If the event is duplicate, it skips reprocessing.
10. If the event is a delivery status update, it updates the matching outbound message status.
11. If the event is an inbound message, it normalizes the message content.
12. The app marks the WhatsApp message as read and can request a typing indicator.
13. The app finds or creates the lead by workspace plus WhatsApp phone.
14. The app finds or creates the active WhatsApp conversation.
15. The app stores the inbound message if the WhatsApp message ID is not already stored.
16. The app records an inbound message timeline event.
17. The app cancels active sequences on lead reply.
18. The app touches the lead automation state.
19. If AI is enabled and the message is eligible for AI, the app creates an AI trace.
20. The app enqueues a `PROCESS_INBOUND_MESSAGE` job.
21. The app attaches the job to the trace.
22. The app supersedes older pending inbound jobs for that lead.
23. The app records a queued timeline event.
24. The app schedules the exact queued job through the app-owned dispatch policy. Live WhatsApp webhook jobs use after-response processing; recovery and other dispatch paths can use the secured worker endpoint.
25. If AI is disabled, the app refreshes memory and leaves the conversation for human mode.

This flow is directionally production-grade.

## 4. Current Delivery Status Flow

Meta can also send status updates for outbound messages.

Current flow:

1. The webhook extracts status updates.
2. The app finds the active workspace by phone number ID.
3. The app verifies the signature.
4. The app records a provider event with a unique external event ID.
5. The app maps Meta status into app status:
   - delivered becomes delivered
   - read becomes read
   - failed becomes failed
   - unknown statuses remain sent
6. The app updates the outbound message record.
7. The app marks the provider event processed or failed.

This is a good base because provider delivery state is not treated as invisible.

## 5. Conversation AI Mode

Conversation mode is controlled by `isAiEnabled`.

When `isAiEnabled` is true:

- inbound eligible WhatsApp text can be queued for Priya
- manual reply is blocked
- the app considers automation active
- provider/tool failure should be visible and retryable

When `isAiEnabled` is false:

- inbound messages are stored
- Priya is not queued
- memory is refreshed in the background
- manual reply is allowed
- automation state becomes handoff required

This is the right core control.

The critical rule is:

There must be one active reply owner for a conversation at a time.

If AI is active, humans should not manually send from the inbox.

If human mode is active, Priya should not auto-reply.

## 6. Current Handoff Paths

Human handoff can happen from several places today.

### Manual dashboard handoff

A workspace member toggles AI off from Inbox or Lead Detail.

Current effects:

- conversation AI is disabled
- a system message is added
- timeline records handoff changed
- automation state becomes `HANDOFF_REQUIRED`
- handoff reason is stored
- deterministic routing jobs are cancelled
- lead memory refresh runs in the background
- audit log records the change

### Priya-requested handoff

Priya can call `requestHumanHandoff`.

Current effects:

- conversation AI is disabled
- automation state becomes `HANDOFF_REQUIRED`
- handoff reason is stored
- last AI decision is stored on automation state
- pending routing jobs are cancelled
- timeline records Priya handoff
- memory refresh runs

### Voice-provider handoff

Vapi or Bolna tools can request handoff.

Current effects are similar:

- conversation AI is disabled where applicable
- automation state becomes `HANDOFF_REQUIRED`
- timeline records provider handoff
- memory refresh runs

### Routing handoff

Routing can also place a lead into handoff state after qualification, call result, or other app-owned decision.

This is correct because handoff is app-owned operational state, not only a chatbot phrase.

## 7. Target Handoff Contract

Handoff should always mean:

- AI must not send another automatic WhatsApp reply.
- A human owner must be able to see the lead.
- The reason must be visible.
- The next action must be clear.
- Memory must be refreshed.
- Routing and call decisions must respect the handoff.
- Manual reply becomes available.

Handoff should store:

- source
- reason
- note
- timestamp
- actor, if human
- trace ID, if AI
- provider event ID, if external
- previous mode
- new mode
- whether reply is required
- assigned consultant, if any

Target handoff reasons:

- customer requested human
- low AI confidence
- compliance risk
- high value lead
- unsupported request
- delivery failure
- template not approved
- consultant required
- call outcome requires human
- manual takeover
- unknown

## 8. Manual Reply Contract

Manual reply is allowed only when AI mode is off.

Current behavior:

- the API rejects manual send if AI is still enabled
- text is limited
- media can be attached through multipart form data
- media files are validated
- media files are saved
- if WhatsApp credentials exist, the app sends through Meta
- if WhatsApp credentials do not exist, the app records the reply locally
- the app stores assistant messages
- the app creates outbound message records
- the app updates automation state
- the app cancels routing jobs
- the app refreshes memory
- the app audits the manual message

This is strong.

### Target behavior

Manual reply should show:

- human sender
- message body
- attachments
- WhatsApp send state
- external message ID
- recorded-only state when Meta is unavailable
- delivery state from later callbacks
- whether memory has been refreshed
- whether the lead still requires reply

Manual reply should support:

- text
- image
- video
- audio
- document
- caption
- multiple attachments within safe limits

Manual reply should not:

- silently re-enable AI
- trigger an immediate Priya reply
- hide provider send failure
- create two outbound records for the same provider message

## 9. Media Reply Contract

Media reply is part of human handoff and asset sending.

Current human media flow:

1. User attaches files.
2. App validates file count and file type/size.
3. App saves media to the conversation media store.
4. If WhatsApp can send, the app sends the media URL through Meta.
5. The app stores a message with media metadata.
6. The app stores an outbound message record.
7. For audio with caption, the app sends a separate text caption.

Target:

- all media sends should show provider status
- all media should have safe public URLs
- all media should be workspace-scoped
- all media should appear in lead timeline or conversation metadata
- media failures should be recoverable

## 10. Lead Status Contract

Lead status can be changed by:

- Priya advisory signal, after app validation
- dashboard manual update
- consultant action
- voice call outcome
- booking event
- routing decision
- CRM sync should not be the source of status

Current dashboard lead update can change:

- name
- email
- company
- status
- tags
- score
- assigned consultant

When status changes:

- timeline records status update
- routing is evaluated
- memory may refresh

Target:

Every durable status change should show:

- previous status
- next status
- source
- actor
- reason
- accepted or rejected AI signal
- related trace or event

Priya may suggest `statusSignal`.

The app decides durable status.

## 11. Lead Score Contract

Current score can be influenced by older qualification adapter behavior and manual update.

Target:

Lead score should be app-normalized.

Priya may produce `scoreSignal`, but the app should compute durable score from:

- collected data
- engagement
- intent
- budget fit
- timeline
- booking interest
- call result
- consultant outcome
- negative signals

Score changes should be visible in timeline when meaningful.

## 12. Timeline Contract

The lead timeline should be the narrative of what happened.

Current code already records timeline events for:

- inbound WhatsApp messages
- AI queueing
- handoff changes
- status changes
- outbound messages
- bookings
- calls
- consultant assignment
- automation state changes

Target timeline must include:

- provider event received
- message stored
- AI job queued
- AI job started
- Priya reply finalized
- tools used
- WhatsApp send attempted
- WhatsApp send succeeded or failed
- delivery status update
- handoff requested
- manual reply sent
- lead status accepted
- score changed
- routing decision
- consultant assigned
- call scheduled
- call completed
- booking created or changed
- CRM sync attempted

Timeline should be available from Lead Detail and should link to the trace when AI is involved.

## 13. Priya Decision Visibility

The current conversation and lead pages do not yet show the full Priya decision package in the main flow.

Target:

Conversation Detail and Lead Detail should show:

- latest inbound message
- memory loaded
- knowledge used
- asset used
- tools called
- Priya reply
- collected data
- lead summary
- score signal
- status signal
- confidence
- handoff signal
- app validation result
- WhatsApp send result
- trace link

This should be near the conversation, not hidden only in AI Traces.

## 14. Stale Message Protection

Current WhatsApp agent checks whether the inbound message is stale before processing.

The webhook also supersedes older pending inbound jobs for the same lead.

This is important.

Target:

If a newer inbound message arrives before an older AI job runs:

- older job should not send a reply
- trace should mark skipped
- timeline should not imply a reply was sent
- the newest message should own the next Priya turn

This prevents late, wrong replies.

## 15. Non-Text Message Contract

Current webhook normalizes inbound WhatsApp messages and decides whether a message should dispatch to AI.

Non-text messages are stored with metadata.

If AI should not process the non-text message, the app refreshes memory and does not queue Priya.

Target:

Non-text messages should be handled as:

- store the message
- identify type
- show in conversation
- decide if AI can understand it
- if not understandable, ask user for text summary or hand off
- never pretend the content was understood

Audio transcription is currently not part of the normal WhatsApp AI flow.

## 16. Current Strengths

The current app already has:

- workspace-scoped lead identity
- conversation records
- message records
- outbound message records
- provider event dedupe
- webhook signature verification
- read receipt and typing indicator attempt
- queue-first AI handling
- trace creation before AI work
- stale inbound protection
- manual handoff
- Priya handoff tool
- manual reply lock when AI is active
- manual media reply
- delivery callback updates
- timeline events
- memory refresh
- routing cancellation during handoff
- audit logs for human handoff and manual reply

This is not a toy flow.

## 17. Current Gaps

1. Handoff reason is not yet rich enough in the UI.

2. Conversation Detail does not yet show the latest Priya decision package inline.

3. Lead Detail does not yet show app-accepted versus Priya-suggested state cleanly.

4. Manual reply delivery failure needs clearer recovery actions.

5. Delivery state is recorded, but the dashboard does not yet use it as a first-class operational queue.

6. Non-text message handling is safe but not yet a polished user experience.

7. Consultant ownership is visible in some places but not consistently tied to handoff queues.

8. Handoff can be triggered from several sources, but the dashboard needs one normalized explanation.

9. Timeline exists but is not yet the main visible audit trail on every lead.

10. The older WhatsApp tool-agent source still exists outside the normal runtime and should not be presented as the active conversation contract.

## 18. Target Page Behavior

### Inbox list

Must show:

- AI active or human mode
- assigned consultant
- latest message
- unread or reply needed state
- handoff reason
- delivery failure state
- latest trace status

### Conversation detail

Must show:

- chat messages
- media
- manual reply box
- AI mode toggle
- Priya decision panel
- lead snapshot
- call and booking context
- latest delivery state
- timeline shortcut

### Lead detail

Must show:

- canonical lead state
- Priya decision package
- conversations
- calls
- bookings
- consultant assignment
- timeline
- CRM sync
- recovery actions

### My Leads

Must show:

- handoff queue
- assigned lead queue
- Priya brief
- next best action
- latest WhatsApp state
- booking and call context

## 19. Rules That Must Not Be Broken

Do not allow two active reply owners.

Do not let Priya send when human mode is active.

Do not let humans manually send while AI mode is active.

Do not let provider callbacks become the source of business truth.

Do not hide failed provider sends.

Do not let stale AI jobs send old replies.

Do not treat raw AI score/status as durable truth.

Do not let handoff be only a label. It must change behavior.

## 20. Source Areas Checked

This document is based on source inspection of:

- WhatsApp webhook route
- conversation list API
- conversation detail API
- lead detail API
- conversation helper
- Priya WhatsApp tools
- lead memory and timeline service
- WhatsApp agent service
- conversation dashboard pages
- lead detail dashboard page
- lead routing references
- outbound message handling references

## 21. Next Document

The next document should be:

`05-whatsapp-agent-contract.md`

It should define:

- exactly what Priya owns
- exactly what the app owns
- Priya output fields
- live tools
- tool rules
- memory injection
- prompt layers
- finalizer rule
- validation rule
- trace expectations
- what old tool-agent language must be removed

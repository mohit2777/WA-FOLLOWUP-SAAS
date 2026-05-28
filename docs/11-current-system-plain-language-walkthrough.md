# WA-FOLLOWUP-SAAS Current System Walkthrough

Date reviewed: 2026-05-26

Update note, 2026-05-28:

- This walkthrough predates the worker cutover. Active code no longer uses Inngest; queued work dispatches to `/api/automation/worker`, while cron is scheduled/recovery only.
- Active WhatsApp chatbot sends now claim an outbound dedupe record before calling Meta to stop duplicate replies from retried jobs.
- Later on 2026-05-28, the live WhatsApp webhook path changed again: webhook-created WhatsApp AI jobs now use after-response scheduling only to request a separate deferred `/api/automation/worker` invocation. Priya does not run inside the webhook function's remaining timeout budget.

This document explains what `D:\Follow up system\WA-FOLLOWUP-SAAS` currently does in plain system architecture language. It avoids explaining syntax. Instead it follows the real business flow: an outside event arrives, the system decides whether to store it, queue it, reply through Meta, call through Vapi or Bolna, assign a consultant, book a meeting, or stop automation.

This is a current-state document. It is not a target design. The repo also contains `docs/v2/`, which says the current runtime should eventually be rebuilt into a simpler self-hosted system.

## 1. What This System Is

`WA-FOLLOWUP-SAAS` is a multi-tenant lead-conversion SaaS.

The intended customer is a business workspace. Each workspace has its own leads, WhatsApp number, AI settings, calling settings, consultants, knowledge base, templates, bookings, and automation state.

At a high level, the system does this:

1. A lead enters through WhatsApp, a form/API intake, manual dashboard action, or AI voice provider callback.
2. The system identifies the correct workspace.
3. The system stores the lead, message, provider event, and timeline history.
4. The system decides whether automation should run or stop.
5. The system queues work instead of doing all heavy work inside the public webhook.
6. A worker path processes the queued work.
7. Priya, the AI advisor, replies on WhatsApp or prepares a voice-call context.
8. Deterministic routing decides whether to wait, send follow-up, trigger AI call, assign consultant, book, or hand off to a human.
9. Dashboard APIs expose leads, conversations, bookings, traces, provider events, and automation health.

The main runtime surfaces are:

- Dashboard web app
- Workspace authentication and membership
- WhatsApp webhook intake
- WhatsApp outbound sending through Meta
- Database-owned automation queue
- Inngest worker path and cron fallback
- Priya WhatsApp advisor
- Lead routing and handoff rules
- AI voice calling through Vapi or Bolna
- Voice provider webhooks and voice tool endpoints
- Knowledge base over text/CSV
- Business assets for WhatsApp images
- Booking and calendar connection
- CRM sync hooks
- Admin/customer management surfaces

## 2. Reality Check

This app is more advanced than a simple demo. It has real workspace separation, real database persistence, WhatsApp webhook verification, provider-event dedupe, queued automation jobs, retry/dead-letter behavior, lead timeline, consultant assignment, booking, voice callbacks, and dashboard health.

It is also heavy and complicated. The codebase has accumulated many paths: Vercel serverless routes, Inngest, cron fallback, local worker script, direct Priya mode, tool-agent mode, sequences, deterministic routing, Vapi, Bolna, Supabase storage, NextAuth, Prisma, Stripe, admin portal, and v2 rebuild docs.

The most important current weakness is not that "nothing works." The weakness is that too much important business behavior is spread across many places. That makes production debugging and long-running automation harder than it should be.

## 3. Ownership Model

Everything important is owned by a workspace.

When a user logs in, the app resolves their active workspace. Most dashboard-facing requests are allowed only if the user is a member of that workspace. The active workspace is tracked through the authenticated session and workspace selection.

The workspace owns:

- Leads
- Conversations
- Messages
- WhatsApp configuration
- AI configuration
- Calling configuration
- Consultants
- Bookings
- Knowledge base
- Business assets
- Templates
- Sequences
- Automation jobs
- Provider events
- Agent traces
- CRM configuration
- Subscription and usage data

This is good. It means the product is designed as SaaS, not a single-client script.

The risk is that public integration endpoints cannot rely on browser login. They must prove ownership through provider signatures, shared secrets, phone-number mapping, or event metadata. The WhatsApp and voice webhook paths mostly do that, but every public route must continue to be treated as security-sensitive.

## 4. Authentication And Access

The app has two main access styles.

### Dashboard users

A user signs in through the app. The app checks email/login ID and password. It then resolves what workspace the user belongs to.

Dashboard APIs use this identity to return only that workspace's leads, bookings, conversations, settings, and stats.

### Public integration calls

External systems do not have a browser session.

These include:

- Meta WhatsApp webhook
- Vapi webhook
- Bolna webhook
- Inngest execution endpoint
- Cron endpoint
- Vapi/Bolna tool endpoints
- Public media routes
- Lead intake through API key

These routes are intentionally allowed through the main login middleware. They must protect themselves with provider signatures, shared secrets, API keys, or public tokens.

Current behavior:

- WhatsApp webhook verifies Meta challenge tokens and checks per-phone webhook signatures.
- Vapi webhook checks `VAPI_SERVER_SECRET`.
- Bolna webhook checks Bolna or shared AI-calling secrets.
- Cron requires `CRON_SECRET`.
- Inngest is public to middleware but signed by Inngest when configured.
- Lead API intake can use workspace API keys.

Risk:

- Because these routes bypass normal login, a missing secret or permissive non-production flag can become dangerous in production.
- The app has guards, but configuration must be correct.

## 5. Middleware Gate

Before a request reaches most app areas, middleware decides whether it is public or protected.

Public areas include:

- Landing/admin login basics
- Invite routes
- Webhooks
- Cron
- Inngest
- AI-calling tools
- Public asset/media routes

Protected areas require login.

Admin areas require super-admin identity.

What this means operationally:

- The dashboard is behind login.
- External automation endpoints can receive provider calls.
- Security depends on each public integration route validating its own secret/signature.

## 6. Database Role

The database is the source of truth.

The app does not treat WhatsApp, Vapi, Bolna, or Inngest as the source of truth. Those providers send events, but the app stores its own version of:

- Lead state
- Message state
- Outbound delivery state
- Automation state
- Provider events
- Retry status
- Call results
- Booking state
- Consultant assignment
- Timeline history

This is the right production direction. It means the business can inspect what happened even if an external provider retries, times out, or sends duplicate events.

## 7. Main Data Objects In Business Language

### Workspace

The customer account. Every major record belongs to one workspace.

### Workspace member

A user who can access that workspace.

### Lead

The person being converted. A lead has phone number, name, email, status, score, metadata, tags, consultant assignment, and real-estate qualification data.

### Conversation

The active channel thread, usually WhatsApp. It can be AI-enabled or switched to human mode.

### Message

Stored inbound and outbound chat messages.

### Outbound message

A send attempt from the app to WhatsApp. This tracks provider message ID, delivery status, template/free-text mode, and content preview.

### Provider event

A raw event received from Meta, Vapi, or Bolna. It is deduped and marked processed or failed.

### Automation job

A durable work item in the database. Examples: process inbound WhatsApp, advance sequence, send WhatsApp follow-up, trigger AI call, process call result, apply lead routing.

### Agent turn trace

A record of an AI turn. It shows whether Priya was queued, running, succeeded, failed, superseded, or fell back.

### Lead automation state

The current automation posture for a lead. Examples: active, waiting for reply, waiting for call result, handoff required, stopped, completed.

### Lead timeline event

A human-readable audit trail: message received, call started, call completed, booking created, lead status changed, handoff changed, note added.

### Knowledge document and chunks

Workspace knowledge uploaded as text, TXT, or CSV, then split into searchable chunks. Current runtime uses keyword/text search, not embeddings.

### Business asset

Workspace media asset, especially images that Priya can send on WhatsApp.

### Sequence and enrollment

A configured follow-up journey and a lead's position inside that journey.

### Call log

The app's record of an AI voice call, regardless of whether Vapi or Bolna provided it.

### Booking

A scheduled appointment, optionally connected to calendar provider output.

## 8. WhatsApp Webhook Flow

This is the most important production path.

### Verification request from Meta

Meta sends a verification request when setting up the webhook.

The app:

1. Receives the verification challenge.
2. Checks the provided token.
3. Accepts either the global verify token or a token stored on a workspace WhatsApp configuration.
4. If the token matches, returns Meta's challenge.
5. If the token does not match, rejects the setup.

This part is designed to support multiple workspaces because each workspace can have its own WhatsApp verification token.

### Incoming POST from Meta

Meta sends a WhatsApp event.

The app:

1. Rate-limits the webhook call.
2. Reads the raw body so signature verification can be performed correctly.
3. Checks that the event is for a WhatsApp business account.
4. Extracts messages and delivery/status updates.
5. Groups work by Meta phone number ID.
6. Finds the active workspace WhatsApp configuration for that phone number.
7. Verifies the Meta signature using the workspace's webhook secret.
8. Rejects that phone number's events if the signature is missing or invalid.

This is important: the phone number ID maps the external Meta event to an internal workspace.

## 9. WhatsApp Status Callback Flow

When Meta sends delivery status updates, the app:

1. Records the provider event.
2. Finds the matching outbound message by provider message ID.
3. Updates local delivery status.
4. Marks the provider event processed.
5. If processing fails, marks the event failed.

This gives the dashboard and automation system a local view of whether outbound WhatsApp messages were sent, delivered, read, or failed.

## 10. WhatsApp Inbound Message Flow

When a lead sends a WhatsApp message, the app follows this plan.

### Step 1: Acknowledge and normalize

The app:

1. Reads the sender phone number, display name, message ID, timestamp, and message content.
2. Tries to mark the inbound message as read.
3. Tries to turn on Meta typing indicator.
4. Normalizes the message into a business shape.

The normalizer understands:

- Text
- Image captions and metadata
- Video captions and metadata
- Document captions and metadata
- Audio metadata
- Location
- Contacts
- Interactive replies
- Buttons
- Stickers and reactions

Realistic limitation:

- The app does not actually understand image pixels, listen to audio, or read document contents at this intake point.
- For media, it mostly works with captions and metadata.
- Stickers/reactions are not sent to Priya as normal lead text.

### Step 2: Store lead and conversation

The app:

1. Finds or creates the lead using workspace ID and WhatsApp phone.
2. Finds or creates the active WhatsApp conversation.
3. Saves the inbound message unless that WhatsApp message ID was already stored.
4. Records a timeline event.
5. Cancels any active sequence because the lead replied.
6. Updates automation state to active or handoff-related depending on context.

This means duplicate Meta retries should not create duplicate messages.

### Step 3: Decide whether AI should run

The app checks:

- Is conversation AI enabled?
- Is the inbound message type dispatchable?
- Is the message not a duplicate?
- Is this lead in a state where automation should continue?

If yes, the app creates a queued AI turn trace and creates a database automation job.

If no, the app stores the event and may refresh memory, but does not generate a reply.

### Step 4: Queue the job

The app creates an automation job:

- Type: process inbound message
- Lead: this lead
- Workspace: this workspace
- Provider event: this Meta event
- Dedupe key: tied to the WhatsApp message ID
- Retry budget: multiple attempts

Then it supersedes older pending inbound jobs for the same lead, so stale messages do not reply after newer messages.

### Step 5: Dispatch worker

The app tries to wake the worker path.

Current dispatch modes:

- Inngest mode: send an Inngest event.
- Cron fallback: call the internal cron endpoint with `CRON_SECRET`.
- Local/worker mode: there is a script path for automation worker processing.

If the system cannot dispatch because required secrets are missing, the webhook can return an error instead of silently dropping work.

This is production-minded. It is better to fail visibly than accept a lead message and never process it.

## 11. Automation Queue

The automation queue is database-owned.

An automation job can be:

- Pending
- Leased
- Cancelled
- Succeeded
- Failed
- Dead-lettered

The queue exists because WhatsApp and voice providers expect webhooks to respond quickly. Heavy AI work, retries, call result processing, and follow-ups should not depend on one webhook request staying alive.

### Job creation

When the app creates a job, it can include:

- Workspace
- Lead
- Job type
- Payload
- Priority
- Due time
- Dedupe key
- Provider event link

If the same dedupe key already exists, the app reuses the existing job instead of creating duplicate work.

### Leasing

Before processing a job, the system leases it.

Leasing means:

1. The job is claimed by one worker.
2. Other workers should not process it at the same time.
3. If the worker dies, the lease eventually expires.
4. Expired leases can be recovered and retried.

The system also tries to avoid processing multiple active jobs for the same lead at the same time. That prevents duplicate or out-of-order replies.

### Retry and dead-letter

If a job fails:

1. Attempts are counted.
2. The job is scheduled again after a delay.
3. If attempts run out, the job moves to dead letter.
4. Related provider event can be marked failed.
5. A timeline note can be recorded.

This is a real retry system, not just a best-effort webhook handler.

## 12. Worker Paths

There are several ways jobs get processed.

### Inngest job execution

Inngest receives `leadflow/automation.job.queued`.

The app:

1. Leases that specific job.
2. Processes it.
3. Uses lead-level concurrency so one lead does not get parallel conflicting turns.
4. Keeps job execution bounded.

### Inngest sweep

A scheduled Inngest function wakes every minute by default.

It:

1. Recovers expired leases.
2. Finds due jobs.
3. Leases a batch.
4. Processes the batch.

### Cron fallback

The cron endpoint can process due jobs and sequence steps if called with the correct secret.

It exists for fallback and scheduled work.

### Local worker

The package has a worker script for automation processing outside Vercel. This is closer to the v2 direction, but the current app still supports multiple worker routes.

Risk:

- Multiple worker mechanisms increase operational complexity.
- Production must be very clear about which worker path is authoritative.

## 13. Automation Job Types

The queue can process these business actions.

### Process inbound WhatsApp message

Priya handles the lead's latest message and may send a WhatsApp reply.

### Advance sequence

A follow-up sequence moves to its next step.

### Start AI call

The app checks whether the lead still qualifies for a scheduled call, then asks Vapi or Bolna to start the call.

### Apply lead routing

The deterministic routing engine decides the next operational action: wait, follow up, call, assign consultant, hand off, stop, or complete.

### Process Vapi result

A Vapi webhook event is converted into app-owned call status, summary, lead state, booking, memory, and routing updates.

### Process AI call result

A provider-neutral voice call result is processed. Bolna currently uses this path.

### Attempt booking

The app attempts to create a booking from captured details.

### Sync template status

The app checks WhatsApp template status.

### Send WhatsApp message

The app sends a deterministic WhatsApp follow-up.

### CRM sync

The app syncs lead state to configured CRM.

### Reconcile jobs

Some reconciliation job types currently exist as placeholders/no-ops. They are visible in the system shape but are not full business workflows yet.

## 14. Priya WhatsApp Runtime

Priya is the WhatsApp lead-conversion advisor.

When a queued inbound WhatsApp job runs, the app enters Priya's message handler.

The handler does this:

1. Checks whether this inbound message is stale.
2. Loads workspace AI settings.
3. Loads workspace WhatsApp settings.
4. Loads workspace business profile and agent architecture.
5. Checks whether WhatsApp qualification is enabled.
6. Builds context from recent chat, lead profile, call outcomes, lead memory, interaction memory, business assets, temporal context, and knowledge search when needed.
7. Decides whether this message can be answered deterministically.
8. If not deterministic, prepares Priya's AI prompt and runtime settings.
9. Runs either direct advisor mode or tool-agent mode.
10. Cleans any internal structured data out of the lead-facing reply.
11. Stores qualification state and lead updates.
12. Sends the WhatsApp reply through Meta.
13. Stores the outbound message and assistant message.
14. Updates automation state.
15. Runs deterministic routing after the reply with a small time budget.
16. Refreshes memory and marks trace success in best-effort post-reply work.

## 15. Direct Priya Mode

Normal WhatsApp qualification turns use direct advisor mode.

That means:

1. Priya receives a compact business prompt and context.
2. Priya returns a lead-facing message plus internal qualification structure.
3. The app stores the internal structure.
4. The app sends only the lead-facing message to WhatsApp.

The important production rule is that internal JSON must never be sent to the lead. The current app has explicit cleanup/guard behavior for this.

The stored qualification structure includes real-estate intent, summary, data points, missing data points, asked-for fields, consultant next action, and whether Priya thinks a call should be triggered.

## 16. Deterministic WhatsApp Fast Paths

Not every message needs a full AI run.

The app has deterministic paths for cases like:

- Repeated greeting
- Short affirmative reply
- Asset confirmation
- Memory recall type messages
- Certain missing-info turns

These paths are important because they reduce latency and avoid expensive or risky AI decisions when the next step is obvious.

Risk:

- More deterministic paths improve speed but add branching. They must be kept visible and tested.

## 17. Tool-Agent WhatsApp Mode

The app still has a tool-agent path for turns that need side effects or richer tool usage.

In this mode, Priya can call app-owned tools such as:

- Reply to lead
- Finalize turn
- Memory or context operations
- Booking or handoff related operations depending on available tools

Current decision history says normal WhatsApp turns should prefer direct advisor mode. Tool-agent fallback should not automatically start when direct mode times out, because that creates slow duplicate behavior.

This is a good reliability decision.

## 18. WhatsApp Reply Send Path

When Priya has a reply, the app:

1. Chooses text or business asset send.
2. Sends through the active workspace WhatsApp configuration.
3. Receives a Meta message ID.
4. Creates an outbound message record.
5. Creates an assistant message in the conversation.
6. Updates conversation timestamp.
7. Updates automation state, usually waiting for reply or active.

If WhatsApp send succeeds but a later memory/routing/tracing step fails, the app is supposed to log the later failure instead of retrying the whole job and sending a duplicate reply.

This matters because a lead should not receive duplicate fallback messages because an internal post-send update failed.

## 19. Lead Routing Engine

The deterministic routing engine is one of the core business brains.

It runs after:

- Lead intake
- WhatsApp reply
- Manual lead status change
- AI call completed
- AI call finalized
- Human handoff
- Voice tool status update

It reads:

- Lead status and score
- Lead metadata
- Priya's real-estate qualification JSON
- Latest inbound message
- Conversation AI state
- Automation state
- Active bookings
- Call logs
- Consultant assignment

Then it decides next action.

### Terminal states

If the lead is booked, converted, lost, not interested, or otherwise terminal, automation stops or completes.

### Human handoff

If the conversation is in human mode or a handoff reason exists, automation pauses and consultant/operator attention is required.

### Qualified enough

If the lead has enough qualification data, the app can assign a consultant and move to handoff-required.

### No-reply WhatsApp follow-up

If Priya asked for missing data and the lead does not respond, the app can schedule a deterministic WhatsApp follow-up after a delay.

### AI call trigger

If Priya's structured output says a call should happen, or if form lead routing says a call is appropriate, the app can schedule an AI call after a delay.

### Call result

After a voice call, routing decides whether to stop, retry, book, assign consultant, or keep follow-up active.

Important guard:

- Scheduled AI calls are rechecked before they start. If the lead replied, got booked, entered handoff, exceeded attempts, or Priya disallowed the call, the scheduled call is skipped.

## 20. Form And API Lead Intake

Leads can enter without WhatsApp inbound messages.

The intake flow:

1. Validate phone number.
2. Normalize tags, status, score, metadata, and real-estate profile.
3. Find existing lead by workspace and phone.
4. Create or update the lead.
5. Record timeline event.
6. Mark automation active.
7. Optionally assign a consultant.
8. Optionally send initial WhatsApp template.
9. Optionally run deterministic routing.

Important WhatsApp rule:

- A fresh form lead is outside the WhatsApp 24-hour customer-service window.
- If the app sends initial outreach, it requires an approved template name.
- If the initial template send fails, the lead remains created but automation moves toward handoff/failure handling.

This is correct Meta behavior.

## 21. Sequence System

Sequences are follow-up journeys.

A sequence can include:

- Trigger
- Wait
- Send message
- Scheduled message
- AI call
- End

Flow:

1. A lead enrolls in a default sequence when applicable.
2. The sequence starts at the trigger.
3. The app follows the first connected step.
4. Wait steps store a future execution time.
5. Scheduled message steps store a future execution time.
6. Send-message steps check WhatsApp rules.
7. AI-call steps trigger voice calling.
8. End marks the enrollment completed.

Send-message behavior:

1. Check WhatsApp configuration.
2. Check workspace architecture settings.
3. Check whether lead is inside the 24-hour WhatsApp window.
4. If outside the window, require approved template unless settings allow otherwise.
5. If a template is pending, recheck status later.
6. If approved, send template or template-as-free-text depending on window.
7. If inside the window and allowed, generate or use free text.
8. Optionally send business asset.
9. Store outbound message and assistant message.
10. Mark waiting for reply.

Known limitation:

- Sequence flow is effectively first-edge/linear. Advanced branching is not the strongest part of the current backend.

## 22. AI Calling

The app supports provider-neutral AI calling with Vapi and Bolna.

The business intent is:

1. Lead qualifies or needs callback.
2. The app checks whether calling is allowed.
3. The app assigns a consultant if needed.
4. The app builds the full lead context.
5. The app prepares provider-specific call instructions.
6. The app asks Vapi or Bolna to start the call.
7. The app stores a call log.
8. The app marks automation waiting for call result.
9. Provider webhooks later update the call result.

### Vapi start path

The app:

1. Checks Vapi configuration.
2. Requires API key and phone number.
3. Uses saved assistant ID if available.
4. Can provision/update a Vapi assistant if app-managed mode is enabled.
5. Sends the outbound call request to Vapi.
6. Stores provider call ID in app-owned call log.

### Bolna start path

The app:

1. Checks Bolna API key.
2. Checks Bolna agent ID.
3. Checks outbound phone number.
4. Sends the outbound call request to Bolna.
5. Supplies user data and the app's tool contract.
6. Stores provider call ID in app-owned call log.

Realistic dependency:

- Provider credentials, phone numbers, assistant/agent settings, app URL, and secrets must be correctly configured. Without those, the code path exists but calls will not work in production.

## 23. Voice Tool Contract

Voice agents can call back into the app for controlled actions.

Tools include:

- Look up interaction memory
- Look up knowledge base
- Book customer appointment
- Request human handoff
- Update lead status
- Finalize AI call outcome

The app verifies the tool call secret, checks the lead belongs to the workspace, then performs the action.

This is a strong pattern because the voice provider is not trusted to directly mutate arbitrary data. It must go through app-owned routes.

## 24. Vapi Webhook Flow

When Vapi sends a webhook:

1. The app rate-limits the request.
2. It checks `VAPI_SERVER_SECRET`.
3. It ignores missing call IDs.
4. It ignores partial transcript messages.
5. It builds a unique event ID.
6. It extracts workspace and lead from call metadata.
7. It stores a provider event.
8. It ignores duplicate events.
9. It queues a Vapi-result automation job.

Later, the worker:

1. Finds the call log.
2. Stores transcript fragments or final transcript.
3. Updates call status.
4. Stores recording URL and duration.
5. Stores Vapi analysis when available.
6. Derives lead outcome.
7. Updates lead status if appropriate.
8. Creates booking if the call outcome says booked.
9. Refreshes memory.
10. Runs deterministic routing again.

## 25. Bolna Webhook Flow

When Bolna sends a webhook:

1. The app rate-limits the request.
2. It checks Bolna or shared AI-calling secret.
3. It extracts provider call ID.
4. It extracts workspace and lead from metadata/user data.
5. It stores a provider event.
6. It ignores duplicate events.
7. It queues a provider-neutral AI-call-result job.

Later, the worker:

1. Finds the call log.
2. Maps Bolna status into app call status.
3. Stores transcript, summary, recording, duration, and extracted data.
4. If final, records call completed.
5. Derives outcome.
6. Updates lead status.
7. Updates automation state.
8. Creates booking if outcome is booked.
9. Refreshes memory.
10. Runs deterministic routing.

## 26. Booking Flow

A booking can come from WhatsApp, Vapi, Bolna, or manual action.

The booking system:

1. Checks whether a future confirmed booking already exists.
2. Finds the lead.
3. Assigns consultant if missing.
4. Checks active calendar configuration.
5. If calendar is configured, asks the calendar provider for slots.
6. If calendar is not configured, creates a local fallback slot.
7. Creates the calendar event if possible.
8. Stores booking in the app database.
9. Updates lead status to booked.
10. Records timeline events.
11. Completes active sequences.
12. Cancels deterministic routing jobs.
13. Triggers CRM sync.
14. Refreshes memory.

Realistic limitation:

- If no real calendar is configured, the app can still create a local booking record. That is useful for demos and fallback, but operational teams must know whether a real calendar event was created.

## 27. Knowledge Base

The app supports workspace knowledge.

Current supported sources:

- Manual text
- TXT files
- CSV files

Current removed/unsupported path:

- PDF upload and embeddings are intentionally removed.

Processing flow:

1. Workspace uploads or creates a knowledge document.
2. The document is marked processing.
3. The app reads content from inline text or storage.
4. The app splits it into searchable chunks.
5. The document becomes ready.
6. Priya and voice tools search the chunks using deterministic text/keyword search.

This is intentionally simpler than vector search. It fits small real-estate knowledge sets and reduces latency/operational complexity.

Limitation:

- This will not behave like semantic search over huge messy document libraries.
- It is best for labeled, clean, small-to-medium text/CSV knowledge.

## 28. Business Assets

The system can store business assets, especially images.

Priya can select or send a relevant image when the business asset logic chooses one.

The app:

1. Lists active workspace image assets.
2. Includes them in Priya context when enabled.
3. Sends selected asset through WhatsApp.
4. Records the outbound media action.

Limitation:

- The runtime primarily handles image assets for WhatsApp context. It is not a full digital asset management system.

## 29. Dashboard Surface

The dashboard APIs provide:

- Lead list
- Lead detail
- Conversation detail
- Message sending/manual interaction
- Bookings
- Consultants
- Sequences
- Templates
- Knowledge base
- Assets
- Settings
- API keys
- Dashboard stats
- AI traces
- Automation health
- Provider event health
- Audit logs
- Admin customer config

The dashboard is not just decoration. It reads real state from the database.

Current useful visibility:

- Recent leads
- Recent bookings
- Automation job status counts
- Agent trace status
- Provider event state
- Lead timelines
- Conversations and messages

Current gap:

- It is not yet the clean v2-style "operator control room" described in the rebuild docs. It has health data, but the operational recovery experience can be improved.

## 30. Admin And Customer Management

The system has admin surfaces for customer/workspace management.

Admin can inspect or configure customers, members, workspace config, system health, metrics, and expenditure.

Admin access is separate from normal workspace membership and requires super-admin authorization.

This matters because multi-tenant SaaS operations need owner/operator visibility beyond a single customer workspace.

## 31. Settings And Integrations

Workspace settings can manage:

- WhatsApp configuration
- AI provider configuration
- Calling provider configuration
- Calendar configuration
- Business profile
- Agent architecture flags
- CRM configuration
- Templates and metadata integrations

Realistic limitation:

- Settings are powerful, but they create many combinations. A workspace can be "configured" in one area and still broken in another if required secrets, templates, phone IDs, app URL, or provider-side settings are missing.

## 32. WhatsApp Template Rules

The app understands a critical Meta rule:

- Inside the 24-hour customer-service window, free text can be sent.
- Outside the window, approved templates are required.

The system enforces this in lead intake, sequences, and deterministic follow-ups.

If a template is missing or not approved, automation can stop or hand off rather than illegally sending free text.

## 33. Consultant Handoff

The system supports consultant assignment and human handoff.

Handoff can happen when:

- Lead is qualified enough.
- Lead requests a human.
- AI confidence is low.
- Compliance risk appears.
- Conversation AI is disabled.
- Voice tool requests handoff.
- Deterministic routing decides human attention is needed.

When handoff happens, the app can:

1. Assign consultant.
2. Turn off AI conversation mode.
3. Mark automation state handoff required.
4. Cancel pending deterministic routing.
5. Add timeline event.
6. Keep dashboard visibility.

This is one of the strongest production parts of the current design.

## 34. CRM Sync

The app has CRM configuration and sync logs.

CRM sync can be triggered after important events such as booking.

Realistic status:

- The architecture exists and some triggers call CRM sync.
- Whether it works for a given customer depends on CRM configuration and connector completeness.

## 35. Stripe And Billing

The app includes subscription and billing surfaces.

There are Stripe checkout, portal, webhook, subscription, and usage objects.

Realistic status:

- Billing structure exists.
- This walkthrough did not validate live Stripe configuration or webhook behavior.

## 36. Testing And Simulation

The app includes a test/simulate API and test scripts.

There are tests around:

- WhatsApp/Priya behavior
- Queue policy
- Prompt contract
- JSON stripping
- Direct advisor behavior
- Automation behaviors from previous changelog entries

Realistic limitation:

- Passing tests do not guarantee live provider setup. WhatsApp, Vapi, Bolna, calendar, Inngest, and cron all depend on external configuration.

## 37. What Is Working Realistically

Based on the current code and project context, these are real working capabilities if environment and provider credentials are configured correctly:

- Multi-workspace data model
- Login and workspace-scoped dashboard access
- Admin-only areas
- WhatsApp webhook verification
- WhatsApp inbound storage
- WhatsApp outbound text/template/media send paths
- Provider event recording and dedupe
- Database automation jobs
- Inngest job processing path
- Cron fallback processing path
- Lease recovery and retry/dead-letter behavior
- Priya direct WhatsApp qualification
- Internal JSON stripping before WhatsApp send
- Lead memory and interaction-memory context
- Keyword/TXT/CSV knowledge search
- Business asset catalog for WhatsApp
- Deterministic lead routing
- No-reply follow-up scheduling
- AI call scheduling guards
- Vapi outbound call creation
- Bolna outbound call creation
- Vapi and Bolna callback processing
- Voice tools for memory, knowledge, booking, handoff, lead status, and call finalization
- Booking creation with real calendar or local fallback
- Consultant assignment and handoff state
- Lead timeline
- Dashboard health stats for jobs/traces/events

## 38. What Is Partially Working Or Configuration-Dependent

These paths exist, but depend heavily on correct external setup:

- Meta WhatsApp delivery in production: needs phone number ID, access token, app secret/webhook secret, verify token, and approved templates.
- Inngest production processing: needs Inngest event key, signing key, app sync, and reachable `/api/inngest`.
- Cron fallback: needs `CRON_SECRET` and a scheduler or internal kick path.
- Vapi calls: need API key, phone number, assistant ID or app-managed assistant provisioning, public app URL, and server secret.
- Bolna calls: need API key, agent ID, outbound number, webhook/tool secrets, and tool configuration.
- Calendar bookings: need calendar configuration for real calendar events; otherwise local fallback bookings may be created.
- CRM sync: needs CRM config and active connector behavior.
- Stripe billing: needs live Stripe env and webhook configuration.
- Supabase storage/media: still required for asset/file storage paths, even though Supabase Auth is not the main auth path.

## 39. What Is Broken Or Risky

### Current runtime is too complex

The system has too many runtime paths for the same business goal:

- Vercel route
- Inngest
- Cron
- Local worker
- Direct Priya
- Tool-agent Priya
- Sequences
- Deterministic routing
- Voice tool callbacks

This is why the repo contains v2 rebuild docs. The current app can work, but it is harder to reason about and operate than the desired v2 design.

### Worker authority can be unclear

The app supports Inngest, cron fallback, and worker scripts. That flexibility is useful, but production needs one clearly owned processing path.

If dispatch configuration is wrong, WhatsApp messages can be stored but not processed fast enough.

### Vercel serverless time limits are still a design pressure

The app has added guards to avoid duplicate replies and long post-reply work, but slow AI turns can still collide with serverless time limits if too much work happens inside one job execution.

### Media understanding is limited

WhatsApp media messages are normalized, but the app does not deeply understand image/audio/document contents at intake. It mainly uses captions and metadata.

### Knowledge search is intentionally simple

TXT/CSV keyword search is fast and stable for small knowledge sets. It is not semantic search and will not handle large messy knowledge bases like an embedding system.

### Sequence branching is limited

The sequence system supports common follow-up steps, but backend execution mostly follows the first connected next step. It is not a mature visual workflow engine.

### Some reconciliation jobs are placeholders

Some job types exist in the queue vocabulary but are not full operational workflows.

### Dashboard health exists, but recovery UX is not enough

Operators can see job/trace/provider state, but the app does not yet have the clean v2 control-room experience for replaying, resolving, or manually recovering every stuck state.

### Public routes require disciplined secret management

Webhook/tool routes are intentionally public to middleware. A missing or permissive secret in production is high risk.

### Supabase is still present

The app uses Prisma/NextAuth for main app data/auth, but Supabase packages and storage/media paths still exist. Removing Supabase without tracing storage and media usage would break things.

## 40. End-To-End WhatsApp Plan In Plain Language

Here is the system's current WhatsApp plan from lead message to business outcome:

1. Meta sends a webhook.
2. App verifies the webhook belongs to a known workspace phone number.
3. App stores the raw provider event.
4. App stores or updates the lead.
5. App stores the inbound message.
6. App records timeline history.
7. App cancels old follow-up sequence because the lead replied.
8. App creates an automation job.
9. Worker leases the job.
10. Worker checks whether this job is stale.
11. Priya builds context from memory, messages, knowledge, assets, and lead profile.
12. Priya decides the next lead-facing message.
13. App strips internal state from the reply.
14. App sends the reply to Meta.
15. App records outbound message.
16. App updates automation state.
17. App runs deterministic routing.
18. Routing may schedule a no-reply WhatsApp follow-up.
19. Routing may schedule an AI voice call.
20. Routing may assign consultant and hand off.
21. Dashboard shows the updated lead, messages, timeline, job, and trace.

## 41. End-To-End Voice Call Plan In Plain Language

Here is the current voice plan:

1. Routing decides the lead should receive an AI call.
2. App waits until scheduled time.
3. Worker checks whether the call is still allowed.
4. App loads lead, workspace, conversation, memory, and prior context.
5. App chooses Vapi or Bolna based on workspace calling settings.
6. App sends the outbound call request to the provider.
7. App stores the provider call ID.
8. App marks automation waiting for call result.
9. Provider sends webhook events.
10. App verifies the webhook secret.
11. App stores and dedupes provider events.
12. App queues call result processing.
13. Worker updates call log and lead status.
14. If the call booked a meeting, app creates booking.
15. App refreshes memory.
16. App runs deterministic routing again.
17. Dashboard shows call outcome, lead status, booking, and timeline.

## 42. End-To-End Form Lead Plan In Plain Language

Here is the current form/API lead plan:

1. Form or API sends lead details.
2. App validates phone number.
3. App identifies workspace by session or API key.
4. App creates or updates lead.
5. App merges real-estate profile and metadata.
6. App records timeline.
7. App activates automation state.
8. App optionally sends initial WhatsApp template.
9. App optionally assigns consultant.
10. App runs deterministic routing.
11. Routing may schedule WhatsApp follow-up, AI call, or handoff.

## 43. Important Files By System Area

These are the main places where the behavior above lives.

### App access and workspace

- `src/middleware.ts`: decides public versus protected request paths.
- `src/lib/auth.ts`: login/session behavior.
- `src/lib/session.ts`: current user/session helpers.
- `src/lib/workspace.ts`: active workspace behavior.
- `src/lib/permissions.ts`: workspace permission checks.

### Database shape

- `prisma/schema.prisma`: full app-owned data model.

### WhatsApp intake and send

- `src/app/api/webhooks/whatsapp/route.ts`: Meta webhook intake.
- `src/lib/whatsapp.ts`: Meta Graph API client behavior.
- `src/lib/whatsapp-inbound.ts`: inbound WhatsApp message normalization.
- `src/lib/whatsapp-templates.ts`: template send/window behavior.

### Automation queue

- `src/lib/automation/jobs.ts`: job creation, leasing, retry, event recording.
- `src/lib/automation/runner.ts`: batch processing and fairness.
- `src/lib/automation/process.ts`: job-type dispatcher.
- `src/lib/automation/whatsapp-queue-policy.ts`: WhatsApp queue behavior.

### Worker/inngest/cron

- `src/app/api/inngest/route.ts`: Inngest endpoint.
- `src/lib/inngest/functions/automation.ts`: Inngest job and sweep functions.
- `src/app/api/cron/sequences/route.ts`: cron fallback and scheduled processing.

### Priya WhatsApp

- `src/lib/services/whatsapp-agent.ts`: main Priya WhatsApp runtime.
- `src/lib/ai/qualify.ts`: direct qualification contract.
- `src/lib/ai/chat-agent.ts`: tool-agent runtime.
- `src/lib/ai/context.ts`: unified context builder.
- `src/lib/ai/prompting.ts`: shared channel prompt overlay.

### Routing and follow-up

- `src/lib/services/lead-routing.ts`: deterministic lead routing.
- `src/lib/services/sequences.ts`: sequence enrollment and execution.
- `src/lib/leads/intake.ts`: form/API lead intake.

### Voice calling

- `src/lib/services/vapi-calls.ts`: provider-neutral call start.
- `src/lib/vapi.ts`: Vapi assistant/call behavior.
- `src/lib/ai-calling.ts`: Bolna and provider-neutral voice contracts.
- `src/app/api/webhooks/vapi/route.ts`: Vapi webhook intake.
- `src/app/api/webhooks/bolna/route.ts`: Bolna webhook intake.
- `src/lib/vapi-events.ts`: Vapi result processing.
- `src/lib/bolna-events.ts`: Bolna result processing.
- `src/lib/services/ai-calling-tool-operations.ts`: app-owned voice tool actions.

### Booking, consultants, memory, CRM

- `src/lib/services/booking.ts`: booking creation.
- `src/lib/consultants.ts`: consultant assignment.
- `src/lib/automation/memory.ts`: lead timeline and memory refresh.
- `src/lib/lead-interaction-memory.ts`: structured prior interaction memory.
- `src/lib/services/crm-sync.ts`: CRM sync behavior.

### Knowledge and assets

- `src/lib/services/knowledge.ts`: document processing.
- `src/lib/ai/rag.ts`: keyword/text search.
- `src/lib/business-assets.ts`: asset selection and sending.
- `src/lib/knowledge-storage.ts`: storage access.

### Dashboard/API surfaces

- `src/app/api/dashboard/route.ts`: dashboard stats.
- `src/app/api/leads/route.ts`: lead list and intake.
- `src/app/api/leads/[id]/route.ts`: lead detail/update.
- `src/app/api/conversations/*`: conversation and message surfaces.
- `src/app/api/settings/route.ts`: workspace settings.
- `src/app/api/automation/health/route.ts`: automation health.
- `src/app/api/ai-traces/*`: agent trace visibility.
- `src/app/api/admin/*`: admin/customer/system surfaces.

## 44. Best Short Description

This system is a production-leaning lead-conversion SaaS where WhatsApp is the primary intake and reply channel, Priya is the AI advisor, the database owns lead state and automation jobs, Inngest/cron/worker paths process queued work, deterministic routing decides follow-ups and calls, and Vapi/Bolna provide voice calling.

It can realistically run a lead-conversion pipeline if all secrets, provider settings, templates, workers, and database migrations are correct.

It is currently more complex than it should be. The most valuable next architecture move is not adding more features. It is simplifying the runtime around one durable worker model, one clear WhatsApp turn contract, one control-room recovery surface, and one source of truth for every external provider event.

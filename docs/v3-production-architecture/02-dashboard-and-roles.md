# Dashboard And Roles

Date written: 2026-05-26 20:13 IST

Status: target dashboard and role contract for the production architecture reset.

Baseline:

- `docs/v3-production-architecture/00-current-app-inventory.md` records what the app currently has.
- `docs/v3-production-architecture/01-product-operating-model.md` defines the target operating model.

This document defines what each dashboard area must show, who should use it, what is working today, and what is missing.

## 1. Purpose

The dashboard is the operating console for a WhatsApp-first lead conversion business.

It is not only a reporting area.

It must let the team answer these questions quickly:

- Which leads need attention right now?
- Which leads are being handled by Priya?
- Which leads are in human handoff?
- Which consultant owns each lead?
- Which replies, calls, bookings, and syncs succeeded?
- Which jobs or provider events failed?
- Which automation decision changed lead state?
- Which configuration is missing before the workspace can operate?

Every page must show state, owner, next action, and failure recovery.

## 2. Current Navigation Reality

The current dashboard already exposes most product areas.

Visible operating pages:

- Control Room
- Inbox
- Leads
- My Leads
- Consultants
- Bookings
- Analytics
- Sequences
- Knowledge
- Assets
- Agents
- AI Traces
- Prompt Preview
- API Keys
- Notifications
- Admin
- Test Simulator
- Settings

This means the product surface is broad enough for a production SaaS.

The problem is not missing navigation.

The problem is that the pages do not yet share one clear operating contract.

Some pages are already useful. Some pages are read-only. Some pages expose stale language from older agent designs. Some pages show health but do not offer recovery actions. Some pages show data but not ownership.

## 3. Role Model

The current app has three workspace roles in the dashboard shell:

- Owner
- Admin
- Member

The current app also has a super-admin path for platform-only pages.

The product also has consultants, but consultant is currently more of a business profile than a clean dashboard role. A consultant can have a workspace membership and can be linked to consultant records, but the product contract should treat consultant work as a first-class role.

### Target roles

Owner:

- Owns the workspace.
- Can configure the business, integrations, API keys, billing, members, and operational policies.
- Can see all leads, consultants, analytics, settings, traces, and recovery areas.
- Can override assignments and recover failed automation.

Admin:

- Runs the workspace day to day.
- Can configure WhatsApp, AI, calling, CRM, knowledge, assets, sequences, consultants, and notifications.
- Can see traces and operational health.
- Can manage all leads and human handoff.
- Should not need platform support access.

Consultant:

- Works assigned leads.
- Handles human handoff.
- Reviews Priya's lead brief.
- Replies manually when AI is disabled for that lead.
- Updates lead status, next step, and booking outcome.
- Should see personal performance and assigned queue, not workspace-wide configuration by default.

Member:

- Can view and operate permitted business pages.
- Can inspect leads, inbox, bookings, analytics, and notifications.
- Should not configure providers, prompts, API keys, or automation policy unless promoted.

Super admin:

- Platform support role.
- Can inspect platform-only admin and test surfaces.
- Should not be part of normal workspace operations.

Lead:

- External WhatsApp contact.
- Never sees the dashboard.
- Interacts through WhatsApp, calls, booking links, and consultant replies.

## 4. Permission Matrix

This is the target permission contract.

| Area | Owner | Admin | Consultant | Member | Super Admin |
| --- | --- | --- | --- | --- | --- |
| Control Room | Full | Full | Limited own queue | View | Platform view |
| Inbox | Full | Full | Assigned and handoff | View or assigned | Platform support |
| Lead Detail | Full | Full | Assigned | View or assigned | Platform support |
| Leads List | Full | Full | Assigned | View | Platform support |
| My Leads | Own consultant desk | Own consultant desk | Full own desk | If linked | Platform support |
| Consultants | Full | Full | Read own profile | No default | Platform support |
| Bookings | Full | Full | Assigned bookings | View | Platform support |
| Analytics | Full | Full | Own performance | Workspace summary | Platform support |
| Sequences | Full | Full | Read assigned impact | No default | Platform support |
| Knowledge | Full | Full | Read approved | No default | Platform support |
| Assets | Full | Full | Read approved | No default | Platform support |
| Agents | Full | Full | Read published behavior | No default | Platform support |
| AI Traces | Full | Full | Assigned lead traces | No default | Platform support |
| Prompt Preview | Full | Full | Read published prompt | No default | Platform support |
| API Keys | Full | Full by policy | No | No | Platform support |
| Notifications | Full | Full | Own notifications | Own notifications | Platform support |
| Settings | Full | Full | Own profile only | No default | Platform support |
| Admin | No | No | No | No | Full |
| Test Simulator | No | No | No | No | Full |

The current app is more permissive in some areas because Member can see several operating pages. That is acceptable during development, but production should separate view access from operational control.

## 5. Dashboard Principles

### Every page must answer ownership

Every operational record must show who owns it:

- workspace
- lead
- conversation
- consultant
- automation owner
- current mode, AI or human
- current next action

### Every automation result must be explainable

When Priya replies, the dashboard must show:

- message received
- memory loaded
- knowledge or asset used
- tools used
- reply produced
- fields collected
- score signal
- status signal
- handoff signal
- app decision after validation
- WhatsApp send outcome

### Every provider event must be recoverable

If Meta, an LLM provider, Vapi, Bolna, CRM, calendar, or any other provider fails, the dashboard should not only show a red state.

It must show:

- what failed
- when it failed
- whether retry is pending
- who can retry it
- what record it belongs to
- whether the lead was affected

### Configuration must be operational, not decorative

Settings must not be a pile of keys and text boxes.

Settings must show whether the workspace can actually operate:

- WhatsApp inbound ready
- WhatsApp outbound ready
- AI provider ready
- Priya prompt ready
- tools ready
- memory ready
- knowledge ready
- assets ready
- calling provider ready
- CRM ready
- routing ready

### Stale language must be removed

Dashboard pages must not describe old agent paths that are no longer the normal runtime.

The current target is:

- direct Priya live-tool turn for WhatsApp
- app-owned durable state and workflow decisions
- provider-neutral call outcomes
- database-owned memory
- queue-first processing

Any dashboard text that still implies the old tool-agent owns the turn must be rewritten.

## 6. Control Room

### Purpose

Control Room is the workspace command center.

It should show whether the business is operating normally today.

### Current reality

The current page already shows:

- total leads
- qualified leads
- booked leads
- active sequences
- conversion rate
- pipeline distribution
- status distribution
- queue health
- AI job health
- provider event health
- recent queue and fallback indicators
- links into Inbox, Leads, Bookings, and AI Traces

This is a strong starting point.

### Target behavior

Control Room must become an operating board with five bands:

1. Revenue movement
   - new leads
   - qualified leads
   - bookings
   - handoffs
   - lost or cold leads
   - conversion rate

2. Live work
   - leads waiting for Priya
   - leads waiting for human reply
   - leads waiting for consultant assignment
   - leads waiting for booking confirmation
   - leads waiting for AI call outcome

3. Automation health
   - queue pending
   - queue running
   - queue failed
   - stale leases
   - dead letters
   - retry backlog

4. Provider health
   - Meta inbound status
   - Meta outbound status
   - LLM provider status
   - call provider status
   - CRM sync status
   - calendar status

5. Recovery actions
   - retry failed job
   - release stale job
   - replay provider event
   - open affected lead
   - view trace
   - mark provider incident acknowledged

### What is missing

The current page shows health but does not yet act like a recovery desk.

Production needs one click from a failure indicator to the affected lead, trace, event, and retry action.

## 7. Inbox

### Purpose

Inbox is where conversations are monitored and human handoff is handled.

It is not the same as Leads.

Leads is the business record. Inbox is the communication record.

### Current reality

The current inbox shows:

- conversation list
- search
- status filters
- AI-managed count
- human-mode count
- last message preview
- phone number
- lead score
- lead status
- message count
- AI to human toggle
- link into the thread

This is already close to the right shape.

### Target behavior

Inbox must show every thread as an operational item:

- lead name or phone
- assigned consultant
- current mode, AI or human
- last inbound message age
- last outbound message age
- unread count
- current lead status
- score band
- handoff reason
- whether Priya is currently allowed to reply
- whether a human reply is waiting
- whether WhatsApp delivery failed

The list must support these queues:

- All active conversations
- Needs human reply
- AI active
- AI paused
- No reply from lead
- Delivery failed
- Recently qualified
- Assigned to me
- Unassigned handoff

### Required actions

From the inbox list, an allowed user should be able to:

- open the thread
- switch AI off
- switch AI on when safe
- assign a consultant
- mark urgent
- open lead detail
- open latest trace

### What is missing

The current list is useful, but it does not yet show enough failure state or consultant ownership. It also needs clearer separation between "AI active" and "human action required".

## 8. Conversation Detail

### Purpose

Conversation Detail is the live work surface for one WhatsApp thread.

It must let a human understand what happened and safely take over.

### Current reality

The current thread page already supports:

- message history
- auto-refresh
- AI to human toggle
- manual reply when human mode is active
- manual reply disabled when AI is active
- media attachments in human mode
- lead status updates
- side panel with ownership and lead information
- qualification quick actions
- call history
- transcript and call summary where available

This is one of the stronger current pages.

### Target behavior

Conversation Detail must show four layers:

1. Chat timeline
   - inbound messages
   - outbound Priya replies
   - outbound human replies
   - media messages
   - delivery status
   - failure status

2. AI decision panel
   - latest Priya reply
   - fields collected
   - missing fields
   - memory loaded
   - knowledge used
   - asset used
   - tools used
   - score signal
   - status signal
   - handoff signal
   - trace link

3. Lead work panel
   - lead status
   - score
   - assigned consultant
   - requirement summary
   - next best action
   - booking state
   - call state

4. Human reply panel
   - reply text
   - attachments
   - WhatsApp-safe preview
   - send state
   - reason AI is disabled

### Required safety rule

Manual sending must remain disabled while AI mode is active.

This prevents two owners from replying to the same lead at the same time.

### What is missing

The current thread page needs a visible "why did Priya do this" panel. Today the user must leave the thread and infer that from traces or lead metadata.

## 9. Leads List

### Purpose

Leads List is the business pipeline.

It should help the team search, filter, import, export, and route leads.

### Current reality

The current leads page supports:

- workspace lead list
- search
- status filters
- pagination
- lead score
- lead status
- contact details
- requirement summary
- activity counts
- import from file
- optional routing during import

This is useful for operations.

### Target behavior

The list must show:

- lead identity
- phone
- source channel
- status
- score band
- assigned consultant
- current mode, AI or human
- last contact time
- next action
- booking state
- call state
- CRM sync state
- stale or failed automation markers

Required filters:

- status
- score band
- assigned consultant
- unassigned
- handoff needed
- no response
- booked
- call completed
- CRM sync failed
- automation failed

Required bulk actions:

- assign consultant
- run routing
- mark status
- export
- pause AI
- resume AI
- enroll in sequence
- remove from sequence

Bulk actions must be permission-gated.

### What is missing

The current list has the pipeline basics but not enough ownership and failure state. Production routing also needs a visible explanation, not only a result.

## 10. Lead Detail

### Purpose

Lead Detail is the canonical business record for one lead.

It must show all facts, decisions, communication, calls, bookings, handoffs, and integrations for that lead.

### Current reality

The current lead detail page already shows:

- identity
- phone and contact fields
- status
- score
- requirement summary
- assigned consultant selector
- manual assignment
- CRM sync action
- mark qualified action
- AI to human toggle
- inbox link
- conversation tab
- bookings tab
- AI calls tab
- sequences tab
- extracted metadata
- call transcript, recording, summary, and outcome where available

This page already has many of the right objects.

### Target behavior

Lead Detail must be structured around the lead lifecycle:

1. Snapshot
   - who this lead is
   - what they want
   - how serious they are
   - current status
   - score
   - assigned consultant
   - next action

2. Priya decision package
   - latest inbound message
   - latest Priya reply
   - collected preferences
   - missing fields
   - lead summary
   - score signal
   - status signal
   - handoff signal
   - app-accepted state changes
   - trace link

3. Communication
   - WhatsApp conversation
   - human replies
   - delivery state
   - attachments

4. Calls
   - scheduled calls
   - attempted calls
   - completed calls
   - failed calls
   - transcript
   - recording
   - normalized outcome

5. Bookings
   - booking requests
   - confirmed meetings
   - rescheduled meetings
   - cancellations
   - no-shows

6. Routing
   - current consultant
   - assignment reason
   - routing policy used
   - manual override history

7. Timeline
   - provider events
   - automation jobs
   - human actions
   - state changes
   - CRM sync attempts

### What is missing

The current page does not yet clearly display the latest structured Priya package as a first-class panel. It also needs clearer routing reason, recovery state, and integration history.

## 11. My Leads

### Purpose

My Leads is the consultant workbench.

It should tell a consultant what to do next.

### Current reality

The current page already shows:

- assigned lead count
- upcoming bookings
- qualified assigned leads
- handoff alerts
- unassigned handoff alerts
- assigned lead queue
- Priya brief
- data points
- missing fields
- questions asked by Priya
- next best action
- latest WhatsApp message
- latest AI call
- next booking
- mark qualified action

This is the strongest consultant-specific surface currently present.

### Target behavior

My Leads must prioritize work, not just list leads.

The page should group work into:

- Needs my reply now
- Bookings today
- Hot leads to call
- Waiting for lead
- Recently qualified
- At risk
- Follow up later

Each lead card should show:

- lead summary
- why it is in this queue
- latest message
- missing field
- current status
- AI mode
- booking state
- call state
- next action

### Required actions

A consultant should be able to:

- open thread
- send manual reply when AI is off
- request AI pause
- update lead status
- mark qualified
- schedule or confirm next step
- add internal note
- mark outcome after call or meeting

### What is missing

The current page is useful but not yet a full consultant performance and task system. It needs stronger queue priority, follow-up ownership, and outcome capture.

## 12. Consultants

### Purpose

Consultants is where admins manage the human sales team.

It must support routing, capacity, availability, and performance.

### Current reality

The current page supports:

- consultant list
- create consultant
- name
- title or role
- phone
- email
- active state display
- assigned lead count
- booking count

This is enough for early assignment.

### Target behavior

Consultants must manage:

- active or inactive state
- capacity
- working hours
- WhatsApp handoff phone
- email
- role or specialty
- location or project specialty if needed
- language preference if needed
- current assigned lead load
- hot lead load
- response time
- conversion rate
- booking show rate
- manual override history

### Routing requirements

The routing system should support:

- equal distribution among active consultants
- capacity limits
- skip inactive consultants
- manual assignment
- reassignment
- unassigned queue
- assignment reason
- assignment timestamp

### What is missing

The current consultants page is mostly identity and count management. Production needs capacity, routing rules, active toggles, and performance metrics.

## 13. Bookings

### Purpose

Bookings is the meeting and appointment control surface.

It should show which leads moved from chat into scheduled action.

### Current reality

The current bookings page supports:

- upcoming, past, and all filters
- booking title
- date and time
- lead
- meeting URL
- location
- status

This is a good read model.

### Target behavior

Bookings must support the full lifecycle:

- requested
- proposed
- confirmed
- rescheduled
- cancelled
- completed
- no-show

Each booking should show:

- lead
- consultant
- date and time
- location or meeting link
- source of booking
- who confirmed it
- related WhatsApp thread
- related call if any
- calendar sync state
- reminder state

### Required actions

Allowed users should be able to:

- create booking
- confirm booking
- reschedule
- cancel
- mark complete
- mark no-show
- open lead
- open conversation
- retry calendar sync

### What is missing

Bookings are visible today but management actions are thin. Production needs booking ownership, reminders, calendar sync recovery, and outcome tracking.

## 14. Analytics

### Purpose

Analytics should show business performance and operational reliability.

It should not only show vanity counts.

### Current reality

The current analytics page shows:

- total leads
- new leads
- qualified leads
- booked leads
- qualification rate
- booking rate
- call success rate
- conversations
- messages
- calls
- completed calls
- bookings
- estimated hours saved
- estimated savings
- average response minutes
- conversion funnel
- status distribution
- recent leads

This is useful but broad.

### Target behavior

Analytics must split into five views:

1. Lead conversion
   - new to engaged
   - engaged to qualified
   - qualified to booking
   - booking to completed
   - completed to closed

2. WhatsApp performance
   - response time
   - AI reply success
   - delivery failure rate
   - handoff rate
   - no-response rate

3. Consultant performance
   - assigned leads
   - response time
   - qualified leads handled
   - bookings created
   - bookings completed
   - conversion rate
   - missed follow-ups

4. Automation health
   - queue latency
   - retry volume
   - provider failures
   - AI failures
   - dead letters
   - stale jobs

5. Revenue proxy
   - hot lead volume
   - booking volume
   - consultant capacity
   - lost opportunities

### What is missing

Consultant-level performance and reliability analytics are not yet complete. Some current ROI-style values may be estimates and should be labeled as estimates.

## 15. Sequences

### Purpose

Sequences are app-owned follow-up plans.

Priya does not own sequence enrollment or timing.

### Current reality

The current app has a Sequences dashboard area and the operating model recognizes active sequences.

The current inventory shows sequences exist as a visible automation surface, but the production ownership contract still needs cleanup.

### Target behavior

Sequences should define:

- who enters a sequence
- why they enter
- when messages are sent
- what exits the sequence
- what pauses the sequence
- what happens on reply
- what happens on booking
- what happens on handoff

Every sequence must show:

- active leads
- paused leads
- completed leads
- failed sends
- next scheduled sends
- exit reasons

### What is missing

Sequences must be made visibly app-owned. Priya can write a reply for a turn, but the app decides follow-up timing, enrollment, and exit.

## 16. Knowledge

### Purpose

Knowledge stores workspace-approved facts Priya can use.

It is the source for business answers, not for workflow control.

### Current reality

The current Knowledge page supports:

- create knowledge base
- add document
- raw text upload
- file upload
- CSV and TXT file support
- title
- label
- guide
- ready, processing, failed states
- chunk count

This is a working foundation.

### Target behavior

Knowledge must show:

- knowledge base name
- active state
- document status
- document source
- upload type
- parse status
- chunk status
- last indexed time
- retrieval guide
- which agent can use it
- test search
- failed ingestion reason

Knowledge should support:

- text
- CSV
- PDF
- website import later if approved
- structured FAQ
- project inventory
- pricing sheets
- policy documents

### Runtime use

Priya can request a knowledge lookup during a WhatsApp turn.

The app must:

- scope the lookup to the workspace
- apply active knowledge only
- return compact relevant results
- record the lookup in the trace

### What is missing

The current page supports basic ingestion, but production needs stronger document lifecycle, retrieval testing, permissions, and wider file handling.

## 17. Assets

### Purpose

Assets stores approved media Priya or humans can send.

This is especially important for real estate, where leads often ask for images, brochures, floor plans, or project visuals.

### Current reality

The current Assets page supports:

- image upload
- PNG, JPEG, and WEBP
- title
- description
- usage guide
- tags
- preview
- asset list

This matches the first useful production case.

### Target behavior

Assets must show:

- title
- media type
- preview
- usage guide
- tags
- active state
- related project or topic
- allowed channels
- last used time
- usage count
- send failures if any

### Runtime use

Priya can request an approved image by asset id or matching intent.

The app must:

- validate the asset belongs to the workspace
- validate the asset is active
- validate it is safe for WhatsApp
- send through Meta
- record the send attempt
- record the tool use in the trace

### What is missing

The current asset surface is image-only and does not yet expose usage analytics, project relationships, or send history.

## 18. Agents

### Purpose

Agents is the transparency page for live AI behavior.

It should explain what the AI is allowed to do and what the app owns.

### Current reality

The current Agents page shows live AI agent surfaces for WhatsApp and voice.

It describes:

- prompt layers
- runtime inputs
- connected knowledge bases
- policy guidance
- server actions
- model-callable tools

This is valuable, but some language can drift behind the current runtime design.

### Target behavior

Agents must show two production agents:

1. WhatsApp Priya
   - identity layer
   - workspace-editable tone and collection guidance
   - app-locked instruction layer
   - allowed tools
   - exact structured output
   - what Priya cannot decide

2. Voice calling agent
   - call purpose
   - opening message
   - voicemail message
   - call ending behavior
   - data to collect
   - normalized call outcome
   - handoff rules

Agents must also clearly show app-owned actions:

- lead status acceptance
- score acceptance
- routing
- booking finality
- CRM sync
- retries
- provider recovery

### What is missing

The Agents page must be updated whenever the runtime contract changes. It should not describe retired tool-agent behavior as if it is the active path.

## 19. AI Traces

### Purpose

AI Traces is the audit trail for AI decisions and provider calls.

It should answer: what happened, why, and what failed.

### Current reality

The current list shows:

- recent traces
- search
- status filters
- total traces
- failed traces
- running traces
- fallback indicators
- provider and model
- lead
- phone
- final reply preview
- error state
- trigger source
- failure stage

This is a useful start.

### Target behavior

Every WhatsApp AI trace must show:

- workspace
- lead
- phone
- inbound message
- trigger source
- prompt version
- memory key
- memory loaded
- knowledge lookup results
- asset lookup results
- tool calls
- provider and model
- raw model status
- structured Priya result
- app validation result
- outbound send result
- lead state changes
- handoff action if any
- retry state
- final status

Every voice trace must show:

- provider
- call id
- lead
- consultant relationship
- call start
- call end
- transcript status
- summary status
- normalized outcome
- app state changes

### Required actions

Allowed users should be able to:

- open affected lead
- open conversation
- inspect provider failure
- retry safe jobs
- mark non-retryable
- copy trace id

### What is missing

The current trace list is useful but must remove stale fallback language from the normal path. It also needs stronger links to recovery and lead timeline.

## 20. Prompt Preview

### Purpose

Prompt Preview shows the exact behavior contract sent into AI.

It must not be a static explanation. It must reflect the current workspace, selected lead, settings, memory, knowledge, and tool policy.

### Current reality

The current Prompt Preview page shows:

- WhatsApp agent instructions
- follow-up writer instructions
- live WhatsApp runtime context
- Vapi voice instructions
- Vapi first message
- Vapi voicemail message
- Vapi end call message
- Vapi runtime variables
- agent capability policy
- lead selector

This is useful, but it mixes older and newer concepts.

### Target behavior

Prompt Preview must show Priya in two layers:

1. Workspace-editable layer
   - tone
   - identity
   - fields to collect
   - business guidance
   - style rules
   - project-specific answer guidance

2. App-locked instruction layer
   - allowed tools
   - tool usage rules
   - exact output shape
   - WhatsApp safety rules
   - what Priya cannot own
   - how app validation works

For a selected lead, it should also show:

- lead facts loaded
- compact memory loaded
- recent messages loaded
- knowledge bases available
- assets available
- current AI mode
- current handoff state
- expected JSON result fields

### What is missing

The page must become the trusted truth for the two-part prompt. Today it is helpful but not fully authoritative against the current direct Priya live-tool design.

## 21. API Keys

### Purpose

API Keys is for workspace-owned programmatic access and provider connection secrets where appropriate.

### Current reality

The current app exposes an API Keys dashboard area for admin-level users.

The detailed production contract still needs to be separated from provider settings.

### Target behavior

API Keys must show:

- key name
- key prefix
- created by
- created at
- last used at
- allowed scope
- active or revoked state
- rotation status

It should never show the full secret after creation.

Required actions:

- create key
- revoke key
- rotate key
- copy once at creation
- inspect usage

### What is missing

API keys must have clear scopes. A key used for internal integrations should not automatically have permission to read all leads, send WhatsApp messages, or change settings.

## 22. Notifications

### Purpose

Notifications tells users what needs their attention.

It should not become a generic event feed.

### Current reality

The current app exposes Notifications for members.

The current source baseline does not yet show this as a complete operational notification system.

### Target behavior

Notifications should include:

- lead assigned to me
- human handoff needed
- booking today
- booking cancelled
- lead replied after delay
- WhatsApp send failed
- AI failed and needs retry
- CRM sync failed
- call completed
- call failed
- unassigned hot lead

Each notification must link to the exact record.

Notifications should have:

- read state
- priority
- owner
- created time
- resolved time if applicable

### What is missing

Notifications must be connected to actual operational state, not just messages. It should become part of recovery and consultant workflow.

## 23. Settings

### Purpose

Settings controls whether a workspace can operate.

The detailed settings contract belongs in `03-settings-and-configuration.md`. This section only defines what Settings must cover from the dashboard role perspective.

### Current reality

The current Settings page has tabs for:

- workspace
- WhatsApp
- architecture
- calling
- AI
- CRM

It shows configuration and connection state for:

- WhatsApp channel
- LLM provider and model
- API key
- production-style AI dry run
- executed tools in dry run
- CRM sync
- AI calling settings
- architecture explanation

This is a strong base.

### Target behavior

Settings must show readiness by area:

- Workspace identity ready
- WhatsApp inbound ready
- WhatsApp outbound ready
- AI provider ready
- Priya prompt ready
- Priya tools ready
- memory ready
- knowledge ready
- assets ready
- calling ready
- CRM ready
- routing ready
- notifications ready

Each tab must show:

- current state
- missing fields
- last successful test
- last failure
- who changed it
- when it changed
- whether production traffic is allowed

### What is missing

The current settings surface is close, but the prompt and tools area must become cleaner. The user should be able to see and configure the two-part Priya prompt without hunting through unrelated areas.

## 24. Admin

### Purpose

Admin is for platform-level support, not workspace operations.

### Current reality

The current Admin page is visible only to super-admin users.

This is correct.

### Target behavior

Admin should support:

- workspace lookup
- provider incident review
- stuck queue review
- tenant support actions
- audit review
- platform-only diagnostics

It must avoid letting platform support silently change tenant business state without audit.

### What is missing

The production contract for support actions should be explicit before adding more platform controls.

## 25. Test Simulator

### Purpose

Test Simulator is a platform and admin diagnostic tool.

It should simulate production behavior without damaging live lead records.

### Current reality

The current Test Simulator is super-admin only.

The AI settings dry run already moved closer to production behavior by using real workspace context and live Priya tools while avoiding real WhatsApp send.

### Target behavior

Test Simulator should support:

- inbound WhatsApp event simulation
- selected workspace
- selected lead or temporary diagnostic lead
- real memory lookup
- real knowledge lookup
- real asset validation
- real Priya model call
- no real WhatsApp send unless explicitly enabled in a safe mode
- cleanup of temporary records
- generated trace

### What is missing

The simulator must clearly label what is real and what is blocked. A test that only fills placeholders is not acceptable for production confidence.

## 26. Cross-Page Record Ownership

Every major object must link across pages.

Lead:

- Leads List
- Lead Detail
- Conversation Detail
- Bookings
- Calls
- AI Traces
- CRM sync
- Timeline

Conversation:

- Inbox
- Conversation Detail
- Lead Detail
- Latest Priya trace
- WhatsApp provider sends

Consultant:

- Consultants
- My Leads
- Lead Detail
- Bookings
- Analytics
- Notifications

Booking:

- Bookings
- Lead Detail
- Consultant desk
- Calendar sync
- Reminder state

AI trace:

- AI Traces
- Lead Detail
- Conversation Detail
- Control Room failure indicator

Provider event:

- Control Room
- AI Traces or provider event view
- affected lead
- affected message
- retry action

This linking is what turns the dashboard into an operating system instead of disconnected pages.

## 27. Current Gap Register

These are the main gaps visible from the current source and the target model.

1. Consultant is not yet a clean first-class dashboard role.

   It exists as a business concept and has a useful My Leads page, but permissions, routing, and performance should be formalized.

2. Control Room has health visibility but not enough recovery actions.

   Production needs retry, replay, release, and affected-record drilldown.

3. Prompt Preview and Agents still need cleanup around the current Priya contract.

   They must describe direct Priya live tools and app-owned workflow, not old overlapping agent paths.

4. Lead Detail needs a first-class Priya decision package.

   The app should not force operators to infer the latest AI decision from scattered metadata.

5. Inbox needs clearer handoff and failure queues.

   AI active, AI paused, human reply needed, failed delivery, and unassigned handoff should be distinct operational states.

6. Bookings are visible but not fully managed.

   Create, confirm, reschedule, cancel, complete, no-show, and calendar retry should be first-class actions.

7. Consultant routing is too thin for production.

   Equal distribution exists as a direction, but capacity, assignment reason, manual override, and performance are not complete.

8. Analytics does not yet fully separate business performance from reliability.

   The production dashboard needs both.

9. Knowledge and assets need stronger runtime evidence.

   Operators should see when Priya used a document or asset and whether it helped the reply.

10. Notifications are not yet the main work-routing layer.

   They should become actionable and tied to ownership.

## 28. Source Areas Checked For This Document

This document is based on the current dashboard and service behavior inspected from the source baseline and recent source reads.

Checked areas include:

- dashboard shell navigation and role visibility
- Control Room
- Inbox list
- Conversation Detail
- Leads List
- Lead Detail
- My Leads
- Consultants
- Bookings
- Analytics
- Knowledge
- Assets
- Agents
- AI Traces
- Prompt Preview
- Settings
- current v3 inventory and product operating model docs

This document intentionally does not redesign database tables or runtime flows. Those belong in later docs.

## 29. Next Document

The next document should be:

`03-settings-and-configuration.md`

It should define every workspace setting required before production traffic is allowed:

- workspace identity
- WhatsApp channel
- Meta credentials
- AI provider
- model selection
- Priya two-part prompt
- tool permissions
- memory behavior
- knowledge availability
- asset availability
- AI calling
- CRM
- routing
- notifications
- readiness tests

This next document should also define which settings are workspace-editable and which settings are app-locked.

# Current App Inventory

Date reviewed: 2026-05-26 18:39 IST

Update note, 2026-05-28: Worker inventory changed after this baseline. Active code no longer contains Inngest; automation dispatch now kicks `/api/automation/worker`, and chatbot replies use outbound dedupe keys before Meta sends.

Scope: actual source code in `WA-FOLLOWUP-SAAS`. This is not a target design. This is the factual baseline before writing the new production docs.

## 1. Why This Document Exists

The app already has many of the pieces required for a production lead-conversion SaaS. The issue is not absence of screens or absence of services. The issue is that product ownership is not clearly documented across WhatsApp, Priya, AI calling, lead routing, consultant assignment, bookings, memory, knowledge, assets, and dashboard visibility.

This document records what the current app actually has, what each area currently does, what is realistic, what is partial, and what is broken or stale.

The next docs should be written from this baseline, not from imagination.

## 2. Documentation Plan From Here

The docs should be rebuilt in this order:

1. `00-current-app-inventory.md` - this file. It records the real current app.
2. `01-product-operating-model.md` - what the business system is supposed to do from lead message to conversion.
3. `02-dashboard-and-roles.md` - what each role sees on every dashboard page.
4. `03-settings-and-configuration.md` - what must be configured before the system can operate.
5. `04-lead-conversation-and-handoff.md` - lead lifecycle, inbox lifecycle, AI mode, human mode, and manual reply.
6. `05-whatsapp-agent-contract.md` - what Priya owns, what the app owns, exact output, prompt layers, and tool rules.
7. `06-unified-memory.md` - memory keyed by workspace plus phone, what is short-term, what is durable, and what appears in traces.
8. `07-ai-calling.md` - when calls start, what Vapi/Bolna own, what the app owns, and how call outcomes are normalized.
9. `08-bookings-and-calendar.md` - booking ownership, calendar behavior, local fallback, consultant relationship, and statuses.
10. `09-consultant-routing-and-performance.md` - equal distribution, manual assignment, handoff queues, and consultant metrics.
11. `10-knowledge-and-assets.md` - knowledge base, image assets, retrieval, upload limits, and runtime usage.
12. `11-reliability-and-observability.md` - queue, workers, retries, traces, provider events, recovery, and latency budget.
13. `12-build-cutover-plan.md` - what to keep, what to remove, and implementation order.

Do not start rebuilding runtime code until at least documents 01 through 06 are accepted.

## 3. Current System In One Flow

The current system is a multi-tenant lead-conversion platform.

The normal intended flow is:

1. A lead sends a WhatsApp message to a workspace-owned Meta phone number.
2. The app verifies the event belongs to that workspace.
3. The app stores the provider event, lead, conversation, message, and timeline entry.
4. The app creates a durable automation job instead of doing all heavy work inside the public webhook.
5. A worker path leases the job.
6. The app loads lead context, memory, prior messages, knowledge, assets, and workspace settings.
7. Priya handles the WhatsApp turn with bounded live tools.
8. Priya finalizes one structured result containing reply, collected data, summary, score signal, status signal, confidence, and handoff signal.
9. The app validates side effects, sends WhatsApp text or media through Meta, and stores the outbound message.
10. The app updates lead state, automation state, memory, routing, consultant assignment, booking/call decisions, and traces.
11. Dashboard screens show the lead, inbox, bookings, calls, consultant assignment, jobs, provider events, and AI traces.

This is the correct broad shape. The problem is that some product surfaces still describe old ownership, and some runtime areas still overlap.

## 4. Main Product Areas Currently Present

The app currently has these visible dashboard sections:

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

This means the product surface is already broad. The issue is not that pages are missing. The issue is that the pages do not yet form one clean operating system.

## 5. What The Dashboard Shows Today

### Control Room

The Control Room shows workspace operations.

It currently displays:

- Total lead count.
- Qualified lead count.
- Booked lead count.
- Active sequence count.
- Lead-to-booked conversion rate.
- Lead status distribution.
- Queue state: waiting, running, failed, dead-lettered, stale leases.
- AI trace state: queued, running, failed, technical fallback count.
- Provider event state: pending and failed.
- Recent leads.
- Upcoming confirmed bookings.
- Live activity card.

What it means:

- This page is a real operational overview, not just decoration.
- It can show whether leads exist, whether the queue is stuck, whether AI traces are failing, and whether provider callbacks are failing.

Current gap:

- It does not yet provide full recovery actions such as replay job, retry provider event, force handoff, or mark trace resolved.
- It shows health, but it is not yet a complete operator recovery room.

### Leads

The Leads page shows a workspace-scoped lead list.

It currently supports:

- Search.
- Status filters.
- Pagination.
- CSV import.
- Optional "run routing" during import.
- Lead name, WhatsApp phone, company, email.
- Score.
- Status.
- Real-estate requirement summary.
- Conversation count.
- Booking count.

Lead detail currently shows:

- Lead identity and contact.
- Status and score.
- Real-estate qualification summary from stored metadata.
- Conversation ownership: AI active or human mode.
- Button to open inbox thread.
- Button to switch to human handoff or re-enable AI.
- Button to sync to CRM.
- Button to mark qualified.
- Manual consultant assignment.
- Conversation messages.
- Bookings.
- AI calls, transcripts, summaries, recordings.
- Sequence enrollments.
- Other extracted details.

What works:

- Leads are real database records.
- Lead status can be updated from the dashboard.
- Consultant assignment can be changed from lead detail.
- CRM sync can be triggered manually.
- Lead detail gives useful context to a human operator.

Current gap:

- The durable lead status and score are still influenced by older qualification adapter behavior.
- The page exposes AI call history and booking history, but does not yet explain why the app made each routing decision.

### Inbox

The Inbox page shows WhatsApp conversations.

It currently supports:

- Conversation list.
- Search.
- Status filters.
- AI managed count.
- Human mode count.
- Last message preview.
- Lead status and score.
- AI active versus human mode badge.
- Human handoff button from list.

Conversation detail currently supports:

- Full message thread.
- Auto-refresh every 10 seconds.
- AI active / human mode control.
- Manual reply when human mode is active.
- Media attachments in human mode.
- Lead status quick changes.
- Lead info side panel.
- Recent call history with transcript summary.
- Link back to lead profile.

What works:

- Human handoff is a real state change, not just a label.
- Manual replies are blocked while AI is active.
- Manual replies can send through WhatsApp if workspace WhatsApp config is present.
- If WhatsApp send credentials are missing, the manual reply can still be recorded locally.

Current gap:

- Inbox does not yet show the latest Priya decision JSON, tool calls, or why AI chose a reply.
- That visibility is split into AI Traces.

### Human Handoff

Human handoff currently changes several things:

- Conversation `isAiEnabled` becomes false.
- A system message is added to the conversation.
- Lead automation state becomes `HANDOFF_REQUIRED`.
- Handoff reason is stored.
- Pending deterministic routing jobs are cancelled.
- A lead timeline event is recorded.
- Lead memory refresh is triggered.
- Manual reply becomes available in the inbox.

What works:

- This is one of the stronger current production areas.
- Both the lead detail page and inbox can toggle this state.

Current gap:

- There is not yet a full human handoff work queue with SLA, owner, response-time tracking, or resolution state.
- "Human mode" is operational, but handoff management is still basic.

### My Leads

The My Leads page is a consultant desk.

It currently shows:

- Assigned lead count.
- Upcoming booking count.
- Qualified assigned leads.
- Unassigned handoff alert count.
- Assigned lead queue.
- Latest WhatsApp message.
- Latest AI call.
- Next booking.
- Priya brief with summary, known data points, missing fields, asked fields, and next best action.
- Button to mark a lead qualified.

What works:

- A consultant can see their assigned leads.
- A consultant can see unassigned handoffs that need attention.
- The page links back to full lead detail.

Current gap:

- This is a useful consultant desk, but not a full consultant performance dashboard.
- It does not yet track first response time, handoff acceptance time, booked rate, close rate, or missed handoffs.

### Consultants

The Consultants page currently lets admins:

- Create consultants.
- Store name, title, phone, and email.
- See active/inactive state.
- See assigned lead count.
- See booking count.

The assignment service currently chooses a consultant by:

- Active consultants only.
- Lowest active assigned lead load.
- Then sort order.
- Then created date.

What works:

- Equal-ish distribution exists today through least-loaded assignment.
- Manual assignment also exists from lead detail.

Current gap:

- There is no real routing policy screen.
- There is no skill/location/project matching.
- There is no fairness history.
- There is no consultant performance model beyond assigned lead count and bookings.

### Bookings

The Bookings page currently shows:

- Upcoming, past, and all filters.
- Booking title.
- Date and time.
- Status.
- Lead name/phone.
- Meeting link if present.
- Online meeting label if meeting link exists.

What works:

- It lists real booking records.
- Bookings are connected to leads and optionally consultants.

Current gap:

- The page is mostly read-only.
- It does not yet provide manual booking creation, reassignment, reschedule, cancellation, no-show, or consultant calendar load view.

### Analytics

Analytics currently shows:

- Total leads.
- New leads.
- Qualified leads.
- Booked leads.
- Qualification rate.
- Booking rate.
- Call success rate.
- Conversations.
- Messages.
- Calls.
- Completed calls.
- Bookings.
- Estimated hours saved.
- Estimated savings.
- Average response time.
- Conversion funnel.
- Lead status distribution.
- Recent leads.

What works:

- It calculates useful workspace-level numbers from database records.

Current gap:

- It does not yet calculate consultant-specific performance.
- Some ROI estimates are assumptions, not measured business truth.

### AI Traces

AI Traces lists agent turn traces for admin users.

Trace records can include:

- Prompt.
- Prompt layers.
- Runtime context.
- Knowledge matches.
- Available tools.
- Executed tools.
- Final payload.
- Final reply text.
- Diagnostics.
- Error stage and error message.

What works:

- The database model is strong for observability.
- The current WhatsApp runtime records direct Priya live-tool progress.

Current gap:

- Some dashboard copy and agent transparency descriptions still mention old tool names and old ownership.
- The trace system is useful, but the product language around it needs to be corrected.

### Prompt Preview

Prompt Preview currently shows:

- WhatsApp Agent Instructions.
- Follow-up Writer Instructions.
- Live WhatsApp runtime context.
- Vapi voice instructions.
- Vapi first/voicemail/end-call message.
- Vapi runtime variables.
- Agent capability policy.

Current gap:

- The preview still uses the older channel prompt composition path for WhatsApp.
- It does not fully show the newest direct Priya live-tool instruction layer that requires `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, `requestHumanHandoff`, and `finalizePriyaWhatsAppTurn`.
- This means Prompt Preview is currently useful but not authoritative for the latest WhatsApp runtime.

### Agents

The Agents page uses the agent transparency layer.

Current gap:

- The WhatsApp agent transparency payload still describes old tools such as `replyToLead` and `finalizeConversationTurn`.
- The real current WhatsApp runtime now uses direct Priya live tools and `finalizePriyaWhatsAppTurn`.
- This is stale product/debug visibility and should be fixed before treating the dashboard as production-grade.

## 6. What Settings Can Configure Today

### Workspace

Workspace settings currently configure:

- Workspace name.
- Workspace description.
- Business type.
- Target audience.
- Offer summary.
- Value proposition.
- Tone guidance.
- Booking instructions.
- Escalation instructions.
- Prohibited claims.
- Supported languages.
- Timezone.

This is the beginning of the workspace-editable prompt layer.

Current gap:

- The prompt layer is spread across business profile fields and the WhatsApp Agent Instructions field.
- The UI does not yet explicitly present "Layer 1: editable workspace layer" versus "Layer 2: app-owned instruction layer."

### WhatsApp

WhatsApp settings currently configure:

- Meta phone number ID.
- Meta business account ID.
- Meta app ID.
- Display phone number.
- Access token.
- Verify token.
- Webhook secret.
- Active/inactive state.
- Embedded signup state.
- Token renewal status and renewal logs.
- Metadata load from Meta phone numbers/templates.

What works:

- The app has the data needed to verify Meta events and send outbound WhatsApp messages.
- Token renewal checks exist.

Current gap:

- A workspace can appear configured but still fail if Meta app settings, webhook secret, approved templates, or token scope are wrong.

### Architecture

Architecture settings currently expose toggles for:

- Use durable lead memory.
- Use knowledge base retrieval.
- Use business asset catalog.
- Use temporal context.
- Require approved templates outside 24 hours.
- Enable WhatsApp qualification.
- Allow WhatsApp knowledge-backed answers.
- Allow WhatsApp asset selection.
- Allow WhatsApp auto-booking.
- Allow WhatsApp sequence enrollment.
- Allow WhatsApp human handoff.
- Allow WhatsApp CRM sync on qualified leads.
- Enable WhatsApp follow-up.
- Allow AI-generated free text follow-up.
- Allow template variable generation.
- Allow follow-up asset selection.
- Allow template sends outside 24 hours.
- Allow follow-up handoff.
- Enable Vapi voice layer.
- Allow voice knowledge tool.
- Allow voice booking tool.
- Allow voice handoff tool.
- Allow voice lead status tool.
- Allow voice end-call tool.

Current gap:

- These toggles still reflect some older ownership ideas.
- For the target architecture, WhatsApp Priya should not directly own bookings, sequence enrollment, durable status, durable score, CRM sync, or broad workflow decisions.
- These toggles must be rewritten into app-owned policy toggles versus agent-visible tool toggles.

### AI Calling

AI Calling settings currently configure:

- Provider: Vapi or Bolna.
- Enable outbound calls.
- Vapi API key.
- Vapi phone number ID.
- Vapi assistant ID.
- Bolna API key.
- Bolna agent ID.
- Bolna outbound phone number.
- Webhook URLs for Vapi and Bolna.
- Tool URLs for interaction memory, knowledge, booking, handoff, lead status, and call finalization.
- A prompt block to paste into the native provider.

What works:

- The app intentionally keeps voice, model, and provider behavior in the native provider.
- The app stores only the trigger keys needed to start calls and receive callbacks/tools.

Current gap:

- The voice prompt still requires memory lookup as an early tool action.
- Voice tools can directly update durable lead status.
- The app needs a single call outcome state machine so Vapi, Bolna, provider analysis, and provider tool calls feed one final decision path.

### AI Prompts

AI settings currently configure:

- LLM provider.
- Model.
- API key.
- GitHub/Copilot connection path.
- Fetch live chat models.
- Production dry run: "Test LLM + Tools".
- WhatsApp Agent Instructions.
- Follow-up Writer Instructions.

The production dry run currently:

- Creates a temporary diagnostic lead.
- Loads real workspace database context.
- Runs the configured provider through Priya live tools.
- Requires `lookupLeadContext`, `lookupKnowledge`, and `finalizePriyaWhatsAppTurn`.
- Cleans up the diagnostic lead.
- Does not send WhatsApp.

What works:

- This test is no longer a fake placeholder test.
- It exercises the current live-tool contract against real app context.

Current gap:

- It is still a dry run, not a real Meta send.
- It can pass while WhatsApp credentials or Meta templates are broken.

### CRM

CRM settings currently configure:

- CRM provider.
- API key.
- Instance URL.
- Access token.
- Active/inactive state.
- Sync on qualify.
- Sync on booked.
- Minimum score to sync.
- Test connection.

Current gap:

- CRM architecture exists, but live reliability depends on connector completeness and customer configuration.

## 7. Data Ownership Today

The database owns the durable state.

Important records:

- Workspace: tenant boundary.
- User and workspace member: dashboard access.
- WhatsApp config: Meta connection.
- AI config: chat model provider, model, prompt fields.
- Vapi config: Vapi/Bolna calling connection.
- Lead: person being converted.
- Conversation: channel thread, AI active or human mode.
- Message: inbound/outbound chat history.
- Outbound message: WhatsApp send attempt and delivery state.
- Lead memory: durable summary and extracted facts.
- Lead timeline event: human-readable event history.
- Automation state: current workflow posture for a lead.
- Automation job: durable background work item.
- Provider event: raw external event from WhatsApp, Vapi, or Bolna.
- Agent turn trace: AI decision visibility.
- Consultant: human advisor.
- Booking: appointment.
- Call log: AI call record.
- Knowledge base, document, chunk: text/CSV/TXT knowledge.
- Business asset: image asset for WhatsApp.
- CRM config and sync log.
- API key, audit log, subscription, usage record, notification preference.

This is production-minded. The app does not rely on Meta, Vapi, Bolna, or the LLM provider as the source of truth.

## 8. WhatsApp Webhook Reality

When Meta sends a webhook:

1. The app checks rate limits.
2. It reads the raw body.
3. It extracts phone number ID from the Meta event.
4. It finds the workspace WhatsApp configuration for that phone number.
5. It verifies the webhook signature using that workspace secret when a secret exists.
6. It records provider events.
7. It stores delivery status updates when Meta reports sent/delivered/read/failed.
8. It stores inbound messages.
9. It creates or updates the lead.
10. It creates or updates the active WhatsApp conversation.
11. It records a timeline event.
12. It updates automation state.
13. If the message should go to AI and AI is enabled, it queues a processing job.
14. It tries to dispatch the job through Inngest or the cron fallback.

What works:

- Tenant mapping is based on Meta phone number ID.
- Provider event dedupe exists.
- Inbound WhatsApp message ID dedupe exists.
- Queueing exists.

Current gap:

- If worker configuration is wrong, the webhook can store messages but processing can stall.
- Production must clearly choose the authoritative worker path.

## 9. WhatsApp Chat Agent Current Runtime

The current normal WhatsApp model-backed runtime now uses direct Priya live tools.

Priya can currently call:

- `lookupLeadContext`
- `lookupKnowledge`
- `requestImageSend`
- `requestHumanHandoff`
- `finalizePriyaWhatsAppTurn`

Priya must finish by calling:

- `finalizePriyaWhatsAppTurn`

If Priya does not finalize, the turn fails visibly so the automation job can retry. The app no longer hides that failure behind a fake successful fallback reply in the normal inbound path.

Priya currently outputs:

- Exact WhatsApp reply.
- Collected data.
- Lead summary.
- Score signal.
- Status signal.
- Handoff request.
- Confidence.
- Tool requests/tool outcomes through the live tool run.

The app owns:

- Actual WhatsApp send.
- Lead persistence.
- Durable score/status normalization through the existing adapter pipeline.
- Handoff side effects.
- Image asset validation.
- Routing.
- Follow-up.
- AI call scheduling.
- Consultant assignment.
- Booking finality.
- CRM sync.

What works:

- The runtime is much closer to the target one-agent model.
- The live tools are bounded.
- The app validates side effects.
- Memory is injected before the reply.

Current gap:

- The live result is still adapted into the older qualification result shape.
- Some deterministic paths still exist before Priya for memory and asset turns.
- Some legacy WhatsApp tool-agent files remain outside the normal runtime.
- Dashboard transparency still describes stale tool names in some places.

## 10. Unified Memory Reality

The app currently has two memory ideas:

### Durable lead memory

This lives in the database.

It stores:

- Summary.
- Latest user intent.
- Relationship stage.
- Next best action.
- Last inbound time.
- Last outbound time.
- Last call time.
- Last call outcome.
- Last interaction time.
- Last channel.
- Extracted facts.
- Open questions.

### Priya session memory

This is prompt-facing compact memory.

It is keyed by:

- `workspaceId + normalized phone`, converted into a privacy-safe session key.

It includes:

- Lead status.
- Lead score.
- Assigned consultant label.
- Durable summary.
- Known preferences.
- Open questions.
- Recent messages.
- Last assistant action.

What works:

- Memory is scoped per workspace and lead phone.
- The prompt-facing key does not expose raw phone numbers.
- Priya receives memory before replying.

Current gap:

- Memory is still derived from existing records and refreshed after turns.
- There is not yet a separate explicit chat-memory table with every memory write clearly visible.
- Memory visibility is split across trace diagnostics, lead memory, timeline, messages, and interaction-memory helpers.

## 11. AI Calling Reality

AI calling supports Vapi and Bolna.

The app can:

- Decide a call should start through routing.
- Check calling config.
- Check voice calling is enabled.
- Block calls for terminal leads.
- Block calls during human handoff.
- Assign a consultant before calling.
- Build unified context.
- Start a Vapi or Bolna call.
- Store a call log.
- Receive Vapi callbacks.
- Receive Bolna callbacks.
- Receive tool calls from Vapi/Bolna.
- Store transcripts, summaries, recordings, outcomes, and call status.
- Update memory.
- Run routing again after call results.

Voice tools currently include:

- Interaction memory lookup.
- Knowledge lookup.
- Book customer appointment.
- Human handoff.
- Lead status update.
- Finalize AI call outcome.

What works:

- AI calling has a real app-owned boundary.
- Calls are stored as app-owned call logs.
- Provider callbacks are deduped through provider events.
- Tool calls are guarded by workspace and lead checks.

Current gap:

- Vapi and Bolna outcome processing are still separate brains.
- Provider tools can update durable status directly.
- Final call state can come from live tool call, provider analysis, or webhook result.
- The correct target is one app-owned call outcome state machine.

## 12. Bookings Reality

Bookings can be created from WhatsApp, Vapi, Bolna, or manual/service paths.

The booking service currently:

- Checks for existing future confirmed bookings.
- Loads the lead.
- Assigns a consultant if missing.
- Uses active calendar config if available.
- Creates a local fallback slot if calendar is not configured.
- Creates a calendar event when possible.
- Stores the booking.
- Updates lead status to booked.
- Records timeline events.
- Completes active sequences.
- Cancels routing jobs.
- Triggers CRM sync.
- Refreshes memory.

What works:

- Booking records are real.
- Booking links and calendar event IDs can be stored.
- Bookings connect leads and consultants.

Current gap:

- The dashboard mostly displays bookings.
- Manual booking management is incomplete.
- If no calendar is configured, local fallback booking can make the app look booked even when no real calendar event exists.

## 13. Consultant Routing Reality

Consultant assignment currently works through the consultant service.

Default assignment:

- Use only active consultants.
- Choose the consultant with the fewest active assigned leads.
- If tied, use sort order.
- If still tied, use oldest created consultant.

Where assignment happens:

- Lead routing can assign consultants.
- Booking creation assigns a consultant if missing.
- AI calling assigns a consultant before call.
- Lead detail can assign manually.

What works:

- Equal distribution exists in a simple least-loaded form.
- Manual assignment exists.
- Consultant assignment is recorded in timeline and memory.

Current gap:

- There is no advanced routing policy.
- There is no consultant availability calendar.
- There is no workload SLA.
- There is no performance feedback loop.
- There is no "round robin by last assignment time" record.

## 14. Knowledge Base Reality

Knowledge Base supports:

- Knowledge base creation.
- Raw text documents.
- TXT uploads.
- CSV uploads.
- Title.
- Label.
- Usage guide.
- Processing status.
- Chunk count.
- Searchable text chunks.

What works:

- Text/CSV/TXT knowledge is split into chunks.
- The WhatsApp and voice paths can search knowledge.
- The upload path rejects unsupported file types.

Current limitation:

- PDF is not supported.
- Embeddings/vector search are not present.
- Search is deterministic keyword/text style, suitable for small clean business knowledge.
- Large messy document intelligence is not currently built.

## 15. Assets Reality

Assets currently support:

- Image upload.
- Title.
- Description.
- Usage guide.
- Tags.
- Public token.
- Public preview URL.
- Workspace ownership.

WhatsApp runtime can use assets through:

- Deterministic asset handling.
- Priya live tool `requestImageSend`.
- App-side validation before send.

What works:

- Image assets can be uploaded and listed.
- Priya can request an image send.
- The app validates the workspace asset before sending.

Current limitation:

- Asset type is image only.
- This is not a full digital asset manager.
- Brochures/PDFs/files are not modeled as general agent-sendable assets yet.

## 16. Reliability And Worker Reality

The app currently has:

- Database automation jobs.
- Job dedupe keys.
- Job leases.
- Expired lease recovery.
- Retry and dead-letter states.
- Inngest event dispatch.
- Inngest sweep.
- Cron fallback.
- Local worker-style processing paths.
- Provider event recording.
- Provider event dedupe.
- AI traces.
- Timeline events.

What works:

- This is a real reliability foundation.
- Heavy work is intended to happen after webhook intake.

Current gap:

- There are too many worker routes at once.
- Production should choose one authoritative worker mode.
- The dashboard sees queue state, but recovery actions are not complete.
- Live Priya tools can increase latency because the model may need tool calls before finalizing.

## 17. What Is Realistically Working

These areas are realistically working if environment variables, database migrations, and provider credentials are correct:

- Multi-tenant workspace data ownership.
- Dashboard login and workspace-scoped data.
- WhatsApp webhook verification by workspace phone number.
- WhatsApp inbound storage.
- WhatsApp delivery status updates.
- WhatsApp outbound text/media send.
- Durable automation jobs.
- Inngest/cron processing paths.
- Retry/dead-letter state.
- Direct Priya live-tool WhatsApp runtime.
- Priya memory keyed by workspace plus phone.
- Priya tools for lead context, knowledge, image request, and handoff.
- Human handoff state.
- Manual inbox replies.
- Lead timeline.
- Lead detail and consultant assignment.
- Basic least-loaded consultant routing.
- AI calling through Vapi or Bolna when configured.
- Voice provider callbacks.
- Voice tools.
- Booking creation through calendar or local fallback.
- Knowledge text/CSV/TXT upload and search.
- Image asset upload and WhatsApp use.
- AI trace storage.
- Settings production dry run for LLM plus tools.

## 18. What Is Partial Or Configuration-Dependent

These areas exist but are not guaranteed unless setup is correct:

- Live WhatsApp replies require Meta token, phone number ID, webhook secret, app settings, and templates.
- Inngest requires correct keys, reachable endpoint, and app sync.
- Cron fallback requires `CRON_SECRET` and a scheduler or internal kick.
- Vapi requires API key, phone number ID, assistant ID or provisioning, webhook secret, and public app URL.
- Bolna requires API key, agent ID, outbound number, webhook/tool secret, and user data with workspace/lead labels.
- Calendar booking needs active calendar config for real calendar events.
- CRM sync needs connector settings and provider credentials.
- Asset/file storage depends on configured storage.
- Prompt Preview and Agents pages are not fully authoritative because some copy still describes old WhatsApp tool contracts.

## 19. What Is Broken Or Stale

### Prompt and agent visibility are stale in places

Prompt Preview and Agent Transparency still show older WhatsApp prompt/tool language in places. The real current runtime uses direct Priya live tools and `finalizePriyaWhatsAppTurn`.

### Architecture toggles imply old authority

The Architecture settings still expose toggles that imply WhatsApp qualification can directly own auto-booking, sequence enrollment, and CRM sync. The target architecture says the app owns those decisions.

### Consultant performance is not real yet

Consultants have assignments and booking counts. That is not enough for performance management.

Missing:

- Response time.
- Time to accept handoff.
- Booked rate.
- Qualified-to-booked rate.
- Follow-up completion.
- Missed handoffs.
- Consultant conversion rate.

### Booking management is thin

Bookings are visible, but the dashboard does not yet fully manage bookings.

Missing:

- Manual create.
- Reschedule.
- Cancel.
- No-show.
- Complete.
- Consultant calendar view.
- Booking conflict view.

### Voice finalization needs one brain

Vapi and Bolna processing both work, but call outcome ownership is still split across:

- Provider webhook.
- Provider analysis.
- Voice tool finalization.
- Lead status tool.
- Deterministic routing.

The target should be one internal call outcome policy.

### Worker model is too flexible

The app supports Inngest, cron, and local worker processing. That flexibility is useful during development, but production needs a clear single authority.

### Unified memory exists but is not exposed as one product

Memory is real, but it is spread across:

- Lead memory.
- Interaction memory.
- Messages.
- Timeline.
- Calls.
- Bookings.
- Priya compact memory.
- Trace diagnostics.

The target docs must define one memory product contract.

## 20. Today If A Lead Sends WhatsApp

If a lead sends a WhatsApp message today and the workspace is configured correctly:

1. The Meta webhook can accept the message.
2. The app can map the message to the workspace by phone number ID.
3. The app can verify the signature if the workspace webhook secret is configured.
4. The app can create or update the lead and conversation.
5. The app can store the inbound message.
6. The app can queue a processing job.
7. The worker can run direct Priya live tools.
8. Priya can see compact memory for workspace plus phone.
9. Priya can use lead-context, knowledge, image, and handoff tools.
10. Priya must finalize the turn.
11. The app can send the WhatsApp reply through Meta.
12. The app can update lead/memory/timeline/trace/routing state.

If any of these are missing, the likely failure points are:

- WhatsApp config incomplete.
- Meta signature/token mismatch.
- Worker dispatch not configured.
- LLM provider cannot perform tool calls.
- Priya fails to call finalizer.
- Meta send fails.
- Database schema or storage missing.

So the answer is: yes, the core flow is now much closer to real production behavior, but only with correct configuration and only after stale dashboard surfaces are cleaned up.

## 21. Target Product Boundary To Preserve

The target boundary should be:

Priya owns:

- Lead-facing WhatsApp reply.
- What she understood from this message.
- Data/preferences collected.
- Lead summary.
- Score signal.
- Status signal.
- Confidence.
- Handoff signal.
- Narrow tool usage for memory, knowledge, image request, and human handoff.

The app owns:

- Webhook verification.
- Tenant isolation.
- Database writes.
- WhatsApp sending.
- Durable lead score.
- Durable lead status.
- Follow-up timing.
- AI call timing.
- Consultant routing.
- Booking finality.
- CRM sync.
- Retry policy.
- Dashboard visibility.

Do not give Priya direct authority over calls, bookings, consultant assignment, CRM, durable status, durable score, or sequence enrollment.

## 22. Source Areas Checked

Dashboard shell:

- `src/components/dashboard/dashboard-shell.tsx`

Dashboard pages:

- `src/app/(dashboard)/dashboard/page.tsx`
- `src/app/(dashboard)/dashboard/leads/page.tsx`
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
- `src/app/(dashboard)/dashboard/conversations/page.tsx`
- `src/app/(dashboard)/dashboard/conversations/[id]/page.tsx`
- `src/app/(dashboard)/dashboard/consultant/page.tsx`
- `src/app/(dashboard)/dashboard/consultants/page.tsx`
- `src/app/(dashboard)/dashboard/bookings/page.tsx`
- `src/app/(dashboard)/dashboard/analytics/page.tsx`
- `src/app/(dashboard)/dashboard/knowledge-base/page.tsx`
- `src/app/(dashboard)/dashboard/assets/page.tsx`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/app/(dashboard)/dashboard/prompt-preview/page.tsx`

Main API routes:

- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/settings/route.ts`
- `src/app/api/leads/route.ts`
- `src/app/api/leads/[id]/route.ts`
- `src/app/api/conversations/route.ts`
- `src/app/api/conversations/[id]/route.ts`
- `src/app/api/consultants/route.ts`
- `src/app/api/consultants/me/route.ts`
- `src/app/api/bookings/route.ts`
- `src/app/api/dashboard/route.ts`
- `src/app/api/analytics/route.ts`
- `src/app/api/prompt-preview/route.ts`
- `src/app/api/knowledge-base/route.ts`
- `src/app/api/knowledge-base/upload/route.ts`
- `src/app/api/assets/route.ts`
- `src/app/api/ai-traces/route.ts`

Main services:

- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/ai/priya-contract.ts`
- `src/lib/ai/priya-memory.ts`
- `src/lib/ai/runtime-validation.ts`
- `src/lib/services/lead-routing.ts`
- `src/lib/consultants.ts`
- `src/lib/services/booking.ts`
- `src/lib/services/vapi-calls.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/lib/vapi.ts`
- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`
- `src/lib/services/knowledge.ts`
- `src/lib/ai/rag.ts`
- `src/lib/business-assets.ts`
- `src/lib/automation/jobs.ts`
- `src/lib/automation/process.ts`
- `src/lib/automation/runner.ts`
- `src/lib/inngest/functions/automation.ts`
- `src/lib/agent-transparency.ts`

Database model:

- `prisma/schema.prisma`

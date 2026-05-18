# GitNexus System Map

Prepared on: 2026-05-18

Repository: `D:\Follow up system\WA-FOLLOWUP-SAAS`

Current commit inspected: `c885aea9a392f067cfd36dfb27c4bc3417eabec5` (`Revert "Add ThinkBig owner demo control room"`)

GitNexus source requested: https://github.com/abhigyanpatwari/GitNexus

GitNexus index result for this checkout:

- Files indexed: 323
- Graph nodes: 6,083
- Graph edges: 12,022
- Functional clusters: 200
- Execution flows: 300
- Embeddings in GitNexus index: 0

GitNexus was used for:

- Repository indexing with `npx gitnexus analyze --skip-agents-md`.
- MCP repository discovery and context lookup.
- Functional-cluster inventory.
- Execution-flow discovery.
- Symbol relationship checks for the main runtime functions.
- API route graph inventory.

## 1. Plain Product Definition

This system is a workspace-based lead conversion operating system.

It connects WhatsApp, Vapi voice calls, AI providers, knowledge base documents, business image assets, calendar booking, CRM sync, team access, and operational dashboards into one app-owned workflow.

The core business loop is:

1. A lead contacts the business on WhatsApp.
2. The app stores the message and identifies the workspace, lead, conversation, and AI state.
3. A durable queue processes the message.
4. The WhatsApp agent builds context from memory, lead profile, recent messages, knowledge base, assets, call history, and workspace settings.
5. The agent uses server-side tools to reply, send images, book appointments, enroll follow-up, update status, or request human handoff.
6. If the lead does not convert immediately, follow-up sequences continue the journey.
7. Vapi calls can be triggered from sequences or manually, and Vapi tool calls write back into the same lead memory and booking system.
8. Operators inspect and control everything from the dashboard.

This is not just a chatbot. It is a database-backed orchestration system where AI is one decision layer inside a broader controlled workflow.

## 2. Top-Level Architecture

```text
Next.js 14 App Router
|
|-- UI surfaces
|   |-- Public login
|   |-- Super admin
|   |-- Workspace dashboard
|   |-- Leads, inbox, bookings, analytics
|   |-- Sequences, knowledge base, assets
|   |-- Settings, prompt preview, agents, AI traces
|
|-- API surfaces
|   |-- Auth and workspace APIs
|   |-- Dashboard CRUD APIs
|   |-- Provider webhooks
|   |-- Vapi tool APIs
|   |-- Cron and automation APIs
|   |-- Integration metadata APIs
|
|-- Service layer
|   |-- WhatsApp agent
|   |-- Sequence execution
|   |-- Vapi call orchestration
|   |-- Booking
|   |-- Knowledge processing
|   |-- CRM sync
|
|-- AI layer
|   |-- Runtime config
|   |-- Tool-agent loop
|   |-- Prompt composition
|   |-- RAG search
|   |-- Embeddings
|   |-- Trace capture
|
|-- Automation layer
|   |-- Database queue
|   |-- Job leasing
|   |-- Retry and dead-letter behavior
|   |-- Provider event dedupe
|   |-- Lead memory and timeline
|
`-- Persistence
    |-- Supabase Postgres through Prisma
    |-- pgvector document chunks
    |-- Supabase or local file storage
```

## 3. GitNexus Functional Cluster Map

The highest-signal GitNexus clusters are:

| Cluster | Meaning |
| --- | --- |
| `Ai` | Tool-agent runtime, prompt layers, RAG, embeddings, traces, provider runtime selection. |
| `Settings` | Workspace config, WhatsApp/Vapi/AI/CRM/calendar settings, model metadata. |
| `Services` | Runtime service modules, especially WhatsApp agent orchestration. |
| `Automation` | Queue jobs, worker policy, process dispatcher, outbound records, memory updates. |
| `Dashboard` | Workspace dashboard data and activity surfaces. |
| `Rag` | Vapi RAG tool route and knowledge lookup helpers. |
| `Sequences` | Follow-up sequence builder and execution logic. |
| `Upload` | Knowledge and asset upload/storage readiness. |
| `Conversations` | Inbox, conversation detail, manual replies, AI/human toggle. |
| `Knowledge-base` | Knowledge base dashboard page and upload UX. |
| `Ai-traces` | Trace list and trace detail inspection. |
| `Admin` | Platform admin and customer/workspace management. |

## 4. Main Code Ownership Map

| Area | Main files |
| --- | --- |
| App routes and pages | `src/app` |
| Dashboard pages | `src/app/(dashboard)/dashboard` |
| Admin pages | `src/app/(admin)/admin` |
| API routes | `src/app/api` |
| Auth/session | `src/lib/auth.ts`, `src/lib/auth.config.ts`, `src/middleware.ts` |
| Workspace/tenant helpers | `src/lib/workspace.ts`, `src/lib/workspace-profile.ts`, `src/lib/workspace-admin.ts` |
| Database client | `src/lib/db.ts` |
| Prisma schema | `prisma/schema.prisma` |
| WhatsApp provider | `src/lib/whatsapp.ts`, `src/lib/whatsapp-inbound.ts`, `src/lib/whatsapp-templates.ts`, `src/lib/whatsapp-token-renewal.ts` |
| WhatsApp agent brain | `src/lib/services/whatsapp-agent.ts` |
| AI tool runtime | `src/lib/ai/chat-agent.ts`, `src/lib/ai/chat-agent-tools.ts` |
| Prompt/context | `src/lib/ai/context.ts`, `src/lib/ai/prompting.ts`, `src/lib/ai/compose-agent-prompt.ts` |
| AI runtime config | `src/lib/ai/runtime-config.ts`, `src/lib/ai/github-runtime.ts`, `src/lib/ai/model-defaults.ts` |
| RAG and embeddings | `src/lib/ai/rag.ts`, `src/lib/ai/embeddings.ts`, `src/lib/services/knowledge.ts` |
| Automation queue | `src/lib/automation/jobs.ts`, `src/lib/automation/process.ts`, `src/lib/automation/runner.ts` |
| Sequences | `src/lib/services/sequences.ts`, `src/components/sequences` |
| Vapi calls and tools | `src/lib/vapi.ts`, `src/lib/vapi-events.ts`, `src/lib/services/vapi-calls.ts`, `src/app/api/vapi/tools/*` |
| Booking | `src/lib/services/booking.ts`, `src/lib/calendar.ts` |
| CRM | `src/lib/services/crm-sync.ts`, `src/lib/crm.ts` |
| Business assets | `src/lib/business-assets.ts`, `src/lib/business-asset-storage.ts`, `src/app/api/assets/*` |
| Observability | `src/lib/ai/turn-trace.ts`, `src/lib/agent-transparency.ts`, `src/app/api/ai-traces/*`, `src/app/api/dashboard/activity/route.ts` |

## 5. Data Model Map

The database is workspace-first. `Workspace` is the tenant root and owns most runtime records.

### Identity And Tenancy

- `User`: login identity, super-admin flag, credentials.
- `Workspace`: client/business account.
- `WorkspaceMember`: user to workspace role mapping.
- `WorkspaceInvitation`: team invite flow.
- `AuditLog`: durable action trail.
- `ApiKey`: hashed workspace API keys.
- `SecurityThrottle`: rate-limit and blocking state.

### Integration Configuration

- `WhatsAppConfig`: Meta phone number, business account, tokens, webhook secret, embedded signup state, renewal metadata.
- `WhatsAppTokenRenewalLog`: token check/renewal history.
- `VapiConfig`: Vapi key, assistant, phone number, model, voice, transcriber, prompts.
- `AIConfig`: chat provider/model/key, embedding provider/model/key, GitHub token fields, WhatsApp prompts.
- `CalendarConfig`: Google/Outlook/Calendly-style config.
- `CrmConfig`: CRM provider, credentials, sync thresholds, field mapping.

### Lead, Conversation, And Memory

- `Lead`: workspace-scoped prospect identified primarily by WhatsApp phone.
- `Conversation`: WhatsApp or AI-call conversation, with `isAiEnabled` controlling handoff.
- `Message`: individual chat message.
- `OutboundMessage`: sent/queued/failed outbound message record.
- `LeadMemory`: durable rolling memory summary.
- `LeadTimelineEvent`: human-readable history of messages, calls, bookings, status changes, handoffs.
- `AgentTurnTrace`: prompt, context, tool, model, reply, error, and fallback observability.

### Automation And Provider Events

- `AutomationJob`: database-backed queue item.
- `ProviderEvent`: deduped WhatsApp/Vapi webhook event.
- `LeadAutomationState`: current automation state for one lead.

### Follow-Up

- `Sequence`: flow definition.
- `SequenceNode`: React Flow node backed by server execution config.
- `SequenceEnrollment`: one lead running through one sequence.
- `WhatsAppTemplate`: local/Meta template record.
- `WhatsAppTemplateLearning`: template agent learning from failures/rejections.

### Revenue-Adjacent Or Downstream Objects

- `CallLog`: Vapi call status, transcript, summary, outcome, recording.
- `Booking`: meeting/site visit booking.
- `KnowledgeBase`, `KnowledgeDocument`, `DocumentChunk`: RAG storage and vector chunks.
- `BusinessAsset`: workspace images and visual material the AI can send.
- `CrmSyncLog`: downstream CRM sync attempts.
- `Subscription`, `UsageRecord`: schema exists, but active Stripe runtime is disabled in this checkout.

## 6. Runtime Flow A: WhatsApp Inbound

Entry point:

- `src/app/api/webhooks/whatsapp/route.ts`

Core service:

- `src/lib/services/whatsapp-agent.ts`

GitNexus key symbol:

- `handleIncomingMessage`: `src/lib/services/whatsapp-agent.ts:70-1113`

Flow:

```text
Meta webhook
  -> /api/webhooks/whatsapp
  -> verify webhook/signature
  -> parse inbound messages or delivery status
  -> record ProviderEvent for dedupe
  -> normalize inbound WhatsApp message
  -> find/create Lead
  -> find/create active Conversation
  -> save Message
  -> record timeline event
  -> cancel active sequence on reply
  -> update LeadAutomationState
  -> create/update AgentTurnTrace
  -> enqueue PROCESS_INBOUND_MESSAGE AutomationJob
  -> optional inline processing only when configured
  -> automation worker dispatches to handleIncomingMessage
```

Important behavior:

- The webhook is queue-first by default.
- Inbound messages are deduped through provider event/message IDs.
- Delivery statuses update `OutboundMessage`.
- AI handoff is controlled by `Conversation.isAiEnabled`.
- Sequence cancellation happens on inbound reply so stale follow-ups do not continue blindly.

## 7. Runtime Flow B: WhatsApp AI Reply

Main function:

- `handleIncomingMessage` in `src/lib/services/whatsapp-agent.ts`

GitNexus found incoming callers:

- `processAutomationJob` in `src/lib/automation/process.ts`
- test simulator WhatsApp paths in `src/app/api/test/simulate/route.ts`

GitNexus found outgoing dependencies:

- workspace profile and agent architecture
- WhatsApp client
- business asset sending
- outbound message record creation
- timeline event recording
- lead memory refresh
- automation state updates
- CRM sync
- prompt layer decoration

Flow:

```text
PROCESS_INBOUND_MESSAGE job
  -> handleIncomingMessage
  -> load lead, workspace, conversation, WhatsApp config, AI config
  -> load workspace business profile and architecture toggles
  -> build unified context
  -> prepare WhatsApp tool catalog
  -> select runtime provider/model/key
  -> build prompt layers and tool operating instructions
  -> optionally use deterministic memory or asset fast path
  -> run tool agent
  -> stage reply/image/tool result
  -> update lead score/status/metadata
  -> send WhatsApp text/image
  -> create outbound record
  -> update automation state
  -> refresh lead memory
  -> complete AgentTurnTrace
```

WhatsApp agent tools:

- `lookupInteractionMemory`
- `lookupKnowledgeBase`
- `listBusinessAssets`
- `sendBusinessImage`
- `bookCustomerAppointment`
- `requestHumanHandoff`
- `enrollDefaultFollowUpSequence`
- `replyToLead`
- `finalizeConversationTurn`

The tool contract is deliberate: the LLM can reason, but the server owns side effects.

## 8. Runtime Flow C: Automation Queue

Main files:

- `src/lib/automation/jobs.ts`
- `src/lib/automation/runner.ts`
- `src/lib/automation/process.ts`

GitNexus key symbol:

- `processAutomationJob`: `src/lib/automation/process.ts:23-172`

GitNexus found caller:

- `processSingleAutomationJob` in `src/lib/automation/runner.ts`

GitNexus found dispatcher targets:

- `handleIncomingMessage`
- `executeSequenceNode`
- `triggerAICall`
- `processVapiServerMessage`
- `bookLeadUsingCalendar`
- `syncLeadToCrm`
- `syncTemplateStatus`
- `refreshLeadMemory`

Flow:

```text
enqueueAutomationJob
  -> AutomationJob(PENDING)
  -> worker/cron leases due jobs
  -> processSingleAutomationJob
  -> processAutomationJob
  -> dispatch by AutomationJobType
  -> completeAutomationJob or failAutomationJob
  -> retry or DEAD_LETTER after max attempts
```

Key job types:

- `PROCESS_INBOUND_MESSAGE`
- `ADVANCE_SEQUENCE`
- `SEND_WHATSAPP_MESSAGE`
- `START_VAPI_CALL`
- `PROCESS_VAPI_RESULT`
- `ATTEMPT_BOOKING`
- `SYNC_TEMPLATE_STATUS`
- `RECONCILE_WHATSAPP_MESSAGE`
- `RECONCILE_VAPI_CALL`
- `CRM_SYNC`

The queue is the core reliability layer. Provider webhooks should be fast; durable work happens in jobs.

## 9. Runtime Flow D: Follow-Up Sequences

Main file:

- `src/lib/services/sequences.ts`

GitNexus key symbol:

- `executeSequenceNode`: `src/lib/services/sequences.ts:167-1191`

GitNexus found incoming callers:

- `processAutomationJob`
- `startSequence`
- recursive `executeSequenceNode`
- `/api/cron/sequences` GET handler

GitNexus found outgoing dependencies:

- WhatsApp client
- template status sync
- 24-hour window check
- template variable generation
- template send
- business asset send
- outbound record creation
- automation state updates
- Vapi call triggering
- runtime chat config
- prompt composition
- follow-up generation
- follow-up-template agent
- unified context building

Flow:

```text
Sequence created in dashboard
  -> Sequence + SequenceNode rows
  -> startSequence enrolls lead
  -> executeSequenceNode reads current node
  -> WAIT schedules next run
  -> SEND_MESSAGE checks WhatsApp window/template rules
  -> SCHEDULED_MESSAGE plans timed delivery
  -> AI_CALL calls triggerAICall
  -> END completes enrollment
  -> /api/cron/sequences advances due work
```

Important behavior:

- Outside the WhatsApp 24-hour customer-service window, approved templates are required unless architecture settings allow another path.
- The follow-up-template agent can choose an approved template, draft a new one, wait for approval, or escalate.
- Inbound replies cancel or pause follow-up, preventing irrelevant scheduled pushes.

## 10. Runtime Flow E: Vapi Voice

Main files:

- `src/lib/services/vapi-calls.ts`
- `src/lib/vapi.ts`
- `src/lib/vapi-events.ts`
- `src/app/api/webhooks/vapi/route.ts`
- `src/app/api/vapi/tools/*`

Key symbols:

- `triggerAICall`: `src/lib/services/vapi-calls.ts:70`
- `processVapiServerMessage`: `src/lib/vapi-events.ts:42-191`

GitNexus found `processVapiServerMessage` callers:

- `processAutomationJob`
- Vapi simulator path

Flow:

```text
Sequence/manual/API trigger
  -> triggerAICall
  -> load lead, workspace, Vapi config, architecture
  -> provision/update Vapi assistant if needed
  -> build assistant overrides with lead context and memory
  -> create outbound Vapi call
  -> store CallLog
  -> Vapi sends webhook
  -> /api/webhooks/vapi
  -> enqueue PROCESS_VAPI_RESULT
  -> processVapiServerMessage
  -> update CallLog, lead status, timeline, memory, booking
```

Vapi tool routes:

- `/api/vapi/tools/rag`
- `/api/vapi/tools/interaction-memory`
- `/api/vapi/tools/book`
- `/api/vapi/tools/handoff`
- `/api/vapi/tools/lead-status`

These tool routes are server-side bridges. Vapi can ask for knowledge, memory, booking, handoff, or lead status changes, but the app still owns persistence.

## 11. Runtime Flow F: Knowledge Base And RAG

Main files:

- `src/app/api/knowledge-base/upload/route.ts`
- `src/lib/services/knowledge.ts`
- `src/lib/ai/rag.ts`
- `src/lib/ai/embeddings.ts`
- `src/lib/ai/reindex.ts`

GitNexus key symbol:

- `processKnowledgeDocument`: `src/lib/services/knowledge.ts:18-290`

GitNexus found callers:

- upload route
- workspace knowledge-base reindex

GitNexus found outgoing dependencies:

- knowledge file reader
- text/PDF/CSV/TXT processors
- embedding config resolver
- chunk splitter
- vector literal writer

Flow:

```text
Dashboard upload or text entry
  -> /api/knowledge-base/upload
  -> validate auth, role, type, size, rate limits, storage
  -> create KnowledgeDocument
  -> processKnowledgeDocument
  -> read file/content
  -> process by source type
  -> split into chunks
  -> generate embeddings
  -> store DocumentChunk vectors
  -> mark document READY or FAILED
```

Retrieval path:

```text
AI asks factual/business question
  -> searchKnowledgeBaseDetailed
  -> vector or lexical search
  -> formatKnowledgeMatches
  -> prompt/tool result
  -> agent replies with grounded answer
```

Important caveat:

- `DocumentChunk.embedding` uses pgvector. Production database setup must include vector extension and migrations.

## 12. Runtime Flow G: Booking

Main file:

- `src/lib/services/booking.ts`

Entry points:

- WhatsApp agent `bookCustomerAppointment` tool
- Vapi book tool route
- Vapi end-of-call analysis
- automation job `ATTEMPT_BOOKING`

Flow:

```text
Booking request
  -> bookLeadUsingCalendar
  -> check existing future confirmed booking
  -> load lead/workspace/calendar config
  -> create Google/Outlook event or local fallback booking
  -> create Booking row
  -> move lead to BOOKED where appropriate
  -> complete active sequences
  -> record timeline
  -> trigger CRM sync if configured
  -> refresh memory
```

The server should only claim booking success after a `Booking` row is created.

## 13. Runtime Flow H: CRM Sync

Main files:

- `src/lib/services/crm-sync.ts`
- `src/lib/crm.ts`
- `src/app/api/crm/*`

Flow:

```text
Qualified/booked/manual sync trigger
  -> syncLeadToCrm
  -> load CrmConfig
  -> check active state and trigger rules
  -> check score threshold when relevant
  -> create/update provider record
  -> write CrmSyncLog
```

Supported CRM enum values:

- Salesforce
- HubSpot
- LeadSquared

CRM is downstream. A CRM failure should not block WhatsApp reply delivery.

## 14. Runtime Flow I: Settings And Control Plane

Main files:

- `src/app/api/settings/route.ts`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/components/settings/*`
- `src/lib/workspace-profile.ts`

Settings owns:

- Workspace business profile.
- Agent architecture toggles.
- WhatsApp credentials and active state.
- Vapi credentials, assistant settings, voice/model/transcriber.
- AI provider, model, keys, GitHub token metadata.
- Embedding provider/model/key.
- Calendar and CRM settings.

Important behavior:

- Architecture toggles change what tools and context are exposed to agents.
- AI model validation is part of saving config.
- Embedding setting changes can trigger knowledge reindex.
- Vapi settings can provision/update a saved assistant unless manual Vapi mode is selected.

## 15. Dashboard Surface Map

| Surface | Path | Purpose |
| --- | --- | --- |
| Login | `/` | Portal login. |
| Super admin | `/admin`, `/admin/*` | Platform/customer operations. |
| Dashboard overview | `/dashboard` | Workspace KPIs and recent activity. |
| Leads | `/dashboard/leads` | Lead list and filters. |
| Lead detail | `/dashboard/leads/[id]` | Lead timeline, profile, messages, calls, bookings. |
| Conversations | `/dashboard/conversations` | WhatsApp inbox. |
| Conversation detail | `/dashboard/conversations/[id]` | Thread, manual reply, AI/human handoff. |
| Sequences | `/dashboard/sequences` | Follow-up automation list. |
| Sequence editor | `/dashboard/sequences/[id]` | React Flow builder. |
| Knowledge base | `/dashboard/knowledge-base` | Documents and RAG readiness. |
| Assets | `/dashboard/assets` | Images and visual sales materials. |
| Bookings | `/dashboard/bookings` | Meetings and site visits. |
| Analytics | `/dashboard/analytics` | Reporting. |
| AI traces | `/dashboard/ai-traces` | AI runtime inspection. |
| Agents | `/dashboard/agents` | Agent architecture transparency. |
| Prompt preview | `/dashboard/prompt-preview` | Resolved prompt/context preview. |
| Settings | `/dashboard/settings` | Runtime control plane. |
| Team | `/dashboard/team` | Members and invitations. |
| API keys | `/dashboard/api-keys` | Workspace API key management. |
| Notifications | `/dashboard/notifications` | Notification preferences. |

## 16. Public And Provider API Map

| Route | Purpose |
| --- | --- |
| `/api/webhooks/whatsapp` | Meta verification, inbound messages, delivery statuses, queueing. |
| `/api/webhooks/vapi` | Vapi server events and call reports. |
| `/api/cron/sequences` | Sequence advancement, automation queue processing, token renewal. |
| `/api/vapi/tools/rag` | Vapi knowledge lookup tool. |
| `/api/vapi/tools/interaction-memory` | Vapi memory lookup tool. |
| `/api/vapi/tools/book` | Vapi booking tool. |
| `/api/vapi/tools/handoff` | Vapi handoff tool. |
| `/api/vapi/tools/lead-status` | Vapi lead status tool. |
| `/api/assets/public/[token]` | Tokenized public asset serving. |
| `/api/auth/*` | NextAuth routes and local auth helpers. |

## 17. Workspace API Map

| Route group | Purpose |
| --- | --- |
| `/api/dashboard`, `/api/dashboard/activity` | Overview and live activity. |
| `/api/leads`, `/api/leads/[id]`, `/api/leads/export` | Lead list/detail/update/export. |
| `/api/conversations`, `/api/conversations/[id]` | Inbox, thread, AI toggle, manual reply. |
| `/api/sequences`, `/api/sequences/[id]` | Sequence CRUD. |
| `/api/templates` | WhatsApp template management. |
| `/api/knowledge-base`, `/api/knowledge-base/upload` | Knowledge base CRUD/upload. |
| `/api/assets` | Business asset upload/list. |
| `/api/bookings` | Booking list. |
| `/api/settings` | Workspace integration and architecture settings. |
| `/api/analytics` | Analytics data. |
| `/api/ai-traces`, `/api/ai-traces/[traceId]` | Trace list/detail. |
| `/api/agents/[agentId]` | Agent detail view data. |
| `/api/team`, `/api/team/*` | Members and invitations. |
| `/api/api-keys` | API key management. |
| `/api/notifications` | Notification settings. |
| `/api/workspaces`, `/api/workspaces/switch` | Workspace CRUD and active workspace. |

## 18. Admin And Integration API Map

| Route group | Purpose |
| --- | --- |
| `/api/admin/metrics` | Platform metrics. |
| `/api/admin/customers`, nested customer routes | Customer/workspace admin. |
| `/api/admin/system-health` | Runtime/config health checks. |
| `/api/admin/expenditure` | Cost/expenditure estimates. |
| `/api/integrations/whatsapp/metadata` | WhatsApp setup metadata. |
| `/api/whatsapp/embedded-signup` | Meta embedded signup save/exchange. |
| `/api/integrations/vapi/metadata` | Vapi setup metadata. |
| `/api/integrations/ai/metadata` | AI model/provider metadata. |
| `/api/integrations/github/*` | GitHub Models/Copilot connection. |
| `/api/crm`, `/api/crm/sync` | CRM config and manual sync. |
| `/api/twilio/*` | Twilio number helper routes. |

## 19. Agent And Tool Boundaries

The app has multiple AI-related layers:

| Layer | Owner | Purpose |
| --- | --- | --- |
| Prompt composition | Server | Builds instructions from settings, business profile, channel, and capability toggles. |
| Runtime config | Server | Chooses provider/model/key and validates model ability. |
| Tool loop | Server plus LLM | LLM chooses tool calls; server executes them. |
| Side effects | Server only | Sending WhatsApp, booking, handoff, CRM, sequence enrollment. |
| Trace capture | Server | Records context, tools, errors, reply, fallback usage. |
| Operator transparency | Dashboard | Shows traces, prompt preview, agents, live activity. |

This boundary is healthy. It keeps the LLM away from direct unchecked persistence while still letting it reason over context.

## 20. Reliability Model

Reliability controls present in this checkout:

- Provider event dedupe through `ProviderEvent`.
- Database-backed queue through `AutomationJob`.
- Job leasing with expired lease recovery.
- Retry and dead-letter states.
- Lead-level queue grouping in the runner.
- Trace records for AI execution.
- Timeline events for human-readable customer history.
- Stale inbound turn checks in WhatsApp agent path.
- Explicit inline WhatsApp processing policy.
- WhatsApp 24-hour window/template handling.
- Vapi tool secret verification.
- Storage safety checks for hosted/ephemeral runtimes.

The most important production dependency is the queue worker/cron path. If the queue is not running, WhatsApp may receive and store messages but not complete AI replies.

## 21. Current Caveats And Risk Areas

These are the areas most likely to affect real production behavior:

1. Queue and cron health
   - WhatsApp AI replies depend on `AutomationJob` processing.
   - Watch `PENDING`, stale `LEASED`, `FAILED`, and `DEAD_LETTER` jobs.

2. Database schema drift
   - Prisma schema is the source of truth.
   - Production must have migrations/reset SQL applied before routes expecting new fields run.

3. AI model tool support
   - The WhatsApp runtime depends on models reliably calling required tools.
   - Settings validation is important, but runtime traces are still the truth.

4. WhatsApp template compliance
   - Follow-up outside the 24-hour window depends on approved templates or pending-template handling.

5. Knowledge-base readiness
   - RAG depends on document status, chunk count, embedding config, and vector extension support.

6. Vapi server secret and public route access
   - Vapi tools and webhooks must be publicly reachable and correctly authenticated.

7. Storage mode
   - Local storage fallback is useful for development.
   - Production should prefer Supabase Storage or another durable public-safe storage path.

8. Billing
   - Billing schema exists, but Stripe runtime is disabled in the code.
   - This is currently more internal/operator product than self-serve SaaS.

## 22. Best Debug Map

| Symptom | Check first |
| --- | --- |
| WhatsApp received but no reply | `ProviderEvent`, `AutomationJob`, `/api/automation/health`, `AgentTurnTrace`. |
| Reply is generic fallback | `AgentTurnTrace.executedTools`, provider/model logs, `handleIncomingMessage` fallback stages. |
| AI ignored documents | `KnowledgeDocument.status`, `DocumentChunk`, `searchKnowledgeBaseDetailed`, architecture toggles. |
| Images not sent | `BusinessAsset`, asset public URL, `sendBusinessImage` tool execution, WhatsApp media send result. |
| Booking text but no booking | `Booking`, `bookLeadUsingCalendar`, tool result, timeline event. |
| Sequence not moving | `SequenceEnrollment`, `LeadAutomationState`, `/api/cron/sequences`, `executeSequenceNode` logs. |
| Vapi call not reflected | `CallLog`, `ProviderEvent`, `AutomationJob PROCESS_VAPI_RESULT`, `processVapiServerMessage`. |
| Settings save fails | Prisma schema/migrations, selected provider validation, missing env vars. |
| CRM not updating | `CrmConfig`, `CrmSyncLog`, `syncLeadToCrm` result. |

## 23. System Readiness Assessment

The architecture is coherent and app-owned. The strong parts are:

- Workspace-first data model.
- Explicit queue instead of relying only on webhooks.
- Clear lead/conversation/memory separation.
- Server-owned tools for side effects.
- Traceability through `AgentTurnTrace` and timeline events.
- Unified context shared across WhatsApp and Vapi.
- Dashboard control plane for settings, knowledge, assets, sequences, and traces.

The parts that need the most operational discipline are:

- Keeping production schema in sync.
- Keeping queue/cron processing alive.
- Validating real WhatsApp and Vapi credentials, not only local mocks.
- Monitoring failed jobs and traces.
- Ensuring knowledge and asset storage is durable in production.

## 24. One-Page Mental Model

```text
Workspace
  owns settings, prompts, tools, docs, assets, team

Lead
  owns profile, status, score, memory, timeline

Conversation
  owns messages and AI/human handoff state

Webhook
  captures external events and queues durable work

AutomationJob
  makes work reliable and retryable

WhatsApp Agent
  reasons over context and calls server tools

Sequence Engine
  handles timed follow-up and Vapi escalation

Vapi Layer
  handles voice calls but writes back to app state

Knowledge/Assets
  ground answers and visual replies

Bookings/CRM
  convert intent into business outcomes

Dashboard
  controls and audits the whole machine
```

## 25. Final Summary

This system should be understood as a lead-conversion control center. WhatsApp and Vapi are channels, the LLM is a reasoning engine, but the app is the orchestrator. The database holds the truth, the queue holds the work, server-side tools hold the side effects, and the dashboard exposes both control and observability.

For real deployment, the critical path is not adding more prompts. It is proving that the production queue, schema, WhatsApp webhook, AI tool loop, Vapi webhook/tools, knowledge chunks, and traces all work together on the deployed URL.

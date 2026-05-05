# System And Function Summary

Prepared on: 2026-05-05

This document explains the current system in simple language. It is based on the live checkout in this folder.

Snapshot note: the repository was on `main` at commit `3461d6b Fix manual handoff inbox messaging` when this summary was prepared. The working tree also had local uncommitted edits in WhatsApp and AI runtime files, plus temporary root files, so this document describes the local checkout as inspected.

## 1. What This System Is

This is a lead qualification and follow-up system.

In plain language:

- A business connects WhatsApp, Vapi voice calls, AI, knowledge base documents, calendar, and CRM.
- A lead messages the business on WhatsApp.
- The system saves the message, builds context about that lead, asks the AI what to do, and sends a reply.
- If the lead is interested, the system can book a call, enroll the lead in follow-up messages, or hand the lead to a human.
- If the lead does not reply, the system can continue a sequence and eventually trigger a Vapi AI phone call.
- Every important action is stored so the dashboard can show conversations, traces, bookings, calls, follow-up status, and history.

The product is not just a prompt wrapper. It is a workspace-based lead conversion platform with automations, queue jobs, memory, templates, calls, and CRM sync.

## 2. Simple Mental Model

Think of the system as 9 connected parts:

1. Workspace
   - One client/business.
   - Has its own WhatsApp, Vapi, AI, calendar, CRM, prompts, knowledge base, and settings.

2. Lead
   - One customer/prospect.
   - Usually identified by WhatsApp phone number.
   - Has status, score, tags, profile data, memory, messages, calls, bookings, and sequences.

3. Conversation
   - A WhatsApp thread with the lead.
   - Can be AI mode or human handoff mode.

4. Knowledge Base
   - Uploaded text, PDF, CSV, or TXT files.
   - Files are split into chunks and embedded for search.
   - The AI uses this before answering factual business questions.

5. Business Assets
   - Images such as logos, brochures, floor plans, property photos, or visual sales material.
   - The AI can search assets and send the right image on WhatsApp.

6. AI Agent
   - The WhatsApp agent reads the lead context, searches tools when needed, replies to the lead, and updates lead state.
   - The follow-up-template agent helps choose or create approved WhatsApp templates when free-text messages are not allowed.

7. Follow-Up Sequence
   - A flow builder with nodes like wait, send message, scheduled message, AI call, and end.
   - It keeps following up until the lead replies, books, is qualified, or the sequence ends.

8. Automation Job Queue
   - A database-backed queue using `AutomationJob`.
   - Webhooks enqueue jobs.
   - Cron or inline processing leases jobs, runs them, retries failures, and marks dead-letter jobs.

9. Observability
   - `AgentTurnTrace` records prompts, context, tools, final payload, reply text, errors, and fallback usage.
   - `LeadTimelineEvent` records a human-readable history of messages, calls, bookings, handoffs, and state changes.

## 3. Tech Stack

- App framework: Next.js 14 App Router
- Language: TypeScript
- UI: React, Tailwind CSS, Radix UI, React Flow
- Database: Supabase PostgreSQL with pgvector
- ORM: Prisma
- Auth: NextAuth v5 with credentials login
- AI providers: OpenAI, Anthropic, Gemini, GitHub Copilot, GitHub Models, Groq, OpenRouter
- Embeddings: OpenAI or OpenRouter
- WhatsApp: Meta Cloud API
- Voice: Vapi
- Calendar: Google Calendar or Outlook
- CRM: Salesforce, HubSpot, LeadSquared
- Storage: Supabase Storage when configured, local fallback when allowed

## 4. Main Folders

| Folder | Simple Meaning |
| --- | --- |
| `src/app` | Next.js pages and API routes. This is where dashboard screens and backend endpoints live. |
| `src/app/api` | Server endpoints for webhooks, settings, leads, conversations, sequences, Vapi tools, admin, and cron. |
| `src/components` | Dashboard UI components. |
| `src/lib` | Core business logic, integrations, AI, queue, auth, CRM, calendar, WhatsApp, Vapi, and helpers. |
| `src/lib/services/pipeline.ts` | Main orchestration file for lead messaging, booking, sequences, calls, knowledge processing, and CRM sync. |
| `src/lib/automation` | Database queue, job processing, outbound message records, and lead memory updates. |
| `src/lib/ai` | LLM gateway, tool agent, RAG, embeddings, prompt building, qualification, follow-up generation, traces. |
| `prisma` | Database schema and migrations. |
| `supabase` | Supabase reset SQL, migrations, and edge functions. |
| `docs` | Project documentation. |
| `data/demo` | Demo workspace data and test assets. |
| `scripts` | Local seed, demo, user, and test helper scripts. |
| `versions_and_updates` | Older planning and changelog notes. |

## 5. User Roles

| Role | Meaning |
| --- | --- |
| Super admin | Platform owner. Can access `/admin`, manage customers/workspaces, and view system-level pages. |
| Workspace owner/admin | Client workspace operator. Can manage settings, knowledge base, sequences, conversations, assets, and team. |
| Workspace member | Lower-permission workspace user. Can access allowed workspace areas depending on role checks. |
| Lead | External customer/prospect who messages on WhatsApp or receives a Vapi call. |

## 6. Dashboard Screens

| Screen | Path | Purpose |
| --- | --- | --- |
| Login | `/` | Portal login. |
| Super admin | `/admin` and `/admin/*` | Manage platform customers, overview, expenditure, and customer access. |
| Dashboard overview | `/dashboard` | Workspace stats and current activity. |
| Leads | `/dashboard/leads` | Lead list, search, status, and export. |
| Lead detail | `/dashboard/leads/[id]` | Lead profile, timeline, messages, calls, bookings, and sequences. |
| Conversations | `/dashboard/conversations` | WhatsApp inbox. |
| Conversation detail | `/dashboard/conversations/[id]` | Full thread, AI/human mode, manual replies. |
| Sequences | `/dashboard/sequences` | Follow-up sequence list. |
| Sequence editor | `/dashboard/sequences/[id]` | React Flow sequence builder. |
| Knowledge base | `/dashboard/knowledge-base` | Upload and manage documents for RAG. |
| Assets | `/dashboard/assets` | Upload/manage business images and visual assets. |
| Bookings | `/dashboard/bookings` | Scheduled calls/meetings. |
| Analytics | `/dashboard/analytics` | Reporting views. |
| AI traces | `/dashboard/ai-traces` | Inspect AI runs, prompts, tools, failures, and replies. |
| Agents | `/dashboard/agents` | Agent transparency and agent details. |
| Prompt preview | `/dashboard/prompt-preview` | Preview prompt/runtime behavior. |
| Settings | `/dashboard/settings` | Workspace profile, WhatsApp, Vapi, AI, CRM, calendar, and architecture toggles. |
| Team | `/dashboard/team` | Workspace members and invitations. |
| API keys | `/dashboard/api-keys` | Manage workspace API keys. |
| Notifications | `/dashboard/notifications` | Notification preferences. |

## 7. Database Summary

The database is workspace-first. Most records belong to a `Workspace`.

### Workspace And Users

- `User`: login identity.
- `Workspace`: client/business account.
- `WorkspaceMember`: connects users to workspaces with roles.
- `WorkspaceInvitation`: invites users to workspaces.
- `AuditLog`: records admin and user actions.
- `ApiKey`: stores hashed API keys for workspace access.
- `NotificationPreference`: notification settings.
- `SecurityThrottle`: rate-limit and security throttle records.

### Integration Config

- `WhatsAppConfig`: Meta phone number, business account, access token, verify token, webhook secret, embedded signup fields, and token renewal state.
- `WhatsAppTokenRenewalLog`: history of Meta token checks and renewals.
- `VapiConfig`: Vapi API key, phone number, assistant settings, voice, model, transcriber, custom keywords, and assistant sync status.
- `AIConfig`: chat provider, model, API key, embedding provider/model/key, GitHub connection fields, WhatsApp prompt, and follow-up prompt.
- `CalendarConfig`: Google/Outlook calendar credentials.
- `CrmConfig`: CRM provider credentials, sync settings, field mapping, and minimum score.

### Lead And Conversation Data

- `Lead`: customer/prospect with WhatsApp phone, status, score, tags, metadata, and profile fields.
- `Conversation`: WhatsApp or AI-call conversation; includes `isAiEnabled` for human handoff.
- `Message`: individual user/assistant/system message.
- `OutboundMessage`: every outbound WhatsApp/manual/template/image send record and delivery status.
- `BusinessAsset`: workspace image assets with public token and usage metadata.
- `LeadMemory`: compressed durable memory for a lead.
- `LeadTimelineEvent`: readable event history.

### WhatsApp Templates

- `WhatsAppTemplate`: local/remote Meta template definitions, status, variables, rejection reason, and agent-generated metadata.
- `WhatsAppTemplateLearning`: lessons the template agent stores after validation or Meta rejection.

### Automation And Tracing

- `Sequence`: follow-up flow.
- `SequenceNode`: individual flow node.
- `SequenceEnrollment`: one lead running through one sequence.
- `LeadAutomationState`: current automation state for a lead.
- `AutomationJob`: queue item.
- `ProviderEvent`: deduped webhook/provider event.
- `AgentTurnTrace`: full AI turn trace for debugging.

### Calls, Bookings, RAG, CRM, Billing

- `CallLog`: Vapi call status, transcript, recording, summary, outcome.
- `Booking`: calendar booking created from WhatsApp, Vapi, or manual flow.
- `KnowledgeBase`, `KnowledgeDocument`, `DocumentChunk`: RAG document storage and vector chunks.
- `CrmSyncLog`: CRM create/update attempts and results.
- `Subscription`, `UsageRecord`: billing-related schema still exists, but active billing is disabled in code.

## 8. Main Flows

### Flow A: Incoming WhatsApp Message

1. Meta sends a webhook to `/api/webhooks/whatsapp`.
2. The route verifies the webhook and signature.
3. It parses messages and delivery statuses.
4. For a new inbound message:
   - Finds or creates the lead.
   - Finds or creates the conversation.
   - Stores the incoming message.
   - Records a timeline event.
   - Marks the message as read in WhatsApp.
   - Cancels active follow-up sequences because the lead replied.
   - Updates `LeadAutomationState`.
5. If the conversation is still in AI mode:
   - Creates or updates an `AgentTurnTrace`.
   - Enqueues an `AutomationJob` of type `PROCESS_INBOUND_MESSAGE`.
   - Uses queue-first processing by default.
   - Optionally processes jobs inline only when the operator override is enabled.
   - Kicks the cron worker so queued jobs can be picked up quickly.
6. The job runs `handleIncomingMessage`.
7. `handleIncomingMessage` builds context, runs the WhatsApp tool-agent, sends the reply, updates the lead, and records trace data.

### Flow B: WhatsApp AI Reply

1. `handleIncomingMessage` loads workspace AI config, WhatsApp config, workspace profile, and agent architecture.
2. It builds unified context:
   - Recent messages.
   - Lead profile.
   - Lead memory.
   - Interaction memory.
   - Vapi call context.
   - Knowledge base matches.
   - Business assets.
   - Current time and timezone.
3. It prepares the WhatsApp tool-agent.
4. It may take deterministic fast paths:
   - Memory recall replies.
   - Business asset/image replies.
   - Simple greeting or short reply handling.
5. Otherwise it runs `runToolAgent`.
6. The agent can call tools:
   - `lookupInteractionMemory`
   - `lookupKnowledgeBase`
   - `listBusinessAssets`
   - `sendBusinessImage`
   - `bookCustomerAppointment`
   - `requestHumanHandoff`
   - `enrollDefaultFollowUpSequence`
   - `replyToLead`
   - `finalizeConversationTurn`
7. The system sends the WhatsApp text/image, updates lead status and score, records outbound message, refreshes memory, and writes trace data.
8. If the tool-agent fails, the code attempts a direct qualification fallback, then a technical fallback if needed.

### Flow C: Human Handoff Inbox

1. A dashboard user opens a conversation.
2. They can toggle AI mode off.
3. When AI is off:
   - Incoming lead messages are stored but not sent to the AI.
   - The lead state becomes `HANDOFF_REQUIRED`.
   - The human can send a manual reply.
4. Manual replies are sent through WhatsApp when credentials exist, or recorded only if sending is not possible.
5. Every handoff and manual message is recorded in timeline, outbound records, audit logs, and memory.

### Flow D: Follow-Up Sequence

1. A sequence is built in `/dashboard/sequences/[id]`.
2. It is saved as React Flow data plus `SequenceNode` rows.
3. `startSequence` finds the trigger node and starts the first connected step.
4. `executeSequenceNode` runs the current node:
   - `WAIT`: stores the next node and execute time in enrollment metadata.
   - `SEND_MESSAGE`: sends a WhatsApp follow-up.
   - `SCHEDULED_MESSAGE`: cron sends it at the scheduled time.
   - `AI_CALL`: triggers Vapi call.
   - `END`: completes the sequence.
5. `/api/cron/sequences` checks for due enrollments and advances them.
6. If the lead becomes qualified, booked, or converted, the sequence completes/skips follow-up messages.

### Flow E: WhatsApp 24-Hour Window And Templates

WhatsApp free-text follow-up is only safe inside the 24-hour customer service window.

When a follow-up is outside that window:

1. The system checks if an approved template is configured.
2. If no approved template exists and the architecture requires one, the follow-up-template agent runs.
3. The template agent:
   - Inspects existing templates.
   - Uses an approved template if one fits.
   - Drafts a new Meta template if needed.
   - Submits it to Meta.
   - Records learnings after failures/rejections.
   - Finalizes a delivery plan.
4. If a template is pending approval, the enrollment is rescheduled.
5. If a template is approved, variables are generated and the template is sent.
6. If the agent cannot produce a valid plan, the system can mark human handoff.

### Flow F: Vapi AI Voice Call

1. A sequence or job calls `triggerAICall`.
2. The system loads the lead, workspace, Vapi config, and architecture.
3. If needed, it provisions or updates a saved Vapi assistant.
4. It builds assistant overrides with:
   - Lead profile.
   - Current conversation.
   - Lead memory.
   - Prior call context.
   - Knowledge labels.
   - Business profile.
5. It starts the Vapi call.
6. It stores a `CallLog`.
7. Vapi sends events to `/api/webhooks/vapi`.
8. The webhook queues `PROCESS_VAPI_RESULT`.
9. `processVapiServerMessage` updates call status, transcript, recording, summary, outcome, lead status, booking, automation state, timeline, and memory.

### Flow G: Vapi Tools

Vapi can call backend tools during the voice call:

- `/api/vapi/tools/rag`: search the knowledge base.
- `/api/vapi/tools/interaction-memory`: fetch prior messages, calls, bookings, and lead memory.
- `/api/vapi/tools/book`: create a booking.
- `/api/vapi/tools/handoff`: request human handoff.
- `/api/vapi/tools/lead-status`: update lead status.

All Vapi tool routes use `VAPI_SERVER_SECRET`.

### Flow H: Knowledge Base

1. Admin uploads text or a file in the dashboard.
2. `/api/knowledge-base/upload` validates auth, role, file size, file type, rate limit, storage, and embedding config.
3. The file/content becomes a `KnowledgeDocument`.
4. `processKnowledgeDocument` runs the correct processor:
   - Text.
   - PDF.
   - CSV.
   - TXT.
5. The RAG layer splits text into chunks.
6. Embeddings are generated.
7. Chunks are stored as pgvector rows.
8. During AI conversations, `searchKnowledgeBaseDetailed` retrieves relevant chunks.

### Flow I: Booking

1. WhatsApp AI, Vapi tool, Vapi analysis, or manual code calls `bookLeadUsingCalendar`.
2. The system checks for an existing future confirmed booking.
3. It loads active calendar config.
4. If calendar is configured, it uses Google or Outlook.
5. If no calendar is configured, it uses a local fallback slot.
6. It creates a `Booking`.
7. It updates lead status to `BOOKED`.
8. It completes active sequences for that lead.
9. It records timeline events.
10. It triggers CRM sync if configured.
11. It refreshes lead memory.

### Flow J: CRM Sync

1. `syncLeadToCrm` loads CRM config and lead.
2. It checks whether sync is active and allowed for the trigger.
3. It checks score threshold for qualified leads.
4. It creates or updates a CRM lead/contact.
5. It writes `CrmSyncLog`.
6. Supported providers are Salesforce, HubSpot, and LeadSquared.

### Flow K: Settings Save

The settings API handles:

- WhatsApp credentials and Meta token renewal.
- Vapi credentials and assistant provisioning.
- AI provider/model/key validation.
- Embedding provider/model/key validation.
- Knowledge base reindexing when embedding settings change.
- Workspace business profile and agent architecture.
- CRM and calendar settings.

## 9. API Route Summary

### Public Or Provider Routes

| Route | Purpose |
| --- | --- |
| `/api/webhooks/whatsapp` | Meta webhook verification, inbound WhatsApp messages, delivery status updates, AI job queueing. |
| `/api/webhooks/vapi` | Vapi server events, call status, tool-call reports, end-of-call reports. |
| `/api/cron/sequences` | Scheduled sequence worker, automation job worker, WhatsApp token renewal. |
| `/api/vapi/tools/*` | Tool endpoints callable by Vapi. |
| `/api/assets/public/[token]` | Public access for local business assets. |
| `/api/auth/*` | NextAuth auth routes. |

### Workspace Routes

| Route Group | Purpose |
| --- | --- |
| `/api/dashboard` and `/api/dashboard/activity` | Dashboard stats and live activity. |
| `/api/leads` and `/api/leads/[id]` | Lead list, detail, update, export. |
| `/api/conversations` and `/api/conversations/[id]` | Conversation inbox, thread detail, AI/human toggle, manual reply. |
| `/api/sequences` and `/api/sequences/[id]` | Sequence CRUD and validation. |
| `/api/templates` | WhatsApp template CRUD and management. |
| `/api/knowledge-base` and `/api/knowledge-base/upload` | Knowledge base list/create/upload/process. |
| `/api/assets` | Business asset list/create/upload. |
| `/api/bookings` | Booking list. |
| `/api/settings` | Workspace, WhatsApp, Vapi, AI, calendar, CRM, and architecture settings. |
| `/api/analytics` | Analytics data. |
| `/api/ai-traces` and `/api/ai-traces/[traceId]` | AI trace list/detail. |
| `/api/agents/[agentId]` | Agent transparency detail. |
| `/api/team` and `/api/team/*` | Team members and invitations. |
| `/api/api-keys` | API key management. |
| `/api/notifications` | Notification settings. |
| `/api/workspaces` and `/api/workspaces/switch` | Workspace CRUD and active workspace switch. |

### Admin Routes

| Route Group | Purpose |
| --- | --- |
| `/api/admin/metrics` | Super-admin metrics. |
| `/api/admin/customers` and nested routes | Customer/workspace management. |
| `/api/admin/system-health` | Health/status view. |
| `/api/admin/expenditure` | Cost/expenditure reporting. |

### Integration Routes

| Route Group | Purpose |
| --- | --- |
| `/api/integrations/whatsapp/metadata` | WhatsApp integration metadata and setup helpers. |
| `/api/whatsapp/embedded-signup` | Meta embedded signup exchange/save. |
| `/api/integrations/vapi/metadata` | Vapi setup metadata. |
| `/api/integrations/ai/metadata` | AI provider/model metadata. |
| `/api/integrations/github/*` | GitHub Models/Copilot token/device connection. |
| `/api/crm` and `/api/crm/sync` | CRM config and sync. |
| `/api/twilio/*` | Twilio number helper routes. |

## 10. Important Function Summary

This section lists the important system-level functions. Tiny internal helpers are grouped by what they support.

### Core Orchestration: `src/lib/services/pipeline.ts`

| Function | Simple Meaning |
| --- | --- |
| `handleIncomingMessage` | Main WhatsApp AI brain. Loads config and context, runs the tool-agent, sends/records the reply, updates lead state, traces, memory, bookings, sequences, and CRM as needed. |
| `bookLeadUsingCalendar` | Creates a booking using Google/Outlook or local fallback slots, updates lead to booked, completes sequences, records timeline, syncs CRM, refreshes memory. |
| `enrollInDefaultSequence` | Puts a lead into the active default sequence and starts it. |
| `startSequence` | Starts a sequence from the trigger node and moves to the first real node. |
| `executeSequenceNode` | Runs one sequence node: wait, send message, scheduled message, AI call, or end. Handles template rules, AI follow-ups, assets, and failures. |
| `triggerAICall` | Starts a Vapi outbound call for a lead, provisions assistant if needed, builds context, creates call log, updates automation state. |
| `processKnowledgeDocument` | Converts a knowledge document into searchable chunks and embeddings. Handles text, PDF, CSV, and TXT. |
| `syncLeadToCrm` | Creates or updates a lead/contact in the configured CRM and stores sync logs. |
| `cancelSequencesOnReply` | Cancels active follow-up sequences when the lead replies on WhatsApp. |

### Automation Queue: `src/lib/automation`

| Function | Simple Meaning |
| --- | --- |
| `enqueueAutomationJob` | Adds a job to the database queue, with dedupe support. |
| `leaseDueAutomationJobs` | Finds due jobs and leases them so only one worker processes them. |
| `leaseAutomationJobsByIds` | Leases specific jobs by ID, used for webhook inline processing. |
| `completeAutomationJob` | Marks a job as succeeded. |
| `failAutomationJob` | Retries a failed job or marks it dead-letter after attempts run out. Also records trace/timeline failures. |
| `touchLeadAutomationState` | Creates or updates the current automation status for a lead. |
| `recordProviderEvent` | Saves provider webhook events with dedupe protection. |
| `markProviderEventProcessed` | Marks a provider event as handled. |
| `markProviderEventFailed` | Marks a provider event as failed. |
| `processAutomationJob` | Dispatches each job type to the right function, such as WhatsApp processing, sequence advancement, Vapi result processing, booking, template sync, or CRM sync. |
| `processDueAutomationJobsBatch` | Leases and processes a batch of due jobs. |
| `processAutomationJobsByIds` | Processes selected jobs directly. |
| `kickAutomationQueueProcessing` | Calls the cron endpoint in the background to process queued work. |
| `createOutboundMessageRecord` | Stores an outbound message and timeline event. |
| `updateOutboundMessageStatus` | Updates sent/delivered/read/failed status from WhatsApp delivery webhooks. |
| `recordLeadTimelineEvent` | Adds a readable event to the lead timeline. |
| `refreshLeadMemory` | Rebuilds compressed lead memory from recent messages, calls, bookings, and state. |

### AI And Context: `src/lib/ai`

| Function | Simple Meaning |
| --- | --- |
| `buildUnifiedContext` | Builds the shared context used by WhatsApp AI, follow-up AI, and Vapi. |
| `formatContextForPrompt` | Converts unified context into prompt text. |
| `chatCompletion` | Main LLM gateway for non-tool chat calls. |
| `generateEmbedding` / `generateEmbeddings` | Create vector embeddings for RAG search. |
| `resolveChatConfig` | Chooses provider/model/key for chat, including workspace, environment, mock, and GitHub token logic. |
| `resolveGitHubModelsAccessToken` | Refreshes or selects GitHub Copilot/GitHub Models runtime token. |
| `resolveEmbeddingConfig` | Chooses provider/model/key for embeddings. |
| `runToolAgent` | Runs a provider-specific tool-calling agent. Supports OpenAI-compatible providers, Anthropic, Gemini, GitHub, and mock mode. |
| `buildWhatsAppChatAgentToolGuidance` | Writes the WhatsApp agent's tool-use rules. |
| `createWhatsAppChatAgentTools` | Builds the tools the WhatsApp agent can use. |
| `qualifyLead` | Older/direct qualification path that returns lead score, status, reasoning, and reply. |
| `generateFollowUp` | Creates AI follow-up message text for sequences. |
| `runFollowUpTemplateAgent` | Decides how to handle WhatsApp templates outside the 24-hour window. |
| `processTextDocument` | Splits text into chunks and stores embeddings. |
| `processPDFDocument` | Extracts PDF text and processes it. |
| `processCSVDocument` | Converts CSV rows into searchable text chunks. |
| `processTXTDocument` | Processes plain text files. |
| `searchKnowledgeBaseDetailed` | Searches pgvector chunks and returns detailed matches. |
| `searchKnowledgeBase` | Simpler knowledge search wrapper. |
| `formatKnowledgeMatches` | Turns search results into readable context for AI. |

### WhatsApp: `src/lib/whatsapp*.ts`

| Function | Simple Meaning |
| --- | --- |
| `createWhatsAppClient` | Creates a Meta WhatsApp client or mock client. |
| `WhatsAppClient.sendTextMessage` | Sends free-text WhatsApp message. |
| `WhatsAppClient.sendTemplateMessage` | Sends approved Meta template. |
| `WhatsAppClient.sendImageMessage` | Sends image by public URL. |
| `WhatsAppClient.markAsRead` | Marks inbound WhatsApp message as read. |
| `WhatsAppClient.verifyWebhookSignature` | Verifies Meta webhook signature. |
| `WhatsAppClient.parseWebhook` | Extracts messages from Meta webhook body. |
| `normalizeInboundWhatsAppMessage` | Converts text, media, location, contacts, buttons, reactions, etc. into AI-safe display/processing text. |
| `renewDueWhatsAppAccessTokens` | Cron task for checking/renewing Meta access tokens. |
| `checkAndRenewWhatsAppAccessToken` | Checks one token and exchanges it when possible. |
| `syncMetaTemplatesForWorkspace` | Pulls template status/details from Meta. |
| `validateTemplateDraft` | Checks whether a template draft is valid before submission. |
| `createAgentGeneratedTemplateDraft` | Saves a draft created by the template agent. |
| `recordTemplateLearning` | Stores lessons about template failures/rejections. |
| `renderTemplateLearningMarkdown` | Converts template lessons into prompt context. |
| `submitTemplateToMeta` | Sends a local template draft to Meta for approval. |
| `syncTemplateStatus` | Updates one template's current Meta status. |
| `isWithin24HourWindow` | Checks if free-text WhatsApp is allowed for a lead. |
| `generateTemplateVariables` | Uses AI/context to fill template variables. |
| `sendTemplateMessage` | Sends a template and records related data. |

### Vapi: `src/lib/vapi.ts`, `src/lib/vapi-events.ts`, `src/app/api/vapi/tools/*`

| Function | Simple Meaning |
| --- | --- |
| `createVapiCall` | Starts a Vapi outbound call. |
| `getVapiCall` | Fetches call data and analysis from Vapi. |
| `provisionWorkspaceVapiAssistant` | Creates or updates a saved Vapi assistant for the workspace. |
| `buildOutboundAssistantOverrides` | Adds lead and conversation context to an outbound call. |
| `buildBrowserAssistant` | Creates a small browser test assistant. |
| `verifyVapiRequest` | Validates Vapi webhook/tool secret. |
| `buildVoiceMessageTemplates` | Builds first/voicemail/end-call messages. |
| `buildVoicePromptTemplate` | Builds the full Vapi system prompt. |
| `buildVoiceBasePromptTemplate` | Builds base voice prompt with lead/context variables. |
| `buildVoiceToolRules` | Describes when the voice agent should use each tool. |
| `processVapiServerMessage` | Processes Vapi status updates and end-of-call reports. |
| Vapi RAG tool route | Lets voice agent search knowledge base. |
| Vapi memory tool route | Lets voice agent fetch prior interaction history. |
| Vapi booking tool route | Lets voice agent create a booking. |
| Vapi handoff tool route | Lets voice agent request human handoff. |
| Vapi lead-status tool route | Lets voice agent update lead state. |

### Settings, Workspace, Auth

| Function | Simple Meaning |
| --- | --- |
| `getCurrentUser` | Reads current NextAuth user. |
| `requireUser` | Redirects if no user is logged in. |
| `getCurrentWorkspace` | Finds the active or first workspace for a user. |
| `getWorkspaceForAPI` | API-safe workspace lookup without redirects. |
| `getWorkspaceMembershipWithRole` | Checks workspace role permissions. |
| `getWorkspaceBusinessProfile` | Reads business profile from workspace metadata. |
| `getWorkspaceAgentArchitecture` | Reads feature toggles for orchestration, WhatsApp, follow-up, and Vapi. |
| `getWorkspaceVapiManagementMode` | Checks whether Vapi assistant is managed in app or manually in Vapi. |
| `mergeWorkspaceMetadataWithBusinessProfile` | Safely updates workspace metadata. |
| Settings `GET` route | Returns redacted workspace integration settings and effective runtime state. |
| Settings `PUT` route | Saves WhatsApp, Vapi, AI, workspace, calendar, CRM, and architecture sections. |

### Business Assets

| Function | Simple Meaning |
| --- | --- |
| `uploadBusinessAssetFile` | Validates and stores image assets. |
| `generateBusinessAssetPublicToken` | Creates a token for public local asset access. |
| `listWorkspaceAssetCatalog` | Searches active image assets. |
| `buildAssetCatalogText` | Formats assets for AI prompts. |
| `buildBusinessAssetPublicUrl` | Builds public URL for local or remote assets. |
| `sendBusinessAssetMessage` | Sends a selected asset image through WhatsApp and records it. |

### Calendar And CRM

| Function | Simple Meaning |
| --- | --- |
| `createCalendarClient` | Creates Google, Outlook, or mock calendar client. |
| `GoogleCalendarClient` | Finds Google free slots, creates Meet events, cancels events. |
| `OutlookCalendarClient` | Finds Outlook free slots, creates Teams events, cancels events. |
| `MockCalendarClient` | Local fallback calendar client. |
| `createCrmClient` | Creates Salesforce, HubSpot, LeadSquared, or mock CRM client. |

## 11. Current Feature Toggles

Workspace metadata controls the agent architecture.

Default orchestration toggles:

- Use lead memory.
- Use knowledge base.
- Use business assets.
- Use temporal context.
- Require approved template outside the WhatsApp 24-hour window.

Default WhatsApp qualification toggles:

- Qualification enabled.
- Knowledge lookup allowed.
- Asset selection allowed.
- Auto-booking allowed.
- Default sequence enrollment allowed.
- Human handoff allowed.
- CRM sync on qualified allowed.

Default WhatsApp follow-up toggles:

- Follow-up enabled.
- AI free-text follow-up allowed.
- Template variable generation allowed.
- Asset selection allowed.
- Template sending outside 24 hours allowed.
- Human handoff allowed.

Default Vapi voice toggles:

- Voice enabled.
- Knowledge tool allowed.
- Booking tool allowed.
- Human handoff tool allowed.
- Lead status tool allowed.
- End-call tool allowed.

## 12. Runtime And Reliability Notes

- The WhatsApp webhook has `maxDuration = 60`.
- The sequence cron endpoint has `maxDuration = 60`.
- The knowledge upload endpoint has `maxDuration = 300`.
- Webhooks record `ProviderEvent` rows to avoid duplicate processing.
- Queue jobs can be `PENDING`, `LEASED`, `SUCCEEDED`, `FAILED`, or `DEAD_LETTER`.
- Jobs use leases so expired `LEASED` work can be picked up later.
- WhatsApp inbound jobs use high retry count and trace connection.
- The webhook defaults to queue-first AI processing.
- Inline processing is available only through explicit environment variables.
- If a queue kick fails and inline fallback is disabled, the trace records that the worker is still expected to process the job.
- AI traces are the best place to debug prompt, context, tool, and fallback behavior.
- Lead timeline is the best place to understand customer-facing history.

## 13. Current Limits Or Important Caveats

- Stripe billing is disabled in code. `src/lib/stripe.ts` throws for Stripe customer, checkout, and portal functions. The active plan is effectively `internal`.
- The Prisma schema includes billing tables, but this deployment is not a self-serve SaaS billing flow right now.
- Calendly is listed as a calendar provider enum, but `createCalendarClient` throws that Calendly is not yet available.
- The app uses NextAuth for auth. Supabase is used for database/storage, not as the main auth boundary.
- Database tables are provisioned by Prisma migrations or Supabase SQL. A Next.js build does not create tables automatically.
- WhatsApp template approval depends on Meta; pending templates can delay sequence delivery.
- Vapi events are queued and processed asynchronously, so call outcome updates may appear after the webhook is received.
- Local file fallback exists for assets/knowledge storage when allowed, but production should prefer configured Supabase Storage.

## 14. Where To Look For Common Questions

| Question | Look Here |
| --- | --- |
| Why did WhatsApp not reply? | `/dashboard/ai-traces`, `AutomationJob`, `ProviderEvent`, `src/app/api/webhooks/whatsapp/route.ts`, `src/lib/services/pipeline.ts`. |
| Why did the AI say something? | `AgentTurnTrace` and `src/lib/ai/chat-agent-tools.ts`. |
| Why did a sequence stop? | `SequenceEnrollment.metadata`, `LeadAutomationState`, `src/lib/services/pipeline.ts`, `/api/cron/sequences`. |
| Why did a template not send? | `WhatsAppTemplate`, `WhatsAppTemplateLearning`, template agent trace, Meta status sync. |
| Why did a Vapi call not update the lead? | `CallLog`, `ProviderEvent`, `AutomationJob` type `PROCESS_VAPI_RESULT`, `src/lib/vapi-events.ts`. |
| Why did booking fail? | `Booking`, calendar config, `bookLeadUsingCalendar`, Vapi/WhatsApp tool output. |
| Why did knowledge search fail? | `KnowledgeDocument.status`, `DocumentChunk`, embedding config, `src/lib/ai/rag.ts`. |
| Why did CRM sync fail? | `CrmConfig`, `CrmSyncLog`, `syncLeadToCrm`. |
| What settings control agent behavior? | `/dashboard/settings`, `workspace.metadata.agentArchitecture`, `src/lib/workspace-profile.ts`. |

## 15. One-Sentence System Summary

This system turns WhatsApp and voice conversations into a controlled lead-conversion pipeline: it stores every message, gives AI the right business context and tools, follows up through sequences, books appointments, escalates to humans when needed, and leaves traceable records for operators to inspect.

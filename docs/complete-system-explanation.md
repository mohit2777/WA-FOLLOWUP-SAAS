# Complete System Explanation

Prepared on: 2026-05-05

This document explains the current app in simple operating language, based on the live checkout. It is written for a founder/operator who needs to understand what the system does, what each layer controls, which functions are involved, and how the WhatsApp chatbot, follow-ups, Vapi calls, knowledge base, tools, and dashboard fit together.

## 1. Overview

- This is a lead qualification and follow-up system for WhatsApp-inbound-heavy businesses.
- It is built around workspaces, where each workspace represents one client/business with its own data, settings, prompts, WhatsApp number, Vapi assistant, knowledge base, assets, and automation rules.
- It is connected to PostgreSQL through Prisma; in production this is expected to be Supabase Postgres with pgvector, while a VPS/local Postgres can also work if migrations and storage are configured correctly.
- It uses Meta WhatsApp Cloud API for inbound messages, outbound free-text replies, templates, media replies, read receipts, and delivery status updates.
- It uses Vapi for AI phone calls, call transcripts, summaries, call outcome tracking, and voice-agent tools such as RAG lookup, booking, handoff, lead status update, and interaction memory lookup.
- It is hosted as a Next.js 14 app, usually on Vercel, but the architecture can run on a VPS if cron, environment variables, public URLs, database, and storage are handled correctly.
- It is not only a prompt wrapper; it is a full app-owned orchestration system with database state, queue jobs, retries, traces, tools, memory, bookings, sequences, and CRM sync.
- The most important runtime path is: WhatsApp webhook receives a message, stores it, queues an automation job, builds AI context, lets the agent use tools, sends the reply, updates lead state, and records traces.
- The dashboard is the operator control center: it manages leads, inbox, knowledge base, assets, sequences, bookings, analytics, AI settings, Vapi settings, prompt previews, agent architecture, and traces.
- The business goal is simple: respond fast, qualify properly, remember context, answer with knowledge, send helpful assets, book calls/site visits, and keep following up until the lead converts or exits.

## 2. Product Mental Model

- Workspace means one business account, such as a real-estate agency or property-management brand.
- Lead means one customer or prospect, usually identified first by WhatsApp phone number.
- Conversation means the WhatsApp thread that the business or AI uses to talk with that lead.
- Message means each saved inbound or outbound chat message inside a conversation.
- AIConfig means the selected chat provider, chat model, embedding provider, embedding model, API credentials, and editable prompt fields for a workspace.
- VapiConfig means the voice assistant credentials, phone number, model, voice, transcriber, prompt, first message, voicemail message, and assistant sync state.
- KnowledgeBase, KnowledgeDocument, and DocumentChunk are the RAG layer that lets AI answer from uploaded PDFs, CSVs, TXT files, and raw text.
- BusinessAsset means an image asset such as a logo, project photo, map, floor plan, brochure visual, or ad creative that can be selected and sent on WhatsApp.
- AutomationJob is the database queue that makes processing reliable by leasing work, retrying failures, and avoiding duplicate work.
- AgentTurnTrace is the truth table for AI behavior: it stores prompts, model, context, tools, executed tools, final reply, payload, diagnostics, and errors.

## 3. Runtime Architecture

- The frontend and backend live in one Next.js 14 App Router application.
- Dashboard screens live under `src/app/(dashboard)/dashboard`.
- API routes live under `src/app/api`, including webhooks, settings, integrations, leads, conversations, assets, knowledge base, templates, sequences, cron, and Vapi tools.
- Core business orchestration lives mostly in `src/lib/services/pipeline.ts`.
- Database access is centralized through Prisma in `src/lib/db.ts` and the schema in `prisma/schema.prisma`.
- AI provider calls are abstracted through `src/lib/ai/llm.ts` for normal chat/embedding calls and `src/lib/ai/chat-agent.ts` for tool-calling agents.
- Context assembly lives in `src/lib/ai/context.ts`, which combines messages, lead profile, memory, calls, temporal context, business assets, and RAG matches.
- Queue behavior lives in `src/lib/automation/jobs.ts`, `src/lib/automation/process.ts`, and `src/lib/automation/runner.ts`.
- WhatsApp provider behavior is split between webhook handling, low-level WhatsApp client code, inbound normalization, templates, outbound records, and token renewal.
- Vapi behavior is split between assistant provisioning, call creation, webhook processing, and provider-callable tool endpoints.

## 4. Database And Source Of Truth

- PostgreSQL is the source of truth for users, workspaces, leads, conversations, messages, settings, jobs, traces, calls, bookings, knowledge, assets, and CRM sync logs.
- Prisma schema defines all app-owned tables and enums, so migrations must be applied before production code uses new fields.
- Supabase Postgres is used because it supports hosted Postgres, pgvector, and storage integration.
- pgvector is required for embedding-based knowledge search through `DocumentChunk.embedding`.
- `Workspace` is the top-level tenant model and has relations to most runtime tables.
- `Lead` is unique by `workspaceId + whatsappPhone`, so the same phone can exist separately in different workspaces.
- `Conversation` owns messages and has `isAiEnabled`, which controls whether AI can reply or a human owns the thread.
- `AutomationJob` owns durable background work and is essential for reliability under serverless limits.
- `ProviderEvent` dedupes provider webhooks so duplicate WhatsApp or Vapi events do not mutate state repeatedly.
- `AgentTurnTrace` is the main AI observability table and should be checked whenever the chatbot fails, gets slow, skips tools, or sends a bad reply.

## 5. Auth, Roles, And Workspace Access

- The app uses NextAuth for authentication.
- `User` stores login identity, email, hashed password, super-admin status, and membership relations.
- `WorkspaceMember` connects a user to a workspace with a role.
- Roles are `OWNER`, `ADMIN`, and `MEMBER`.
- Super admins can access platform admin surfaces such as customer management and test simulator.
- Workspace admins can manage settings, AI, sequences, knowledge base, assets, API keys, and other operational controls.
- Workspace members can access lower-risk pages such as overview, leads, inbox, bookings, analytics, and notifications.
- API routes must verify either the current user session, workspace membership, super-admin role, provider signature, or bearer secret depending on the route.
- Public provider routes, such as WhatsApp webhooks and Vapi tool calls, must not depend on browser sessions; they use provider signatures or secrets instead.
- Auth and permissions protect customer data, but provider routes still need their own verification because they are intentionally reachable from outside.

## 6. Dashboard Navigation And Control Surfaces

- `/dashboard` shows workspace overview, KPI cards, recent leads, upcoming bookings, and the live activity card.
- `/dashboard/leads` lists leads, search/filter results, statuses, and export surfaces.
- `/dashboard/leads/[id]` shows one lead profile, history, bookings, calls, sequences, conversation ownership, and action buttons.
- `/dashboard/conversations` is the WhatsApp inbox with active threads, search, filters, and AI/human ownership state.
- `/dashboard/conversations/[id]` is the live thread where operators can send manual replies, re-enable AI, hand off to human mode, and update lead status.
- `/dashboard/bookings` shows scheduled meetings created by WhatsApp AI, Vapi tools, or manual booking flows.
- `/dashboard/sequences` and `/dashboard/sequences/[id]` manage automated follow-up flows with nodes such as wait, send message, scheduled message, AI call, and end.
- `/dashboard/knowledge-base` manages RAG libraries, uploaded documents, labels, usage guides, chunking, and document readiness.
- `/dashboard/assets` manages image assets the AI can select and send, including title, description, usage guide, tags, and active state.
- `/dashboard/settings`, `/dashboard/agents`, `/dashboard/ai-traces`, and `/dashboard/prompt-preview` together control and explain the AI runtime.

## 7. Settings Layer

- Settings are saved through `src/app/api/settings/route.ts`.
- The WhatsApp section stores phone number ID, business account ID, access token, verify token, webhook secret, display phone number, active state, and token-renewal metadata.
- The Vapi section stores API key, public key, phone number ID, assistant ID/name, model provider/model, voice, transcriber, language, messages, and system prompt.
- The AI section stores chat provider, chat model, API key, embedding provider, embedding model, embedding API key, chat prompt, follow-up prompt, and GitHub connection metadata.
- The workspace section stores business profile fields inside workspace metadata.
- The architecture section stores tool/capability toggles inside workspace metadata.
- Saving AI settings validates that the selected model can complete the WhatsApp agent tool flow before accepting the config.
- Saving embedding settings can trigger knowledge-base reindexing when provider/model/credentials change.
- Saving Vapi settings can provision or update the Vapi assistant unless the workspace is set to manage Vapi manually in the Vapi dashboard.
- Settings is the editable source of truth, while Prompt Preview and Agent pages are transparency surfaces, not separate prompt sources.

## 8. Business Profile Layer

- Business profile is stored in `Workspace.metadata`, not as a separate table.
- It includes description, business type, target audience, offer summary, value proposition, tone guidelines, booking instructions, escalation instructions, supported languages, prohibited claims, and timezone.
- `getWorkspaceBusinessProfile` reads the normalized business profile for runtime use.
- `mergeWorkspaceMetadataWithBusinessProfile` writes profile updates without deleting unrelated metadata.
- The profile is injected into WhatsApp and Vapi prompts through `composeChannelSystemPrompt`.
- The profile tells the AI what the business is, who it serves, how it should sound, and what it must avoid claiming.
- For a real-estate workspace, this is where the brand should be framed as a calm advisory business rather than a generic broker.
- Booking instructions help both WhatsApp and Vapi decide how to schedule or ask for missing slot details.
- Escalation instructions help the AI decide when to hand off to a human.
- Prohibited claims are important because they prevent hallucinated guarantees, exact prices, legal promises, or unsupported availability claims.

## 9. Agent Architecture Toggles

- Architecture settings live in workspace metadata and are edited through `AgentArchitecturePanel`.
- Shared orchestration toggles control durable lead memory, knowledge base usage, business assets, temporal context, and approved-template requirements.
- WhatsApp qualification toggles control whether inbound AI is enabled and whether it can use knowledge lookup, asset selection, auto booking, sequence enrollment, human handoff, and CRM sync on qualification.
- WhatsApp follow-up toggles control AI-generated free text, template-variable generation, asset selection, template sending outside the 24-hour window, and human handoff.
- Vapi voice toggles control knowledge tools, booking tool, human handoff tool, lead-status tool, and end-call tool.
- These toggles do not only change UI; they change which tools and context the runtime exposes to the agent.
- If WhatsApp qualification is disabled, inbound AI handling should pause and the lead moves toward human handling.
- If knowledge base is disabled, factual answers should not pretend RAG is available.
- If business assets are disabled, the AI should not try to select or send images.
- These toggles are a safety layer because they let an operator narrow AI autonomy without rewriting prompts.

## 10. WhatsApp Inbound Webhook

- The inbound webhook is `POST /api/webhooks/whatsapp`.
- It reads the raw body and parses Meta WhatsApp webhook payloads.
- It verifies the provider signature per phone number using the workspace webhook secret.
- It handles delivery status updates and inbound messages in the same route but as separate branches.
- It records provider events through `ProviderEvent` to dedupe external event IDs.
- It normalizes inbound WhatsApp messages through `normalizeInboundWhatsAppMessage`.
- It creates or finds the lead by workspace and WhatsApp phone number.
- It creates or finds the active WhatsApp conversation.
- It stores the inbound message in `Message` with metadata for non-text/media messages.
- If AI is enabled and the message is eligible, it creates an `AgentTurnTrace`, enqueues a `PROCESS_INBOUND_MESSAGE` job, and leaves AI work to the queue by default. Inline webhook processing is an explicit operator override.

## 11. WhatsApp Message Processing Pipeline

- The main function is `handleIncomingMessage` in `src/lib/services/pipeline.ts`.
- It loads AI config, WhatsApp config, workspace metadata, and agent architecture.
- It decides whether to prefetch knowledge based on the inbound message.
- It builds unified context with recent chat history, lead memory, call context, temporal context, and sometimes RAG matches.
- It builds prompt layers through `buildChannelSystemPromptLayers`.
- It composes the final WhatsApp qualification prompt through `composeChannelSystemPrompt`.
- It creates WhatsApp tools through `createWhatsAppChatAgentTools`.
- It resolves the active runtime provider/model/API key through `resolveChatConfig`.
- It runs deterministic memory/image fast paths when a message can be handled safely without a full tool-agent round.
- Otherwise, it runs the tool agent, sends the staged reply/image, updates lead state, records timeline events, refreshes memory, and updates the trace.

## 12. WhatsApp Agent Tools

- `lookupInteractionMemory` retrieves structured prior interaction history across WhatsApp, outbound messages, media sends, calls, bookings, timeline events, and lead memory.
- `lookupKnowledgeBase` retrieves RAG matches for factual business, project, price, process, policy, and catalog questions.
- `listBusinessAssets` searches the active business asset catalog by title, description, usage guide, tags, and requested words.
- `sendBusinessImage` stages an image asset for WhatsApp delivery before the text confirmation.
- `bookCustomerAppointment` creates or attempts a booking from WhatsApp when the lead gives enough appointment intent.
- `requestHumanHandoff` changes the lead/conversation state so a human operator should take over.
- `enrollDefaultFollowUpSequence` enrolls interested leads into the default follow-up sequence when immediate booking is not right.
- `replyToLead` is required to stage the exact lead-facing WhatsApp text.
- `finalizeConversationTurn` is required to save score, status, reasoning, extracted info, and next action after `replyToLead`.
- The tool contract is intentionally strict so the model does not send raw JSON, skip replies, or pretend to use tools it did not call.

## 13. Tool-Agent Runtime

- `runToolAgent` is the common tool-calling loop used by WhatsApp and the follow-up-template agent.
- It supports OpenAI-compatible providers, GitHub Copilot, GitHub Models, Anthropic, Gemini, Groq, and OpenRouter paths.
- It sends a system prompt, optional reference context, conversation history, and provider-specific tool schemas.
- It supports tool choice, parallel tool calls, max rounds, max output tokens, and temperature.
- It logs each round request and response with provider, model, tool names, and finish information.
- If the model replies without tools, it sends a repair notice telling the model to use the required tools.
- If the model still does not call tools, it builds a fallback result and attempts to complete `replyToLead` plus `finalizeConversationTurn` through tools.
- Tool execution records include tool name, arguments, result, execution time, and errors.
- Provider-specific schema normalization exists because strict providers can reject optional fields if schemas are malformed.
- The runtime is designed so the model can reason, but the server still owns side effects and persistence.

## 14. Prompt Layers And Prompt Preview

- `DEFAULT_QUALIFICATION_SYSTEM_PROMPT` is the fallback/base behavior for WhatsApp qualification.
- `AIConfig.chatSystemPrompt` can replace the default base prompt when configured in Settings.
- `composeChannelSystemPrompt` combines the base prompt, business profile, channel rules, capability policy, and strict rules.
- `buildChannelOverlay` adds channel-specific behavior for WhatsApp qualification, WhatsApp follow-up, and Vapi voice.
- `buildCapabilitySection` explains which tools and capabilities are currently allowed by architecture settings.
- `buildWhatsAppChatAgentToolGuidance` adds explicit tool usage order and the required `replyToLead -> finalizeConversationTurn` flow.
- `buildWhatsAppToolAgentInstruction` in the pipeline wraps the prompt with the tool operating contract.
- `formatContextForPrompt` adds lead profile, memory, temporal context, available assets, previous calls, and RAG context when appropriate.
- `/dashboard/prompt-preview` should be treated as the resolved runtime preview, not a separate prompt editor.
- `/dashboard/agents/[agentId]` shows a node-style transparency view of prompt layers, tools, context, and model configuration.

## 15. Knowledge Base And RAG

- Knowledge bases are created per workspace.
- Documents can be raw text, PDF, CSV, TXT, or URL-style sources when supported by the backend.
- Upload logic lives under `/api/knowledge-base` and `/api/knowledge-base/upload`.
- Processing functions live in `src/lib/ai/rag.ts`.
- Text is chunked so the AI does not receive huge whole documents.
- Embeddings are generated and stored in `DocumentChunk.embedding`.
- Retrieval happens through `searchKnowledgeBaseDetailed`, which returns matches with title, label, guide, source type, content, and similarity.
- Labels and usage guides matter because they help the agent choose the right document for the right question.
- Documents must reach `READY` status and have chunks before they are usable for retrieval.
- If embeddings break or provider/model changes, reindexing is required so the stored vectors match the active embedding provider.

## 16. Business Assets And Image Sending

- Business assets are image records stored in `BusinessAsset`.
- Each asset has title, description, usage guide, type, file URL, file name, size, MIME type, tags, active state, and public token.
- Assets can represent logos, project photos, floor plans, maps, brochures, ad creatives, amenity images, and trust-building visuals.
- `/dashboard/assets` is where operators upload and describe assets.
- `listWorkspaceAssetCatalog` loads active image assets for runtime context and tool search.
- `buildAssetCatalogText` formats assets for AI-readable context.
- `sendBusinessAssetMessage` sends an asset on WhatsApp through the Meta API.
- Public asset serving can happen through tokenized public URLs when local/Supabase storage requires an app route.
- The WhatsApp agent should use asset tools when the lead asks for a logo, brand photo, brochure, image, map, floor plan, or project visual.
- The intended customer experience is image first when requested, then a short confirmation text such as "I sent the logo above."

## 17. Durable Memory And Interaction Memory

- `LeadMemory` stores a rolling summary, latest intent, relationship stage, next best action, open questions, last touch times, call outcome, channel, and extracted facts.
- `LeadTimelineEvent` stores individual events such as inbound messages, outbound messages, booking created, call completed, status updated, and handoff changes.
- `getLeadInteractionMemory` builds a structured memory object from messages, outbound messages, bookings, calls, media sends, timeline events, and lead summary.
- `formatLeadInteractionMemoryForPrompt` turns that memory into a compact prompt block.
- `refreshLeadMemory` updates durable memory after important events.
- Memory is used when the lead asks what was just sent, what happened earlier, whether the bot remembers them, previous call outcomes, or booking history.
- Recent chat history alone is not enough because it is trimmed for latency and token control.
- Durable memory lets the chatbot remember older context without loading every old message into every model call.
- Vapi also receives memory context through outbound assistant overrides and has a `lookupInteractionMemory` tool.
- Good memory strategy is: keep a durable summary for every turn, keep structured event history for evidence, and use retrieval tools when the user asks continuity questions.

## 18. Automation Queue And Reliability

- `AutomationJob` is the database-backed job queue.
- `enqueueAutomationJob` creates jobs with workspace, lead, type, payload, priority, run time, max attempts, and optional dedupe key.
- `leaseDueAutomationJobs` finds pending or expired leased jobs and leases them for a limited time.
- `processAutomationJob` dispatches jobs by type to pipeline functions.
- `processDueAutomationJobsBatch` leases jobs and runs them in grouped batches.
- Jobs are grouped by lead so multiple tasks for the same lead do not race each other unnecessarily.
- `completeAutomationJob` marks successful jobs as `SUCCEEDED`.
- `failAutomationJob` increments attempts, schedules retries, or moves jobs to `DEAD_LETTER`.
- Important job types include inbound WhatsApp processing, sequence advance, Vapi call start, Vapi result processing, booking attempt, CRM sync, and template sync.
- The queue is what lets the app recover from temporary provider failures, serverless timing limits, and duplicate webhook deliveries.

## 19. Sequences And Follow-Ups

- `Sequence` stores a follow-up automation flow per workspace.
- `SequenceNode` stores each flow node and its config.
- Node types include trigger, wait, send message, scheduled message, AI call, and end.
- `SequenceEnrollment` connects a lead to a sequence and tracks current node and status.
- `executeSequenceNode` is the pipeline function that advances an enrolled lead through the graph.
- Inbound WhatsApp replies can cancel or pause active follow-up sequences through `cancelSequencesOnReply`.
- The cron route `/api/cron/sequences` processes due sequences and automation jobs.
- Free-text WhatsApp follow-ups must respect the 24-hour customer-service window.
- Outside the 24-hour window, the system should use approved templates or the follow-up-template agent.
- Sequences should own timing and scheduling; AI can draft or choose content, but the database state machine should own when things happen.

## 20. Follow-Up Template Agent

- `runFollowUpTemplateAgent` handles follow-ups when a normal free-text message is not enough or not allowed.
- It inspects available WhatsApp templates through `inspectAvailableTemplates`.
- It can choose an approved template through `useExistingTemplate`.
- It can draft a new Meta template through `draftNewMetaTemplate` when no approved template fits.
- It can validate local template drafts before submission.
- It can submit templates to Meta for approval through template helper functions.
- It can store learnings in `WhatsAppTemplateLearning`.
- It reads existing learnings through `renderTemplateLearningMarkdown`.
- It returns one of four modes: send free text, send approved template, wait for approval, or escalate to human.
- Its purpose is not live inbound chat; its purpose is compliant outbound follow-up when templates matter.

## 21. Vapi Voice Layer

- Vapi is the AI calling layer, not the core orchestrator.
- `VapiConfig` stores credentials, phone number, assistant ID, model, voice, transcriber, and prompt settings.
- `provisionWorkspaceVapiAssistant` creates or updates the saved Vapi assistant.
- `buildSavedAssistant` builds the assistant with server webhook, model, voice, transcriber, analysis plan, and callable tools.
- `createVapiCall` starts an outbound call using a saved assistant or transient assistant.
- `buildOutboundAssistantOverrides` injects lead-specific context and variable values into a call.
- Vapi call reports are processed through `/api/webhooks/vapi` and `processVapiServerMessage`.
- Vapi tools live under `/api/vapi/tools/*` and must verify the Vapi server secret.
- Vapi can look up knowledge, look up interaction memory, book appointments, request handoff, update lead status, and end the call if allowed.
- Call logs, transcripts, summaries, outcomes, and recordings are stored in `CallLog` and used later by memory and WhatsApp context.

## 22. Booking Layer

- Bookings are stored in the `Booking` table.
- Bookings can originate from WhatsApp, Vapi, or manual/operator actions.
- `bookCustomerAppointment` is the tool-facing action name used by WhatsApp and Vapi.
- `bookLeadUsingCalendar` is the pipeline function that attempts to create the actual booking.
- Booking records store title, start time, end time, meeting link, notes, source, metadata, and status.
- Calendar integrations can use Google, Outlook, or Calendly-style configuration depending on what is implemented and active.
- If a calendar provider is configured, the system should create an external calendar event and store the event ID.
- If there is not enough information to book, the AI should ask for the missing date/time instead of claiming success.
- When a booking is created, the lead status can move to `BOOKED` and CRM sync can be triggered if configured.
- The Bookings page should show confirmed upcoming and past meetings from the database.

## 23. CRM And External Sync

- CRM configuration lives in `CrmConfig`.
- Supported CRM enum values are Salesforce, HubSpot, and LeadSquared.
- CRM sync logs live in `CrmSyncLog`.
- `syncLeadToCrm` is the pipeline function that sends lead/booking outcomes to a CRM client.
- CRM sync can be triggered when a lead qualifies, books, or when an operator requests manual sync.
- CRM config includes provider, API credentials, instance URL, refresh/access token, active state, sync flags, field mapping, and minimum score.
- CRM sync should be downstream of the core chatbot; failure to sync CRM should not block a WhatsApp reply.
- Sync logs store payload, response, status, action, provider, and error message.
- The dashboard can expose manual sync controls from lead detail pages.
- CRM should be treated as an integration edge, while the app database remains the source of truth for live orchestration.

## 24. AI Provider And Model Layer

- Chat providers are represented by the `LLMProvider` enum.
- Current provider enum values include OpenAI, Anthropic, Gemini, GitHub, GitHub Models, Groq, and OpenRouter.
- User-facing provider/model choices are normalized through `src/lib/ai/model-defaults.ts`.
- Runtime provider resolution happens through `resolveChatConfig`.
- GitHub Copilot connection and runtime token exchange are handled through GitHub runtime/auth helper files.
- OpenAI-compatible providers share much of the same tool-calling path.
- Gemini and Anthropic have provider-specific tool-calling implementations.
- `executeWithOptionalTemperature` prevents provider/model failures when a model rejects the `temperature` parameter.
- Embedding providers are intentionally separate from chat providers and are limited to OpenAI and OpenRouter in the current schema.
- The AI settings save route validates the model by running a small WhatsApp-agent tool flow before saving, because a model that cannot call tools is unsafe for this app.

## 25. Observability, Logs, And Traces

- `createLogger` is the shared structured logging helper.
- Logs include component names, request IDs, workspace IDs, lead IDs, job IDs, provider IDs, and error details where appropriate.
- `AgentTurnTrace` stores each AI turn from queued to running to succeeded or failed.
- Trace prompt layers show what the AI was instructed with.
- Trace runtime context shows lead memory, chat history, temporal context, knowledge matches, and tool catalog snapshots.
- Trace tool progress records which tools were called and what they returned.
- Trace final payload records the final qualification state, score, next action, and reply text.
- Trace errors record error stage and message, such as schema validation, provider failure, delivery failure, or automation retry/dead letter.
- `/dashboard/ai-traces` and `/dashboard/ai-traces/[traceId]` are the main debugging pages for AI behavior.
- `/dashboard` live activity card summarizes recent messages, AI jobs, tool events, replies, and errors for quick operator visibility.

## 26. Admin And Platform Management

- Super admin pages live under `/admin` and `/dashboard/admin`.
- Admin APIs live under `/api/admin/*`.
- Admin can manage customer workspaces, customer config, members, impersonation, expenditure, metrics, and system health.
- Workspace switcher lets a signed-in user move between workspaces they can access.
- Team routes manage workspace members and invitations.
- API key routes let a workspace create and revoke hashed API keys.
- Audit logs record important settings and workspace actions.
- Notification preferences store what events each user wants to hear about.
- Billing tables still exist in schema, but runtime billing/Stripe is intentionally removed or disabled in this deployment.
- Platform admin is operational support, while client dashboard is the actual day-to-day business control surface.

## 27. Storage, Uploads, And Files

- Knowledge file storage is handled by `src/lib/knowledge-storage.ts`.
- Business image storage is handled by business asset storage helpers and Supabase storage helpers.
- Supabase Storage should be used in production when configured.
- Local storage fallback is useful for development but must be treated carefully in hosted production.
- Knowledge upload validates allowed file types and processes documents immediately.
- PDF processing tries to extract usable text; image-only/scanned PDFs may fail unless OCR is added later.
- CSV and TXT documents are parsed into text chunks and embedded.
- Business assets validate image content and store metadata for safe public serving.
- Public asset routes use tokenized URLs so the AI can send images without exposing arbitrary filesystem paths.
- Storage configuration problems usually show up as upload failures, missing buckets, file URL failures, or documents stuck in `FAILED` status.

## 28. Testing And Simulator Layer

- `/dashboard/test` is the super-admin test simulator.
- `/api/test/simulate` can simulate WhatsApp messages and other test events when allowed.
- Test endpoints are intentionally disabled or restricted in production unless explicitly allowed.
- The simulator should create leads, conversations, messages, and queue/pipeline effects similar to real WhatsApp input.
- Browser test routes for Vapi can create a browser assistant for local voice testing.
- Runtime validation tests the selected LLM provider/model before saving AI settings.
- Vapi tool endpoints can be tested with correct and incorrect secrets.
- WhatsApp webhooks should be tested with signed payloads, duplicate payloads, status updates, and inbound message payloads.
- Knowledge base should be tested with valid PDF, CSV, TXT, invalid file content, and reindexing after embedding changes.
- The most useful end-to-end test is: send a real WhatsApp message, confirm blue tick/read mark, confirm trace, confirm tools, confirm outbound WhatsApp reply, confirm memory update.

## 29. Common Failure Modes

- If WhatsApp messages are received but no reply is sent, inspect `AutomationJob` for `PENDING`, `LEASED`, `DEAD_LETTER`, and expired leases.
- If the same fallback reply appears repeatedly, inspect `AgentTurnTrace` for provider/model/tool failures and `executedTools` count.
- If the AI sends JSON in WhatsApp, the tool contract or provider tool-calling path failed or fell back incorrectly.
- If the AI does not answer from knowledge base, check document status, chunk count, embedding configuration, RAG search logs, and whether knowledge tools are enabled.
- If images are not sent, check `BusinessAsset` records, active state, asset descriptions/tags, WhatsApp media sending, and `sendBusinessImage` tool execution.
- If bookings do not appear, check whether the booking tool actually executed and whether it created a `Booking` record rather than only mentioning booking text.
- If settings save fails with schema errors, migrations are likely missing in the production database.
- If provider validation fails, the selected model may not support tool calling or may reject parameters such as temperature/tool mode.
- If Vapi tools fail, check `VAPI_SERVER_SECRET`, public route access, assistant tool URLs, and Vapi server message logs.
- If pages load slowly, check server-side database queries, polling intervals, trace/activity queries, and whether API routes fetch too much data without pagination.

## 30. What Can Be Controlled From The Dashboard

- Workspace identity, description, business profile, tone, supported languages, booking guidance, escalation guidance, and prohibited claims can be controlled from Settings.
- WhatsApp credentials, active state, webhook values, display number, embedded signup state, and token renewal health can be controlled from Settings.
- AI provider, model, chat API key, embeddings provider/model/key, GitHub connection, chat prompt, and follow-up prompt can be controlled from Settings.
- Vapi credentials, phone number, assistant ID/name, model, voice, transcriber, language, first message, voicemail, end message, and system prompt can be controlled from Settings.
- Architecture toggles decide what context and tools each AI layer can access.
- Knowledge Base controls documents, labels, usage guides, readiness, chunking, and reindexing behavior.
- Assets controls the images the AI can discover and send.
- Inbox controls human takeover, AI re-enable, manual replies, lead status, and conversation monitoring.
- Sequences controls outbound follow-up timing, message nodes, scheduled templates, AI calls, and default sequence behavior.
- Agents, Prompt Preview, AI Traces, and Live Activity control transparency rather than business behavior; they help explain and debug what the app is doing.

## 31. How A Healthy Real-Estate Lead Flow Should Work

- Lead says hello on WhatsApp.
- Bot replies quickly with a warm, short advisory greeting and asks whether they want to buy, invest, rent/lease, or need property-management help.
- Lead asks about a project, area, BHK, budget, ad, logo, brochure, or call.
- Bot uses knowledge base for factual/project questions instead of guessing.
- Bot uses business asset tools when an image/logo/floor plan/map/brochure would help or is explicitly requested.
- Bot shortlists 2-3 relevant property options when the user gives budget, area, configuration, or use case.
- Bot separates confirmed knowledge from live confirmation items like exact availability, exact price, and current offers.
- Bot asks one useful next question after giving value, not a generic "share more" message.
- If the lead wants a call/site visit, bot asks for missing slot details or creates a booking if enough information exists.
- Every reply, tool, booking, memory update, and error should appear in traces/activity so the operator can see what happened.

## 32. High-Level Ownership Rule

- The app owns core runtime logic.
- The database owns state.
- WhatsApp and Vapi are communication providers.
- The LLM owns reasoning and language, but not unchecked side effects.
- Tools are the safe bridge between reasoning and action.
- Prompts guide the agent, but server code enforces persistence, retries, validation, and delivery.
- Dashboard pages should read and write app-owned state, not become separate logic engines.
- Vapi should handle calls, but the app should own call context, memory, bookings, status updates, and follow-up decisions.
- External automation tools such as n8n can be useful around the edges for alerts or reporting, but not for core WhatsApp reply reliability.
- The production goal is a transparent, app-owned, traceable lead-conversion machine where every action can be explained from database state and logs.

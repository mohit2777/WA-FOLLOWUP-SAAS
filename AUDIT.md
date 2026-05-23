## WHAT THIS SYSTEM ACTUALLY DOES

A WhatsApp message reaches `src/app/api/webhooks/whatsapp/route.ts:448`, the app maps Meta `phoneNumberId` to a workspace WhatsApp config, verifies the request, marks the message read and starts typing at `src/app/api/webhooks/whatsapp/route.ts:490`, creates or finds the lead by `workspaceId + whatsappPhone` at `src/app/api/webhooks/whatsapp/route.ts:517`, creates or finds the active WhatsApp conversation at `src/app/api/webhooks/whatsapp/route.ts:537`, stores the inbound message at `src/app/api/webhooks/whatsapp/route.ts:550`, queues `PROCESS_INBOUND_MESSAGE` at `src/app/api/webhooks/whatsapp/route.ts:668`, and the automation runner executes `handleIncomingMessage` through `src/lib/automation/process.ts:69`. The WhatsApp agent builds lead, message, call, memory, asset, and knowledge context from `src/lib/ai/context.ts:126`, runs Priya through deterministic paths or the tool agent at `src/lib/services/whatsapp-agent.ts:606`, sends the lead-facing reply at `src/lib/services/whatsapp-agent.ts:956`, stores the assistant message and outbound message at `src/lib/services/whatsapp-agent.ts:1326`, then runs routing at `src/lib/services/whatsapp-agent.ts:1057` and schedules WhatsApp follow-up plus AI call callbacks from `src/lib/services/lead-routing.ts:390`. The dashboard reads the workspace-scoped lead, booking, automation, trace, and provider event state from `src/app/api/dashboard/route.ts:29`, while the consultant desk reads assigned leads from `src/app/api/consultants/me/route.ts:16`. A voice call starts through `triggerAICall` at `src/lib/services/vapi-calls.ts:80`, loads the workspace, AI calling config, and workspace-owned lead at `src/lib/services/vapi-calls.ts:93`, chooses Vapi or Bolna at `src/lib/services/vapi-calls.ts:188`, starts the provider call and stores `CallLog` at `src/lib/services/vapi-calls.ts:400`; Vapi webhooks queue `PROCESS_VAPI_RESULT` at `src/app/api/webhooks/vapi/route.ts:151`, Bolna webhooks queue `PROCESS_AI_CALL_RESULT` at `src/app/api/webhooks/bolna/route.ts:136`, and call finalization updates the call, lead, memory, and deterministic routing from `src/lib/services/ai-calling-tool-operations.ts:325` and `src/lib/services/ai-calling-tool-operations.ts:426`.

## WHAT IS WORKING CORRECTLY

- WhatsApp inbound messages are mapped to workspace by active `phoneNumberId` before lead creation - `src/app/api/webhooks/whatsapp/route.ts:448`.
- WhatsApp read receipt and typing indicator are requested before AI processing starts - `src/app/api/webhooks/whatsapp/route.ts:490`.
- Lead identity is isolated by `workspaceId + whatsappPhone`, so two agencies can have the same phone number as separate leads - `prisma/schema.prisma:354`.
- Inbound WhatsApp AI processing is deduped by the WhatsApp message id and queued with a trace id - `src/app/api/webhooks/whatsapp/route.ts:648`.
- The AI context fetches messages, call logs, lead memory, and assets using workspace-scoped filters - `src/lib/ai/context.ts:136`, `src/lib/ai/context.ts:143`, `src/lib/ai/context.ts:360`, `src/lib/ai/context.ts:397`.
- Priya's qualification contract contains the six real-estate data points, summary, intent, consultant next action, and call decision fields - `src/lib/ai/qualify.ts:63`.
- The tool-agent finalization contract forces `replyToLead` before saving the structured turn - `src/lib/ai/chat-agent-tools.ts:142`, `src/lib/ai/chat-agent-tools.ts:1071`.
- Consultant assignment checks both lead and consultant inside the same workspace before assigning - `src/lib/consultants.ts:40`, `src/lib/consultants.ts:71`.
- Runtime voice calling supports both Vapi and Bolna providers - `src/lib/services/vapi-calls.ts:188`, `src/lib/services/vapi-calls.ts:321`.
- AI calling tool endpoints verify `workspaceId` and `leadId` before mutating lead state - `src/lib/services/ai-calling-tool-operations.ts:506`.
- Vapi tool wrapper rejects missing workspace or lead metadata before tool execution - `src/lib/services/vapi-tool-handler.ts:225`.
- TXT and CSV upload enforcement exists in the knowledge upload API - `src/app/api/knowledge-base/upload/route.ts:180`, `src/app/api/knowledge-base/upload/route.ts:244`.
- PDF processing is explicitly rejected in the knowledge processing service - `src/lib/services/knowledge.ts:65`.
- Template submission and status sync are workspace-scoped before calling Meta - `src/app/api/templates/route.ts:53`, `src/app/api/templates/route.ts:64`.
- The main dashboard API scopes all headline metrics to the current workspace - `src/app/api/dashboard/route.ts:29`.

## WHAT IS BROKEN OR WRONG

- `src/lib/automation/whatsapp-queue-policy.ts:41` - What it is: WhatsApp AI jobs default to inline webhook processing unless a worker mode env is explicitly enabled. Why it is wrong: AI processing can run inside the Meta webhook request path at `src/app/api/webhooks/whatsapp/route.ts:807`. What fails in production: webhook requests can spend provider time, DB time, and retry time before returning to Meta. Why you should care: under real traffic, Meta retries and duplicate/stale jobs become more likely. No complete fix exists in current code.

- `src/lib/automation/runner.ts:312` - What it is: queue kicking depends on `CRON_SECRET`; if missing, `kickAutomationQueueProcessing` returns false. Why it is wrong: the webhook then falls back to inline processing by default at `src/app/api/webhooks/whatsapp/route.ts:878`. What fails in production: if inline is disabled without a working worker or cron secret, inbound jobs stay pending; if inline is enabled, webhook latency rises. Why you should care: the system does not have one mandatory production queue path.

- `src/lib/services/whatsapp-agent.ts:707` - What it is: transient AI runtime failures throw instead of sending a WhatsApp fallback reply. Why it is wrong: the lead already sent a message, but no assistant message is sent if all AI paths fail transiently. What fails in production: the user sees blue ticks and typing, then silence. Why you should care: this directly loses conversations.

- `src/lib/services/whatsapp-agent.ts:1045` - What it is: deterministic routing has a 4 second post-reply budget. Why it is wrong: when the budget is exhausted, the result is `routing_deferred` at `src/lib/services/whatsapp-agent.ts:1067`, but `schedulePostReplyMaintenance` only refreshes memory and records trace data at `src/lib/services/whatsapp-agent.ts:1211` and `src/lib/services/whatsapp-agent.ts:1224`; it does not requeue routing. What fails in production: a reply can be sent but follow-up/call scheduling can be skipped. Why you should care: leads can stop moving through the conversion pipeline.

- `src/lib/ai/qualify.ts:155` - What it is: the direct qualification path parses JSON, but on parse failure it uses raw `response.content` as `suggestedResponse` at `src/lib/ai/qualify.ts:173`. Why it is wrong: the prompt says never send raw JSON or internals at `src/lib/ai/qualify.ts:60`, but the fallback can send the raw model output. What fails in production: malformed JSON, tool text, or internal-looking content can be sent to the lead. Why you should care: this is a customer-facing quality and trust failure.

- `src/lib/services/lead-routing.ts:390` - What it is: every non-terminal WhatsApp inbound route schedules a WhatsApp follow-up and an AI call. Why it is wrong: it does not read `qualification.shouldTriggerCall`, `missingDataPoints`, or `askedFor`, even though those fields are defined at `src/lib/real-estate/qualification-contract.ts:91`. What fails in production: the app can call leads even when Priya decided not to call, and it cannot tailor timing to missing qualification fields. Why you should care: this causes wrong callbacks and weak lead prioritization.

- `src/lib/services/lead-routing.ts:570` - What it is: outside the 24 hour WhatsApp window, deterministic follow-up returns `template_required_outside_24h_window` if no template name is configured. Why it is wrong: the routing state has already scheduled the follow-up and call from `src/lib/services/lead-routing.ts:390`, but the follow-up can skip silently. What fails in production: a lead may not get the WhatsApp follow-up, then still receive an AI call later. Why you should care: the actual customer journey can differ from the intended WhatsApp-then-call path.

- `src/lib/consultants.ts:82` - What it is: assignment returns `no_active_consultant` when there is no active consultant. Why it is wrong: routing still marks qualified leads as `HANDOFF_REQUIRED` with `consultantId: null` at `src/lib/services/lead-routing.ts:283`. What fails in production: a qualified lead can be marked ready for handoff without an owner. Why you should care: revenue leads can sit unassigned.

- `src/lib/sequences/server-validation.ts:123` - What it is: sequence activation validates AI call nodes as Vapi-only and requires `vapiConfig.apiKey` plus `vapiConfig.phoneNumberId` at `src/lib/sequences/server-validation.ts:132`. Why it is wrong: runtime calling supports Bolna at `src/lib/services/vapi-calls.ts:188` and requires Bolna fields at `src/lib/services/vapi-calls.ts:321`. What fails in production: a Bolna-only workspace can have valid runtime calling but fail sequence activation. Why you should care: Bolna cannot reliably drive automated call sequences.

- `src/lib/automation/jobs.ts:344` - What it is: job leasing first scans candidates ordered by priority, run time, and created time, with no workspace fairness before `LIMIT`. Why it is wrong: workspace fairness is applied only after jobs are leased in `src/lib/automation/runner.ts:33`. What fails in production: one busy workspace can dominate the candidate window and delay lower-volume workspaces. Why you should care: multi-tenant fairness is not guaranteed.

- `src/app/api/webhooks/vapi/route.ts:115` - What it is: Vapi webhook events default missing workspace metadata to `"system"`. Why it is wrong: `ProviderEvent.workspaceId` is an optional workspace relation at `prisma/schema.prisma:809`, not a guaranteed `"system"` workspace. What fails in production: malformed provider events can be recorded outside the correct workspace view or fail relation assumptions. Why you should care: support logs and dashboard events can become incomplete or misleading.

- `src/app/api/webhooks/bolna/route.ts:101` - What it is: Bolna webhook events also default missing workspace metadata to `"system"`. Why it is wrong: the runtime passes workspace metadata when the app starts the call at `src/lib/services/vapi-calls.ts:349`, but external provider payload changes are not guaranteed. What fails in production: call events without metadata can be queued under the wrong workspace id. Why you should care: voice call state can disappear from the expected workspace logs.

- `src/lib/services/knowledge.ts:33` - What it is: `processKnowledgeDocument` loads a document by id and includes its knowledge base, but does not check that `doc.knowledgeBase.workspaceId` equals `data.workspaceId`. Why it is wrong: the upload route checks ownership before calling it at `src/app/api/knowledge-base/upload/route.ts:131`, but the service helper itself is unsafe if called from another path. What fails in production: an internal caller with mismatched ids can process or fail another workspace's document. Why you should care: workspace isolation depends on caller discipline instead of service-level enforcement.

- `src/app/api/consultants/me/route.ts:17` - What it is: the consultant desk only loads 100 assigned leads and 100 bookings. Why it is wrong: there is no pagination or "more" path in the consultant page load at `src/app/(dashboard)/dashboard/consultant/page.tsx:102`. What fails in production: a consultant with more than 100 assigned leads cannot see the older assigned leads on that dashboard. Why you should care: assigned leads can become operationally invisible.

- `src/app/(dashboard)/dashboard/consultant/page.tsx:290` - What it is: the consultant desk shows latest WhatsApp, latest AI call status, and next booking only. Why it is wrong: Priya stores summary, missing data points, and consultant next best action at `src/lib/real-estate/lead-update.ts:160`, but the consultant desk does not display those fields. What fails in production: consultants do not see the AI's qualification summary or exact next action in their queue. Why you should care: handoff quality drops.

- `src/app/(dashboard)/dashboard/page.tsx:122` - What it is: the main dashboard loads once and refreshes only manually. Why it is wrong: only the activity card polls every 3.5 seconds at `src/components/dashboard/live-activity-card.tsx:125`. What fails in production: total leads, bookings, pipeline counts, and system health stay stale while conversations and calls are changing. Why you should care: operators make decisions from old numbers.

- `src/lib/ai/rag.ts:241` - What it is: knowledge lookup pulls up to 1000 chunks into Node and scores them in application code at `src/lib/ai/rag.ts:270`. Why it is wrong: this is not indexed full-text search. What fails in production: every qualifying message that needs knowledge can load and score many chunks. Why you should care: latency and DB load rise with knowledge size and concurrent chats.

- `supabase/reset-schema.sql:1` - What it is: the reset SQL still creates the `vector` extension. Why it is wrong: the production migration removes vector at `prisma/migrations/20260522183000_remove_embeddings_from_knowledge/migration.sql:11`. What fails in production: a reset or new Supabase database created from `supabase/reset-schema.sql` does not match the current Prisma migration target. Why you should care: database setup can recreate deprecated embedding columns and indexes.

## MISMATCHES

- Product expects "TXT and CSV only"; the upload API enforces this at `src/app/api/knowledge-base/upload/route.ts:180`, but the Prisma enum still allows `PDF` and `URL` at `prisma/schema.prisma:1019`. The code and database model disagree.

- Product expects embeddings removed completely; Prisma migration removes embedding columns at `prisma/migrations/20260522183000_remove_embeddings_from_knowledge/migration.sql:1`, but `supabase/reset-schema.sql:17`, `supabase/reset-schema.sql:311`, `supabase/reset-schema.sql:746`, and `supabase/reset-schema.sql:1514` still recreate embedding provider, embedding model fields, vector column, and vector index.

- Product expects Bolna and Vapi to work as equivalent AI calling providers; runtime does that at `src/lib/services/vapi-calls.ts:188`, but sequence validation still says Vapi voice and checks Vapi-only fields at `src/lib/sequences/server-validation.ts:123`.

- Product expects route and logic decisions to be based on Priya's structured JSON; `shouldTriggerCall` is created at `src/lib/real-estate/qualification-contract.ts:101`, but WhatsApp routing schedules follow-up and AI call for every non-terminal inbound lead at `src/lib/services/lead-routing.ts:390`.

- Product expects the chatbot identity to be workspace-neutral and agency-specific; the fast greeting hardcodes Hyderabad at `src/lib/services/whatsapp-agent.ts:2352`. A non-Hyderabad workspace will send the wrong city.

- Product expects a drag-and-drop sequence builder with if/else logic; sequence validation rejects multiple outgoing edges at `src/lib/sequences/validation.ts:305`. The UI may let users think in flows, but backend validation still forbids branches.

- Product expects AI call nodes to fit into a larger flow; sequence validation makes AI call terminal at `src/lib/sequences/validation.ts:345`. No post-call branch can run inside a sequence.

- Product expects "consultant sees everything"; the consultant desk shows latest WhatsApp, latest AI call, and next booking at `src/app/(dashboard)/dashboard/consultant/page.tsx:290`, but does not show Priya's stored missing data points or consultant next best action from `src/lib/real-estate/lead-update.ts:160`.

- Product expects a live operations dashboard; the main dashboard does a single load at `src/app/(dashboard)/dashboard/page.tsx:122`, while only activity polling exists at `src/components/dashboard/live-activity-card.tsx:125`.

- Product expects the chat agent to output JSON only; the direct fallback can send raw model output as WhatsApp text at `src/lib/ai/qualify.ts:173`.

## WHAT BREAKS AT SCALE

- 1000 WhatsApp conversations: webhook inline processing is enabled by default at `src/lib/automation/whatsapp-queue-policy.ts:41` and executed at `src/app/api/webhooks/whatsapp/route.ts:807`. This pushes AI execution into the webhook path instead of a dedicated worker path.

- 1000 WhatsApp conversations: every inbound AI turn can build unified context by loading recent messages, call logs, workspace, assets, and memory at `src/lib/ai/context.ts:126`. This is several DB reads per message before the LLM call.

- 1000 WhatsApp conversations: tool-agent execution can take up to two rounds at `src/lib/services/whatsapp-agent.ts:75` and `src/lib/services/whatsapp-agent.ts:617`, with provider timeout set to 12 seconds at `src/lib/ai/chat-agent.ts:32`. This creates high tail latency when provider calls slow down.

- 1000 WhatsApp conversations with knowledge lookup: search loads up to 1000 chunks at `src/lib/ai/rag.ts:241` and scores them in JS at `src/lib/ai/rag.ts:270`. This scales poorly compared with indexed text search.

- 50 active workspaces: job leasing scans globally by priority and time at `src/lib/automation/jobs.ts:344`, then applies workspace fairness only after lease at `src/lib/automation/runner.ts:33`. Busy workspaces can crowd the candidate list before fairness runs.

- 50 active workspaces: the shared automation queue mixes WhatsApp inbound jobs and voice result jobs; inbound WhatsApp jobs are priority 10 at `src/app/api/webhooks/whatsapp/route.ts:685`, Vapi final reports are priority 20/40 at `src/app/api/webhooks/vapi/route.ts:159`, and Bolna events are priority 25 at `src/app/api/webhooks/bolna/route.ts:145`. Under heavy chat load, voice result processing can lag.

- 100 AI calls in parallel: `triggerAICall` builds context before every call at `src/lib/services/vapi-calls.ts:167`, then persists a call log without direct workspace id at `src/lib/services/vapi-calls.ts:400` and `prisma/schema.prisma:896`. Workspace analytics must go through lead joins instead of a direct workspace call index.

- 100 AI calls in parallel: voice webhooks depend on provider metadata for workspace routing at `src/app/api/webhooks/vapi/route.ts:115` and `src/app/api/webhooks/bolna/route.ts:101`. If provider payload shape changes or metadata is missing, event ownership becomes wrong or unclear.

- Consultant watching live dashboard: consultant desk loads once at `src/app/(dashboard)/dashboard/consultant/page.tsx:121` and only refreshes by button at `src/app/(dashboard)/dashboard/consultant/page.tsx:195`. It does not stream or poll assigned lead updates.

- Consultant with more than 100 assigned leads: the API caps assigned leads at 100 at `src/app/api/consultants/me/route.ts:17` and bookings at 100 at `src/app/api/consultants/me/route.ts:41`. Leads beyond that cap are not visible in the consultant desk.

## WORKSPACE ISOLATION AUDIT

- WhatsApp inbound isolation is enforced by `phoneNumberId -> WhatsAppConfig -> workspaceId` at `src/app/api/webhooks/whatsapp/route.ts:448`; lead identity then uses `workspaceId_whatsappPhone` at `src/app/api/webhooks/whatsapp/route.ts:517` and `prisma/schema.prisma:354`.

- Dashboard isolation is enforced by current workspace membership at `src/app/api/dashboard/route.ts:9`, and all dashboard counts use `workspaceId` filters at `src/app/api/dashboard/route.ts:29`.

- Lead list isolation is enforced by current workspace membership at `src/app/api/leads/route.ts:17` and `where: { workspaceId }` at `src/app/api/leads/route.ts:27`.

- Lead detail isolation is enforced by `findFirst({ id, workspaceId })` at `src/app/api/leads/[id]/route.ts:23`; PATCH verifies the same at `src/app/api/leads/[id]/route.ts:71`.

- Consultant API isolation is enforced by workspace filters on reads and writes at `src/app/api/consultants/route.ts:17`, `src/app/api/consultants/route.ts:63`, and `src/app/api/consultants/route.ts:95`.

- Consultant desk isolation is enforced by workspace membership and consultant lookup by `workspaceId + userId/email` at `src/app/api/consultants/me/route.ts:63`.

- Knowledge base API isolation is enforced for listing and creation at `src/app/api/knowledge-base/route.ts:19` and `src/app/api/knowledge-base/route.ts:74`.

- Knowledge upload route enforces knowledge base ownership before document creation at `src/app/api/knowledge-base/upload/route.ts:131`.

- Knowledge processing service does not enforce document workspace ownership internally at `src/lib/services/knowledge.ts:33`; it relies on callers like `src/app/api/knowledge-base/upload/route.ts:281` to pass correct data.

- AI context isolation is enforced for lead, messages, calls, and assets at `src/lib/ai/context.ts:136`, `src/lib/ai/context.ts:143`, `src/lib/ai/context.ts:360`, and `src/lib/ai/context.ts:397`.

- WhatsApp reply writes update lead by id after prior workspace-scoped lookup, not in the update predicate, at `src/lib/services/whatsapp-agent.ts:872`. This is safe only if the earlier lookup remains correct.

- Consultant assignment writes update lead by id after prior workspace-scoped lead and consultant checks at `src/lib/consultants.ts:40`, `src/lib/consultants.ts:71`, and `src/lib/consultants.ts:103`. This is caller-safe, not predicate-enforced.

- AI calling trigger enforces lead ownership before call start at `src/lib/services/vapi-calls.ts:93`.

- AI calling tools verify lead ownership before mutation at `src/lib/services/ai-calling-tool-operations.ts:506`.

- Vapi and Bolna webhook event ownership is only as good as provider metadata at `src/app/api/webhooks/vapi/route.ts:115` and `src/app/api/webhooks/bolna/route.ts:101`. Missing metadata falls back to `"system"`.

- Normal authenticated workspace APIs do not show direct evidence that workspace A can read workspace B's leads. The missing enforcement found is internal service-level enforcement in `src/lib/services/knowledge.ts:33` and provider-event ownership fallback in `src/app/api/webhooks/vapi/route.ts:115` and `src/app/api/webhooks/bolna/route.ts:101`.

## LEAD CONVERSION AUDIT

- First WhatsApp message path: the app records read/typing at `src/app/api/webhooks/whatsapp/route.ts:490`, creates or finds the lead at `src/app/api/webhooks/whatsapp/route.ts:517`, stores the inbound message at `src/app/api/webhooks/whatsapp/route.ts:550`, queues AI at `src/app/api/webhooks/whatsapp/route.ts:668`, processes it at `src/lib/automation/process.ts:69`, sends the reply at `src/lib/services/whatsapp-agent.ts:956`, and schedules follow-up plus call at `src/lib/services/lead-routing.ts:390`.

- Voice call path: the app starts calls at `src/lib/services/vapi-calls.ts:80`, assigns or checks consultant context before call at `src/lib/services/vapi-calls.ts:155`, stores `CallLog` at `src/lib/services/vapi-calls.ts:400`, receives provider results at `src/app/api/webhooks/vapi/route.ts:151` or `src/app/api/webhooks/bolna/route.ts:136`, finalizes lead state at `src/lib/services/ai-calling-tool-operations.ts:394`, and reruns routing at `src/lib/services/ai-calling-tool-operations.ts:426`.

- A lead can get lost silently when transient AI failures throw at `src/lib/services/whatsapp-agent.ts:707`; the lead gets no WhatsApp reply.

- A lead can get lost silently when post-reply routing times out at `src/lib/services/whatsapp-agent.ts:1067`; no routing retry is scheduled in `schedulePostReplyMaintenance` at `src/lib/services/whatsapp-agent.ts:1188`.

- A lead can get lost operationally when no active consultant exists at `src/lib/consultants.ts:82` but routing still returns handoff with null consultant id at `src/lib/services/lead-routing.ts:303`.

- Conversion tracking is incomplete because `shouldTriggerCall`, `missingDataPoints`, and `askedFor` are saved in the qualification contract at `src/lib/real-estate/qualification-contract.ts:91`, but routing does not consume them when scheduling callbacks at `src/lib/services/lead-routing.ts:390`.

- Conversion tracking is incomplete because consultant next best action is merged into metadata at `src/lib/real-estate/lead-update.ts:160`, but the consultant desk only displays latest message, latest call, and next booking at `src/app/(dashboard)/dashboard/consultant/page.tsx:290`.

- The dashboard can show stale conversion data because the main dashboard loads once at `src/app/(dashboard)/dashboard/page.tsx:122`; only activity polling exists at `src/components/dashboard/live-activity-card.tsx:125`.

- The consultant desk can hide assigned leads beyond the first 100 at `src/app/api/consultants/me/route.ts:17`.

- Outside the 24 hour WhatsApp window, the deterministic follow-up can skip without a template at `src/lib/services/lead-routing.ts:570`; this breaks the expected WhatsApp follow-up before AI call path.

## PRIORITY FIX LIST

1. Fix production queue execution first - remove webhook-inline AI as the default and require a reliable worker/cron path: `src/lib/automation/whatsapp-queue-policy.ts:41`, `src/app/api/webhooks/whatsapp/route.ts:807`, `src/lib/automation/runner.ts:312`.

2. Make deterministic routing consume Priya's structured JSON before scheduling follow-up or calls: `src/lib/real-estate/qualification-contract.ts:91`, `src/lib/services/lead-routing.ts:390`.

3. Guarantee a lead reply or explicit failed state for transient AI failures: `src/lib/services/whatsapp-agent.ts:707`, `src/lib/automation/process.ts:69`.

4. Requeue post-reply routing when it times out instead of only recording `routing_deferred`: `src/lib/services/whatsapp-agent.ts:1045`, `src/lib/services/whatsapp-agent.ts:1188`.

5. Fix Bolna sequence validation so Bolna-only workspaces can activate AI Call nodes: `src/lib/sequences/server-validation.ts:123`, `src/lib/services/vapi-calls.ts:321`.

6. Enforce workspace ownership inside `processKnowledgeDocument`: `src/lib/services/knowledge.ts:33`.

7. Align reset SQL and Prisma schema with the no-embeddings, TXT/CSV-only product: `supabase/reset-schema.sql:1`, `prisma/schema.prisma:1019`, `prisma/migrations/20260522183000_remove_embeddings_from_knowledge/migration.sql:1`.

8. Put consultant next action, missing data points, summary, and unassigned handoff alerts into the consultant desk: `src/lib/real-estate/lead-update.ts:160`, `src/app/(dashboard)/dashboard/consultant/page.tsx:290`.

9. Add pagination or realtime refresh to consultant and operations dashboards: `src/app/api/consultants/me/route.ts:17`, `src/app/(dashboard)/dashboard/page.tsx:122`.

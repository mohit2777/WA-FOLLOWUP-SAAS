# Changelog

## 2026-05-24 - V2 Self-Hosted Rebuild Documents

- Consulted the local Hermes agent with the full current situation and recorded the recommendation in `docs/v2/09-hermes-consultation-summary.md`.
- Added the v2 system document pack under `docs/v2/`: product contract, runtime architecture, data model, job system, Priya contract, provider contracts, dashboard/operator contract, v1 acceptance tests, cutover/archive plan, and Hermes consultation summary.
- Recorded the v2 rebuild direction in `DECISIONS.md`: rebuild the runtime, salvage the product knowledge, target one Linux server with app, Postgres, and an always-on worker.
- No runtime code, schema, package, env, n8n workflow, deployment, or production database behavior changed.

## 2026-05-24 - WhatsApp Chatbot Reliability And Latency Refactor Blueprint

- Added `docs/whatsapp-chatbot-reliability-latency-refactor-plan.md` as the unified implementation document for WhatsApp chatbot runtime hardening.
- Consolidated the current production diagnosis, queue/worker reliability gaps, latency issues, fallback contract, prompt/tool-surface reduction goals, stale-state recovery, observability, testing, and deployment gates into one execution plan.
- No runtime code, schema, deployment config, or production behavior changed.

## 2026-05-24 - Production-Grade Agent Operating Standard

- Added a production-grade default instruction to the root `AGENTS.md` and repo `AGENTS.md`.
- Future work must treat the system as a revenue-grade multi-tenant lead-conversion SaaS, not a prototype or demo.
- The instruction requires proactive production-flow mapping for workflows, pages, prompts, and tools, including tenant isolation, secure internal APIs, dashboard visibility, consultant handoff, observability, retries, and failure states.
- Recorded the operating decision in `DECISIONS.md`.
- No runtime code, schema, n8n workflow, Vercel deployment, or production database behavior changed.

## 2026-05-24 - n8n Workflow Workspace Cleanup And Skeleton Creation

- Exported the existing n8n workflows to `D:\n8n-workflow-backups\20260524-205637` before deletion.
- Deleted 18 old n8n workflows and preserved only the existing active `arora sugandhi` workflow.
- Created the `Lead Flow AI` n8n tag. The tag exists, but this n8n instance's public API did not accept the tested workflow tag-attachment calls.
- Created eight inactive `Lead Flow AI` workflow skeletons: implementation index, WhatsApp intake/Priya reply, property/media lookup, no-reply scheduler, AI voice call trigger, voice call completion, consultant handoff, and daily control room audit.
- Added `docs/n8n-lead-conversion-prd/07-n8n-workflow-inventory.md` with workflow IDs, backup location, required variables, and activation checks.
- No WA-FOLLOWUP-SAAS runtime code, schema, production database, Vercel deployment, or existing app behavior changed.

## 2026-05-24 - n8n Rebuild PRD Pack

- Added `docs/n8n-lead-conversion-prd/` with plain-language product documents for the planned n8n-led rebuild.
- Documented the full real-estate lead conversion goal, inbound WhatsApp flow, no-reply follow-up rules, voice-call behavior, consultant handoff expectations, workspace isolation, Priya behavior, and production acceptance tests.
- No runtime code, schema, environment, deployment, or existing app behavior changed.

## 2026-05-24 - Prompt Contract Separation and Memory Routing Hardening

- Split the reusable Priya WhatsApp base prompt from the direct qualification JSON response contract.
- `qualifyLead` now appends `QUALIFICATION_JSON_RESPONSE_CONTRACT` for every direct qualification call, including workspaces with custom chat prompts.
- Tool-agent prompts no longer inherit the raw direct-response JSON schema from the default base prompt, reducing conflict with the `replyToLead` and `finalizeConversationTurn` tool contract.
- Strengthened direct advisor conversation rules so Priya treats each message as a continuation, avoids repeated questions, answers the latest message first, and asks one focused follow-up.
- Fixed direct-advisor routing for plural memory questions such as "previous conversations" so those turns use the interaction-memory path.
- Updated the default real-estate WhatsApp prompt template to require one focused question at a time.
- Added tests for direct JSON contract separation and plural direct-advisor memory routing.
- Validation passed: `npx tsc --noEmit`, `npm test`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.

## 2026-05-24 - WhatsApp JSON Leak and Duplicate Reply Guard

- Fixed mixed LLM output handling in `qualifyLead`: if a provider returns lead-facing text plus structured JSON, the JSON is extracted and parsed instead of falling back to sending the raw response.
- Added a safe unparsed-output fallback so internal qualification fields such as score, status, data points, and call recommendations are never sent directly to WhatsApp.
- Hardened `buildLeadFacingReply` so embedded/fenced qualification JSON is stripped or converted to the parsed lead-facing message before WhatsApp send.
- Prevented duplicate replies after a successful WhatsApp send by making post-send persistence, automation-state, fallback-note, and routing failures log-only for that already-sent turn.
- Expanded interaction-memory detection to catch plural wording such as "previous conversations".
- Added contract tests covering raw JSON leakage, embedded JSON stripping, post-send duplicate-retry prevention, and plural memory questions.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, and `git diff --check`.

## 2026-05-24 - Inngest Production Env Activation

- Verified the Inngest Vercel integration added `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` to Production.
- Added Production envs for `AUTOMATION_DISPATCH_PROVIDER=inngest`, `INNGEST_APP_ID`, Inngest workspace/sweep concurrency, sweep cron, and `INNGEST_SERVE_ORIGIN`.
- Redeployed the latest production deployment so the Inngest envs are active on `https://wa-followup-saas-bmbj.vercel.app`.
- Verified `/api/inngest` no longer redirects to login and is handled by the Inngest SDK.

## 2026-05-24 - Inngest Endpoint Middleware Bypass

- Added `/api/inngest` to the public middleware prefix list so Inngest can sync and execute functions without being redirected to the app login page.
- Security remains owned by Inngest request signing through `INNGEST_SIGNING_KEY`; dashboard and normal application API auth are unchanged.

## 2026-05-24 - Dependency Audit Clean and Inngest Queue Sweep

- Upgraded `googleapis` from `144.0.0` to `172.0.0`, which moves the dependency chain to `googleapis-common@8.0.1` and `gaxios@7.1.4`.
- `npm audit --audit-level=moderate` now reports zero vulnerabilities.
- Added an Inngest scheduled function `sweep-due-automation-jobs` that runs every minute by default and calls the existing `processDueAutomationJobsBatch` path.
- The scheduled sweep uses the existing database leases, expired-lease recovery, inbound compaction, job processing, and conservative defaults: limit 5, concurrency 2, one overlapping sweep max.
- Added setup envs for `INNGEST_AUTOMATION_SWEEP_LIMIT`, `INNGEST_AUTOMATION_SWEEP_CONCURRENCY`, and `INNGEST_AUTOMATION_SWEEP_CRON`.
- Added a contract test proving the Inngest function registry includes both queued-job event processing and scheduled due-job sweeping.

## 2026-05-24 - Inngest Durable Automation Dispatch

- Added Inngest as an optional durable dispatch provider for queued automation jobs while keeping `AutomationJob` as the source of truth.
- Added `POST/GET/PUT /api/inngest` and the `process-queued-automation-job` function, which leases and processes one queued job by id with per-lead concurrency and bounded workspace concurrency.
- The Inngest worker uses a 75 second database lease to avoid duplicate processing near Vercel's 60 second timeout boundary.
- Updated WhatsApp webhook dispatch so `AUTOMATION_DISPATCH_PROVIDER=inngest` sends an idempotent Inngest event per queued AI job instead of kicking the cron route.
- Kept cron dispatch as the default and as a fallback when Inngest is misconfigured or dispatch fails and `CRON_SECRET` is available.
- Pinned the app Node engine to `>=20.11.0` because Inngest v4 requires Node 20+.
- Ran `npm audit fix` to remove the non-breaking `qs` advisory from the dependency lockfile.
- Remaining `npm audit` warning is the existing `googleapis` -> `googleapis-common` -> `gaxios` -> `uuid` chain; the available fix upgrades `googleapis` to `172.0.0` and is breaking, so it was not forced in this runtime batch.
- Added tests for cron-default dispatch, Inngest dispatch without cron kicking, and dispatch-provider env selection.
- Added required Inngest production envs to the running/setup guide.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.

## 2026-05-24 - WhatsApp Direct Advisor Timeout Fast Fallback

- Changed normal WhatsApp direct-advisor transient failures so a timeout/rate-limit/network failure produces the existing technical fallback reply immediately instead of falling through to the slower tool-agent path.
- This targets the diagnosed production failure where the direct advisor timed out after 15 seconds and then the tool-agent consumed the remaining Vercel request window.
- Added a contract test proving transient direct-advisor failures are handled before the `agent_execution.tool_agent` path.

## 2026-05-24 - WhatsApp Chat Agent Production Diagnosis

- Added `WHATSAPP-CHAT-AGENT-DIAGNOSIS.md` after tracing the actual Meta webhook, database queue, automation runner, WhatsApp agent, LLM/tool-agent, Meta send, and production state paths.
- Confirmed the current "blue tick but no reply" failure is not missing LLM configuration; production resolved NVIDIA `meta/llama-3.3-70b-instruct` from workspace AI config.
- Documented the real failure chain: webhook marks read and queues the job, same-app queue kick times out, direct advisor LLM times out at 15 seconds, tool-agent starts with a 20k prompt, and Vercel kills the cron request at 60 seconds.
- No runtime code, schema, env, route, prompt, or deployment behavior changed.

## 2026-05-24 - Vercel Production Env Audit and Calling Secret Repair

- Audited the Vercel Production environment for `wa-followup-saas-bmbj` against the repo's runtime env usage and `.env.example`.
- Confirmed core production envs are present: app URLs, NextAuth secret, admin credentials, database URLs, Supabase storage config, durable-storage flag, cron secret, WhatsApp verify token, worker tuning, logging, and Meta token-renewal tuning.
- Found `VAPI_SERVER_SECRET` present in Vercel but blank when pulled for production, which would make Vapi webhook/tool authentication fail.
- Added/replaced sensitive Production envs for voice provider authentication: `VAPI_SERVER_SECRET`, `AI_CALLING_TOOL_SECRET`, `AI_CALLING_WEBHOOK_SECRET`, `BOLNA_TOOL_SECRET`, and `BOLNA_WEBHOOK_SECRET`.
- Rotated those five values once more into `.env.calling-secrets.local` so the same generated bearer tokens are available locally for Vapi/Bolna native platform setup without exposing them in chat.
- Redeployed the current Vercel production deployment after the env update so the new environment variables are active.
- Verified the production Supabase database connection through Prisma and confirmed the production alias returns HTTP 200.

## 2026-05-24 - WhatsApp Agent Runtime Stage Extraction

- Extracted major `handleIncomingMessage` runtime stages into local helpers for context/turn setup, runtime/prompt preparation, agent execution, auto-booking repair, lead update/timeline/CRM sync, lead-facing qualification shaping, and fallback timeline notes.
- Preserved the existing side-effect order: stale-turn check, workspace config load, architecture gate, context build, runtime/prompt trace, agent execution, agent decision, optional auto-booking repair, lead update, reply shaping, WhatsApp send, automation-state update, fallback notes, deterministic routing, and post-reply maintenance.
- No route paths, API response shapes, prompt text, provider behavior, routing rules, WhatsApp send behavior, or database schema changed.

## 2026-05-24 - WhatsApp Production Queue Pipeline Test

- Added a production-path WhatsApp pipeline contract test that simulates a Meta webhook intake, verifies immediate read/typing receipt, stores the inbound message, queues `PROCESS_INBOUND_MESSAGE`, leaves the provider event pending, then runs the automation worker processor and confirms Priya receives the queued payload.
- Added a source-level guard proving the WhatsApp webhook route does not import or call `handleIncomingMessage` or `processAutomationJobsByIds` inline.
- No runtime, route, schema, prompt, or UI behavior changed.

## 2026-05-24 - AI Settings LLM Tool Test

- Added a workspace-admin `POST /api/integrations/ai/test` endpoint that resolves the selected/saved chatbot runtime config and runs a live simulated WhatsApp tool-chat.
- The simulation checks direct chat plus the required Priya tool flow: memory lookup, knowledge lookup, WhatsApp reply staging, and conversation finalization.
- Added a `Test LLM + Tools` button to Dashboard Settings -> AI with pass/fail details for each simulated tool and the staged WhatsApp reply preview.
- Existing AI settings save validation is unchanged; this deeper test is explicit and does not write leads, messages, bookings, WhatsApp sends, or provider credentials.
- Added a static contract test covering the new route, runtime simulation, and settings button.

## 2026-05-24 - NVIDIA NIM Chatbot Provider

- Added `NVIDIA` as a workspace-level chatbot LLM provider for the WhatsApp/Priya runtime.
- Added curated/default NVIDIA model `meta/llama-3.3-70b-instruct`.
- Wired NVIDIA NIM through the OpenAI-compatible chat endpoint `https://integrate.api.nvidia.com/v1` for direct chat completions and tool-agent calls.
- Added the `NVIDIA` value to the Prisma `LLMProvider` enum, reset SQL, and a forward Prisma migration.
- Added NVIDIA NIM to Dashboard Settings -> AI provider selection, API-key helper copy, integration metadata, and provider setup docs.
- Existing workspaces are not switched automatically; an admin must select NVIDIA and save a workspace NVIDIA API key.
- Validation passed: Prisma schema validation/generation, `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, `git diff --check`, and GitNexus changed-flow review.
- Production migration `20260524123000_add_nvidia_llm_provider` was applied on 2026-05-24. Verification confirmed the live `LLMProvider` enum includes `NVIDIA` and `_prisma_migrations` records the migration.

## 2026-05-24 - Batch G Consultant Desk Intelligence

- Extended `/api/consultants/me` with consultant-facing lead intelligence derived from Priya's stored `realEstateQualification` metadata: intent, summary, six real-estate data points, missing fields, fields Priya asked for, next best action, call recommendation, and update time.
- Added automation handoff state to consultant desk leads so human handoff requirements are visible next to assigned leads.
- Added `unassignedHandoffs` to the consultant desk API for workspace leads with no assigned consultant and `LeadAutomationState.status = HANDOFF_REQUIRED`.
- Updated `/dashboard/consultant` to show a Priya Brief on each assigned lead, a handoff-alert stat, and an unassigned handoff alert panel with links back to the lead detail page.
- Did not change lead routing, consultant assignment logic, lead scoring, or Priya qualification write behavior.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.

## 2026-05-23 - Batch F Schema Alignment for TXT/CSV Knowledge

- Restricted Prisma `DocumentSource` to `TEXT`, `CSV`, and `TXT` so PDF and URL knowledge sources are no longer valid at the schema-contract level.
- Removed the now-impossible PDF branch from `processKnowledgeDocument`; upload and processing paths already reject unsupported source types before this service runs.
- Aligned `supabase/reset-schema.sql` with the current product schema: no `vector` extension, no `EmbeddingProvider` enum, no AI embedding columns, no `DocumentChunk.embedding`, no HNSW embedding index, TXT/CSV/TEXT-only knowledge source enum, and `AutomationJobType.APPLY_LEAD_ROUTING` included.
- Added guarded migration `20260523153000_restrict_knowledge_sources_to_text_csv`; it refuses to run if any production `KnowledgeDocument` rows still use `PDF` or `URL`.
- Production preflight found zero `PDF` or `URL` knowledge rows. The production migration was applied on 2026-05-24 and verification confirmed `DocumentSource` now contains only `TEXT`, `CSV`, and `TXT`.
- Validation passed: Prisma schema validation/generation, `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, `git diff --check`, and GitNexus low-risk review for tracked edits.

## 2026-05-23 - Production Migration Applied for Lead Routing Jobs

- Pulled production environment variables locally through the linked Vercel project without printing secret values.
- Applied Prisma migration `20260523124500_add_apply_lead_routing_job` to production.
- Verified `AutomationJobType.APPLY_LEAD_ROUTING` exists in production and the migration is recorded in `_prisma_migrations`.
- Removed the temporary `.env.production.local` file after verification.
- Supabase connector SQL tools were not exposed in this session, so the migration was applied through Prisma using the production database URL from Vercel env.

## 2026-05-23 - Batch E Bolna Sequence Validation and Knowledge Isolation

- Updated sequence activation validation so AI Call nodes accept active Bolna.ai workspace configuration using the same required fields as the runtime: Bolna API key, Agent ID, and outbound phone number.
- Kept Vapi validation intact, including Vapi manual assistant ID validation only for Vapi provider mode.
- Added workspace enforcement inside `processKnowledgeDocument` so a document is loaded and failed only through its owning knowledge base workspace.
- Added tests proving Bolna-only AI Call sequence validation passes and mismatched workspace knowledge processing is rejected without processing the document.
- Validation passed: focused Batch E tests, `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.

## 2026-05-23 - Batch D Post-Reply Routing Timeout Recovery

- Added durable `APPLY_LEAD_ROUTING` automation jobs for WhatsApp post-reply routing recovery.
- When post-reply deterministic routing returns `routing_deferred`, WhatsApp processing now enqueues a routing recovery job with the same routing reference time.
- Added lead-routing-owned job processing so recovery jobs run through `evaluateAndApplyLeadRouting` instead of duplicating routing logic in the WhatsApp agent.
- Added deterministic routing job reactivation for cancelled/failed duplicate routing jobs, preventing replay from cancelling existing follow-up/call jobs and then failing to recreate them because of dedupe keys.
- Added Prisma migration `20260523124500_add_apply_lead_routing_job` for the new automation job enum value.
- Added tests proving routing recovery replays without duplicate WhatsApp follow-up or AI call jobs.
- Validation passed: `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.

## 2026-05-23 - Batch C WhatsApp Fallback Failure Protection

- Changed transient WhatsApp AI runtime failures so they prepare the existing technical fallback reply instead of throwing before the lead receives a response.
- Neutralized the technical fallback WhatsApp copy so it confirms receipt without exposing internal processing failures to the lead.
- Added inbound automation failure recording so unrecovered `PROCESS_INBOUND_MESSAGE` jobs mark the provider event failed before rethrowing into the retry/dead-letter path.
- Preserved no-double-reply behavior: if fallback reply sending succeeds, the inbound provider event is processed; if sending fails, the job still fails and retries.
- Added production contract tests for transient fallback behavior and inbound provider-event failure visibility.
- Validation passed: `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.

## 2026-05-23 - Batch B Qualification-Aware Lead Routing

- Updated deterministic lead routing to read Priya's stored `realEstateQualification` metadata from `Lead.metadata`.
- WhatsApp no-reply routing now respects `shouldTriggerCall`; if Priya marks it false, the app does not schedule an AI call.
- WhatsApp follow-up routing now uses `missingDataPoints` and `askedFor` to generate a specific deterministic follow-up instead of always sending the generic budget/location prompt.
- Scheduled AI-call jobs now carry Priya's call decision fields, and the scheduled-call guard blocks jobs with `shouldTriggerCall: false`.
- Hot-lead priority callbacks still exist, but they are blocked when Priya explicitly says no call should happen.
- Added routing simulation coverage for call-blocked leads, missing-data follow-up timing, and scheduled-call guard behavior.
- Preserved backward compatibility for leads without structured qualification metadata: existing form and WhatsApp routing still schedules the same follow-up/call path.

## 2026-05-23 - Batch A Production Queue Enforcement

- Removed WhatsApp webhook inline AI execution from the runtime dispatch path.
- WhatsApp inbound webhooks now store the inbound message, enqueue `PROCESS_INBOUND_MESSAGE`, and hand off to the cron/worker path without calling `processAutomationJobsByIds`.
- Changed WhatsApp inline policy defaults so inline processing and queue-kick inline fallback are disabled by default and blocked in production.
- Added a queue dispatch secret check; if `CRON_SECRET` is missing after an inbound AI job is queued, the webhook records trace diagnostics and returns `503` instead of silently falling back to inline work.
- Updated queue policy tests for worker/cron-only defaults and `CRON_SECRET` detection.
- Risk: production must have a working `CRON_SECRET` plus GitHub Actions cron, Vercel cron, or standalone automation worker. Without that, inbound AI jobs will be queued but the webhook intentionally fails loudly.

## 2026-05-23 - Repo Worktree Hygiene

- Added a root `AGENTS.md` with concise operating rules for future coding agents.
- Expanded `CLAUDE.md` with stack, runtime, and required-reading context while keeping the GitNexus block.
- Kept `.claude/skills/gitnexus/*` in the repo because the root GitNexus context points to those skill files.
- No runtime behavior changed in this hygiene pass.

## 2026-05-23 - WhatsApp Agent Latency Tracing and Production Contract Tests

- Added a small dependency-free latency trace helper for cumulative stage timings.
- Instrumented `handleIncomingMessage` around stale checks, config load, context build, runtime resolution, prompt composition, direct advisor calls, tool-agent calls, lead updates, WhatsApp reply send, automation-state update, and deterministic routing.
- Added latency diagnostics to WhatsApp agent logs and AI turn trace diagnostics without changing route paths, response shapes, routing decisions, provider selection, or WhatsApp reply sending behavior.
- Tightened the direct Priya advisor prompt so its JSON contract explicitly includes intent, summary, six real-estate data points, missing fields, asked fields, consultant next action, and no-reply call recommendation.
- Added tests for latency tracing and the WhatsApp production prompt/tool contract.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.

## 2026-05-23 - WhatsApp Direct Advisor Latency Path

- Added a WhatsApp-only direct advisor path for normal Priya advisory and qualification turns.
- Normal real-estate questions now use the already-loaded lead/database/knowledge context and make one structured JSON LLM call through `qualifyLead` instead of the two-round tool-agent path.
- Kept the existing tool-agent path for visual asset sends, prior-memory questions, and human handoff requests because those require actual tools/side effects.
- Did not change the shared `runToolAgent` timeout because GitNexus marks it CRITICAL impact across WhatsApp, sequences, settings validation, and follow-up template generation.
- Added tests for direct-advisor routing and prompt safety.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.

## 2026-05-22 - Sequence Template Approval Visibility

- Exposed recent `WhatsAppTemplateLearning` records through `/api/templates` so the sequence builder can show Meta rejection/approval learnings.
- Added a Meta return log panel in the sequence node template details view with submission responses, submission errors, status sync results, approval attempts, and latest learnings.
- Reused the existing submit/check Meta controls for scheduled message nodes, not only regular send-message nodes.
- Did not change Meta submission/sync internals or sequence delivery logic because `syncTemplateStatus` is a critical runtime path used by cron, sequence execution, template routes, and automation jobs.

## 2026-05-22 - Real-Estate Sequence Starter Templates

- Added source-controlled real-estate sequence templates for new-lead no-reply, qualified-not-booked, booked reminder, hot-lead callback, long-term nurture, and blank custom flows.
- Updated `/dashboard/sequences` creation so operators can start from a safe template instead of a trigger-only draft.
- Added sequence builder notes documenting the current runtime limits and the exact backend work required before a real drag-and-drop if/else builder can be safely exposed.
- Did not add decorative if/else nodes yet because current validation/runtime cannot execute branching graphs.

## 2026-05-22 - Local End-to-End Pipeline Test Harness

- Added `npm run test:pipelines:local` to run a disposable local database-backed simulation suite through `/api/test/simulate`.
- Added Docker Compose config for a local `pgvector/pgvector:pg16` Postgres test database on port `55432`.
- Added a local-only simulator auth bypass guarded by `NODE_ENV !== "production"` and `ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS=true`, so automated local pipeline tests can hit protected simulator routes without weakening production.
- Seeded mock WhatsApp, AI, and Vapi config before local pipeline checks so the WhatsApp pipeline runs without real provider credentials.
- Made the full customer journey simulator explicitly start the simulation AI-call sequence if chat routing has not already created a call log.
- Replaced the stale `scripts/run-tests.js` Retell-era simulator script with a wrapper around the new pipeline runner.
- Documented the workflow in `docs/local-pipeline-test-guide.md`.

## 2026-05-22 - WhatsApp Immediate Read Receipt and Typing Indicator

- Moved inbound WhatsApp read receipt handling to the earliest safe webhook point: after workspace lookup and signature verification, before provider-event recording, lead lookup/create, conversation work, message persistence, sequence cancellation, automation-state updates, and AI queueing.
- Added a route-local Meta Graph API read receipt payload that includes `typing_indicator: { type: "text" }` when the inbound message is eligible for AI processing.
- Avoided changing the shared `WhatsAppClient` surface because GitNexus marked it CRITICAL impact across outbound sends, sequences, manual conversations, automation, webhooks, and simulations.
- Preserved duplicate handling, lead creation, conversation storage, AI queueing, and outbound reply behavior.

## 2026-05-22 - WhatsApp Hobby Runtime Queue Safety

- Vercel rejected minute-level cron registration because the current account is on Hobby, so the cron file was not kept.
- Kept WhatsApp webhook inline processing enabled for this Hobby deployment until a Pro cron or external worker exists.
- Tightened inline fallback defaults to one job and one worker for controlled emergency/local use.
- Added a deterministic repeated-greeting fast path so messages like `Helllo` after the buy/rent/property-management prompt do not invoke the slow tool-agent path.
- Updated queue policy tests and orchestration docs to match the current production constraint.

## 2026-05-22 - WhatsApp Webhook Timeout Guard

- Fixed the production failure where a lead replying "Yes" after the first WhatsApp greeting could leave `PROCESS_INBOUND_MESSAGE` jobs stuck in `LEASED` with no chatbot reply.
- Added a deterministic fast path for short affirmative replies to the initial "buy, rent/lease, or property-management" prompt so Priya asks for the missing choice without invoking the slow tool-agent.
- Changed WhatsApp post-reply processing so deterministic routing gets a small bounded budget after the reply, while memory refresh and trace completion run best-effort instead of holding the automation job open until Vercel times out.
- Validation passed: `npx tsc --noEmit`, `npm test`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.

## 2026-05-22 - Dashboard Test AI Call Button Guard

- Fixed `/dashboard/test` AI Call simulation so pasting a lead ID is enough to enable the call lifecycle button.
- The button now requires either a workspace ID or a lead ID, matching the simulator authorization path that can resolve workspace access from a lead ID.
- The request payload now omits blank workspace/lead values instead of sending empty strings.

## 2026-05-22 - Priya Structured Qualification JSON

- Added a provider-neutral real-estate qualification contract for Priya's final WhatsApp turn state.
- The final stored payload now includes `message`, `intent`, `summary`, six `dataPoints`, `missingDataPoints`, `askedFor`, `consultantNextBestAction`, and `shouldTriggerCall` while preserving the existing `suggestedResponse` WhatsApp send path.
- Stored structured qualification state in lead metadata under `realEstateQualification` and kept `realEstateProfile` synced from explicit data points/profile patches.
- Added loan approval/financing as a required real-estate qualification field.
- Added structured facts to the lead memory prompt so Priya can ingest prior data points, summaries, calls, bookings, and outbound/inbound context before replying.
- Documented the JSON output contract in `docs/real-estate-lead-system/04-priya-json-output-contract.md`.
- Validation passed: `npx tsc --noEmit`, `npm test`, `npx eslint .`, and `npm run build`.

## 2026-05-22 - Priya Agent Identity Prompt

- Added "Priya" as the shared WhatsApp, follow-up, and voice agent identity in the channel prompt overlay.
- Strengthened WhatsApp tool-agent and voice-agent instructions so Priya sounds natural, human, concise, and context-aware without repeatedly introducing herself.
- Updated default qualification, demo WhatsApp, demo voice, real-estate prompt template, and operator docs to use Priya.
- Added a regression test that checks the shared prompt and default templates retain the Priya identity.
- GitNexus marks the shared prompt layer as critical impact because it feeds WhatsApp runtime, sequence follow-ups, prompt preview, voice prompts, and agent transparency; this was limited to prompt text only.

## 2026-05-22 - Remove Knowledge Embeddings and PDF Uploads

- Removed runtime embedding generation, vector storage, embedding provider settings, and embedding reindexing from the knowledge pipeline.
- Changed WhatsApp and voice knowledge lookup to deterministic text/keyword search over stored document chunks.
- Restricted knowledge uploads to TXT and CSV files; PDF knowledge uploads now fail validation before processing.
- Removed PDF parsing dependencies and browser PDF extraction code from the app bundle.
- Removed obsolete tracked Prisma backup schema that still described vector/embedding columns.
- Added Prisma migration `20260522183000_remove_embeddings_from_knowledge` to drop embedding columns, embedding provider fields, vector index, and the `vector` extension from production after code deployment.
- Historical migrations still contain older embedding/vector setup because those migrations have already been baselined in production; editing applied migration history would create Prisma checksum risk.
- Deployed commit `e7777ae` to Vercel production and then applied the production database migration. Verification confirmed no embedding columns, no `vector` extension, migration recorded, and Prisma status up to date.

## 2026-05-22 - Production Database Schema Repair

- Repaired the production Supabase/Postgres schema to match `prisma/schema.prisma` after `/api/dashboard` failed on missing `Booking.consultantId`.
- Added the missing `Consultant` table, lead consultant assignment columns, booking consultant column, `AutomationJobStatus.CANCELLED`, modeled foreign keys, indexes, and workspace-consistency triggers.
- Preflight cleanup impact was zero rows deleted or nulled; existing production data was preserved.
- Baselined all 22 checked-in Prisma migrations in `_prisma_migrations` after `prisma migrate diff` returned an empty migration.
- Skipped `DocumentChunk_embedding_hnsw_idx` in production because `DocumentChunk.embedding` is intentionally dimensionless (`Unsupported("vector")?`) for provider-specific embedding dimensions; Postgres rejects HNSW indexes on unconstrained vector columns.

## 2026-05-22 - Batch 1 Safe Cleanup

- Removed approved unused imports, unused local variables, unused request parameters, and redundant route/banner comments.
- Added `@eslint/eslintrc` as an explicit dev dependency because `eslint.config.mjs` imports `FlatCompat` directly.
- Preserved API route paths, response shapes, UI behavior, and runtime logic.

## 2026-05-22 - Batch 2 Structural Extraction

- Extracted shared Vapi tool-route handling for auth, rate limiting, context lookup, direct-body calls, tool-call loops, and disabled-tool responses.
- Extracted shared AI-calling call POST handling, AI-calling tool wrapper route factory, and provider-neutral AI-calling tool operations.
- Split admin customer config PUT section handling into WhatsApp, AI, and calling handlers; architecture handling was intentionally skipped for this batch.
- Extracted shared lead-memory prompt formatting used by WhatsApp continuity and the main agent prompt composer.
- Split the test simulator route into focused helper modules while keeping the route dispatch and response contracts unchanged.
- Split the dashboard settings tab rendering into parent-owned local render sections so form state and tab behavior remain unchanged.

## 2026-05-22 - Batch 3 High-Risk Refactor

- Extracted `executeSequenceNode` node-type handling into local handlers while keeping the exported orchestrator, route callers, recursion, and return shapes unchanged.
- Extracted `handleIncomingMessage` deterministic turn selection, WhatsApp reply send/persist, post-reply automation-state update, and trace update helpers while preserving side-effect order.
- Removed proven dead code: obsolete WhatsApp tool-agent instruction wrapper, unused WhatsApp imports/constants, unused GitHub Copilot Responses tool-agent path, and orphan helpers left by that removal.
- Did not remove Supabase auth helper files or `@supabase/ssr`; that deletion requires explicit confirmation that the app has no Supabase Auth path. `@supabase/supabase-js` remains required by storage/media code.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, and `git diff --check`.
- GitNexus was re-analyzed after the refactor; `detect_changes` reports high risk from 3 files, 35 symbols, and 7 affected execution flows, expected because the touched functions are core runtime orchestrators.

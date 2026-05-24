# Current Context

## 2026-05-24 - V2 Self-Hosted Rebuild Docs Created

- Hermes was consulted with the full current situation and recommended: rebuild the runtime, salvage the knowledge.
- Created `docs/v2/` as the new v2 source of truth for a self-hosted Linux build without Supabase, Inngest, Vercel cron, or n8n as core runtime dependencies.
- The v2 direction is one web app, one Postgres database, one always-on worker, WhatsApp webhook as intake-only, Priya as strict JSON, dashboard/control room visibility, and database-owned jobs/retries.
- Added docs for product contract, runtime architecture, data model, job system, Priya contract, provider contracts, dashboard/operator contract, v1 acceptance tests, cutover/archive plan, and Hermes consultation summary.
- No runtime code or destructive reset was performed.
- Next required action before deletion/rebuild: freeze current state with a git backup and filesystem backup, then create the clean v2 workspace.

## 2026-05-24 - WhatsApp Chatbot Reliability And Latency Refactor Blueprint

- Added `docs/whatsapp-chatbot-reliability-latency-refactor-plan.md` as the single source document for the required WhatsApp chatbot runtime refactor.
- The blueprint covers the full dependency chain from webhook intake through queue dispatch, worker execution, `handleIncomingMessage`, direct advisor/tool-agent selection, WhatsApp send, trace/provider-event finalization, stale recovery, observability, and production-path testing.
- It defines the required workstreams: durable worker architecture, one-turn reply budget, prompt/context/tool reduction, deterministic classifier expansion, post-reply work decomposition, stale-state recovery, production-path validation, and tenant-safe routing hardening.
- No code changed. The next implementation decision that still needs explicit confirmation is the primary production worker path: Inngest-first or separate always-on worker.

## 2026-05-24 - Production-Grade Default Added To Agent Instructions

- The user explicitly clarified that the goal is not a toy workflow but an earning, revenue-grade multi-tenant lead-conversion system.
- Root and repo `AGENTS.md` now require proactive production-flow mapping before building workflows, pages, prompts, or tools.
- Future work must identify missing tenant isolation, database ownership, dashboard visibility, consultant handoff, retries, observability, and failure handling before creating surface-level artifacts.
- This was recorded in `DECISIONS.md`.
- No runtime code or n8n workflow behavior changed.

## 2026-05-24 - n8n Cleanup And Lead Flow AI Skeletons

- n8n API access was verified through `N8N_API_URL` and `N8N_API_KEY`.
- Existing n8n workflows were exported to `D:\n8n-workflow-backups\20260524-205637` before deletion.
- The only preserved old workflow is `arora sugandhi` with ID `kOTFfE9JLtbmhEHl`.
- 18 old workflows were deleted from n8n.
- The `Lead Flow AI` n8n tag exists with ID `Yy68xFCYOw79lAeo`, but workflow tag attachment through the tested public API calls did not succeed. Workflows are therefore name-prefixed with `Lead Flow AI` and documented in `07-n8n-workflow-inventory.md`.
- Created eight inactive n8n skeleton workflows for the rebuild: implementation index, WhatsApp intake/Priya reply, property/media lookup, no-reply scheduler, AI voice call trigger, voice call completion, consultant handoff, and daily control room audit.
- These skeletons are not production-wired and must not be activated until variables, credentials, app endpoints, and acceptance tests are completed.
- The requested repo backup-and-clear operation remains destructive and still requires explicit confirmation before execution.

## 2026-05-24 - n8n Rebuild PRD Pack Created

- Created `docs/n8n-lead-conversion-prd/` as the product source for moving the automation runtime toward n8n.
- The docs are intentionally non-technical and describe what the system should do in natural language, including if/else lead flows, Priya behavior, consultant/operator experience, and acceptance tests.
- No code was changed. The requested backup-and-clear operation is destructive and still requires explicit confirmation before execution.

## 2026-05-24 - Prompt Contract Separation and Memory Routing Hardening

- The previous prompt architecture reused `DEFAULT_QUALIFICATION_SYSTEM_PROMPT` in both direct JSON mode and tool-agent mode. That created conflicting instructions because the base prompt contained a raw JSON response schema while tool-agent mode requires `replyToLead` and `finalizeConversationTurn`.
- `src/lib/ai/qualify.ts` now keeps Priya's reusable WhatsApp persona/rules separate from `QUALIFICATION_JSON_RESPONSE_CONTRACT`.
- Direct qualification appends the JSON contract every time, so custom workspace chat prompts still produce the required structured fields.
- Tool-agent prompts now get Priya behavior without inheriting the raw JSON response schema.
- `src/lib/ai/whatsapp-direct-advisor.ts` now tells Priya to continue the thread, answer the latest message first, avoid repeated questions, and ask one focused follow-up.
- Direct-advisor path classification now routes plural memory questions such as "previous conversations" to the interaction-memory tool path.
- Validation passed: `npx tsc --noEmit`, `npm test`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.

## 2026-05-24 - WhatsApp JSON Leak and Duplicate Reply Guard

- The screenshot showing Priya sending full qualification JSON to the lead was caused by mixed provider output: human text followed by a JSON object. The old parser only accepted raw/fenced JSON and then used the entire raw provider response as `suggestedResponse`.
- `src/lib/ai/qualify.ts` now extracts the first balanced JSON object from mixed text and uses a safe fallback if parsing still fails.
- `src/lib/services/whatsapp-agent.ts` now treats embedded/fenced qualification JSON as internal data, strips it from the lead-facing reply, and prefers the parsed `message`/`suggestedResponse` field.
- After WhatsApp send succeeds, later persistence/routing failures are logged but do not rethrow into the automation job. This prevents the same inbound message from retrying and sending duplicate fallback replies.
- Memory questions using plural wording such as "previous conversations" now route to the deterministic interaction-memory path.
- Current validation for this hotfix passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, and `git diff --check`.
- Remaining live check after deploy: send a real WhatsApp turn with budget/location text and confirm the lead sees only a natural message while the dashboard still stores the structured qualification fields.

## 2026-05-24 - Inngest Production Env Activation

- The Inngest Vercel integration is installed for project `wa-followup-saas-bmbj`.
- Production has `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `AUTOMATION_DISPATCH_PROVIDER=inngest`, `INNGEST_APP_ID=leadflow-ai`, Inngest sweep/concurrency envs, and `INNGEST_SERVE_ORIGIN`.
- Latest redeployed production URL is `https://wa-followup-saas-bmbj-kwybtnlfh-mohit2777s-projects.vercel.app`, aliased to `https://wa-followup-saas-bmbj.vercel.app`.
- `/api/inngest` returns an Inngest SDK `401 Unauthorized` for unsigned manual curl requests, which confirms middleware is no longer blocking it. Signed Inngest sync/execution requests should be accepted.
- Next live check: sync/verify the app in Inngest and confirm both functions appear: `process-queued-automation-job` and `sweep-due-automation-jobs`.

## 2026-05-24 - Inngest Endpoint Middleware Bypass

- Public production check showed `/api/inngest` was redirecting to login through app middleware.
- `src/middleware.ts` now treats `/api/inngest` as a public integration endpoint, matching `/api/webhooks` and `/api/cron`.
- The endpoint is still protected by Inngest's signing-key verification once `INNGEST_SIGNING_KEY` is configured.
- Do not paste `INNGEST_SIGNING_KEY` into Inngest's "Deployment protection key" field; that field is only for Vercel Deployment Protection bypass.

## 2026-05-24 - Dependency Audit Clean and Inngest Queue Sweep

- `googleapis` is upgraded to `172.0.0`; the vulnerable old `uuid` chain is gone.
- `npm audit --audit-level=moderate` reports zero vulnerabilities after the upgrade.
- Inngest now has two automation functions:
  - `process-queued-automation-job`: event-driven processing for newly queued jobs.
  - `sweep-due-automation-jobs`: scheduled every minute by default to recover expired leases and process due automation jobs.
- The scheduled sweep calls the existing `processDueAutomationJobsBatch` path instead of introducing a second queue implementation.
- Sweep defaults are conservative for free-tier/low-resource operation: `INNGEST_AUTOMATION_SWEEP_LIMIT=5`, `INNGEST_AUTOMATION_SWEEP_CONCURRENCY=2`, and one active sweep at a time.

## 2026-05-24 - WhatsApp Direct Advisor Timeout Fallback

- Normal WhatsApp turns still try the direct Priya advisor path first.
- If that direct advisor call fails with a transient runtime error such as timeout, rate limit, temporary provider failure, or network reset, the app now sends the existing technical fallback reply instead of starting the slower tool-agent path.
- This prevents the known production failure pattern: 15 second direct advisor timeout -> full tool-agent starts with a large prompt -> Vercel kills the job before any WhatsApp reply is sent.
- Tool-agent mode still runs for turns that are classified as needing side effects such as assets, explicit memory recall, or handoff.

## 2026-05-24 - Inngest Durable Dispatch Added Locally

- WhatsApp webhook intake still stores inbound messages, marks read/typing, and queues `PROCESS_INBOUND_MESSAGE`; it still does not call Priya inline.
- New optional dispatch mode: set `AUTOMATION_DISPATCH_PROVIDER=inngest` with `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`.
- In Inngest mode, the webhook sends one idempotent `leadflow/automation.job.queued` event per queued automation job. The event id is the database job id.
- `/api/inngest` registers `process-queued-automation-job`, which leases the database job by id and runs `processAutomationJobsByIds` with per-lead concurrency 1.
- The Inngest worker lease is 75 seconds to avoid a second worker leasing the same job while Vercel may still be running the first invocation.
- Cron remains the default dispatch provider and also remains the fallback if Inngest is selected but dispatch/config fails and `CRON_SECRET` is available.
- `package.json` now requires Node `>=20.11.0` because Inngest v4 requires Node 20+.
- `npm audit fix` removed the safe `qs` advisory. `npm audit` still reports 4 moderate findings through `googleapis@144.0.0`; the available fix is a breaking major upgrade to `googleapis@172.0.0` and remains flagged for a separate dependency-upgrade pass.
- This improves dispatch durability and concurrency control, but a single heavy Priya turn still runs inside the existing `handleIncomingMessage` job path. Further speed work should split or shorten that critical job path.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.

## 2026-05-24 - WhatsApp Chat Agent Production Diagnosis

- Added `WHATSAPP-CHAT-AGENT-DIAGNOSIS.md` as the current source-of-truth diagnosis for the live WhatsApp "blue tick but no reply" issue.
- Production evidence shows WhatsApp read receipt and typing indicator succeed, the inbound message is stored, and a `PROCESS_INBOUND_MESSAGE` job is queued.
- The latest failed production turn is stuck with `ProviderEvent.PENDING`, `AutomationJob.LEASED`, and `AgentTurnTrace.RUNNING`.
- Vercel production has no configured cron jobs; the repo has a GitHub Actions cron file, but GitHub CLI was not authenticated locally and production DB state shows the queue is not continuously draining.
- The failure chain is: same-app queue kick timeout -> NVIDIA direct advisor timeout after 15 seconds -> tool-agent starts with a 20k prompt -> Vercel 60 second function timeout -> no WhatsApp reply send.
- Next technical move should be architecture work: durable worker/recovery loop first, then WhatsApp LLM timeout behavior and prompt/runtime simplification.

## 2026-05-24 - Vercel Production Env Audit

- Vercel project `wa-followup-saas-bmbj` is linked locally through the CLI.
- Production env audit found the core app/database/storage/admin/cron/WhatsApp envs present.
- `VAPI_SERVER_SECRET` was listed in Vercel but blank in the pulled production env, and the provider-neutral/Bolna calling secrets were missing.
- Production now has sensitive envs for `VAPI_SERVER_SECRET`, `AI_CALLING_TOOL_SECRET`, `AI_CALLING_WEBHOOK_SECRET`, `BOLNA_TOOL_SECRET`, and `BOLNA_WEBHOOK_SECRET`.
- The generated production calling secrets are mirrored in gitignored `.env.calling-secrets.local` for Vapi/Bolna native platform setup; do not commit or expose this file.
- Production was redeployed after the env update so the new secrets are active.
- Supabase production connectivity was verified with a Prisma `SELECT` query through Vercel production envs.
- Preview env setup for these newly added calling secrets was not completed because the Vercel CLI requires a preview git branch in non-interactive mode; production is the configured target.
- Temporary pulled env audit files were removed after verification.

## 2026-05-24 - WhatsApp Agent Runtime Stage Extraction

- `handleIncomingMessage` now delegates major runtime stages to local helpers inside `src/lib/services/whatsapp-agent.ts`.
- Extracted helpers cover context/turn setup, runtime/prompt preparation, agent execution, auto-booking repair, lead update/timeline/CRM sync, lead-facing qualification shaping, and fallback timeline notes.
- This is a runtime readability refactor only. It does not change WhatsApp webhook intake, queue/worker dispatch, prompt construction, LLM provider calls, WhatsApp reply sending, automation-state updates, deterministic routing, or API response shapes.
- Targeted WhatsApp tests and typecheck passed before the full validation pass.

## 2026-05-24 - WhatsApp Production Queue Pipeline Test

- Added `test/whatsapp-production-queue-pipeline.test.cjs`.
- The test exercises the production-style path without a real database or provider: fake Meta webhook -> immediate read/typing receipt -> inbound message stored -> `PROCESS_INBOUND_MESSAGE` job queued -> queue kick requested -> worker `processAutomationJob` invokes `handleIncomingMessage` through the queued payload -> provider event marked processed.
- The same test file includes a guard that the webhook source does not import or call `handleIncomingMessage` or `processAutomationJobsByIds` inline.
- This is test-only architecture hardening. No runtime code was changed.

## 2026-05-24 - AI Settings LLM Tool Test

- Dashboard Settings -> AI now has a `Test LLM + Tools` button.
- The button calls `POST /api/integrations/ai/test`, which resolves the current draft/saved workspace chatbot provider, model, and credential without exposing secrets.
- The route runs a live simulated WhatsApp tool-chat through `simulateWhatsAppAgentToolUsageChat`.
- The simulation checks direct chat and the required Priya tool path: `lookupInteractionMemory`, `lookupKnowledgeBase`, `replyToLead`, and `finalizeConversationTurn`.
- The test is read-only/in-memory. It does not create leads, write messages, book appointments, send WhatsApp messages, or change the saved AI config.

## 2026-05-24 - NVIDIA NIM Chatbot Provider

- NVIDIA NIM has been added as a workspace-level chatbot provider option.
- The curated/default NVIDIA model is `meta/llama-3.3-70b-instruct`.
- The runtime uses NVIDIA's OpenAI-compatible base URL `https://integrate.api.nvidia.com/v1` for direct Priya JSON calls and tool-agent validation/tool calls.
- Dashboard Settings -> AI now exposes NVIDIA NIM and accepts a workspace-level NVIDIA API key.
- Prisma schema, reset SQL, and a forward migration add the `NVIDIA` `LLMProvider` enum value.
- Existing workspaces keep their current provider/model until changed manually.
- Validation passed: Prisma schema validation/generation, `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, `git diff --check`, and GitNexus changed-flow review.
- Production migration `20260524123000_add_nvidia_llm_provider` is applied and verified. The temporary Vercel-pulled `.env.production.local` file should remain removed after migration work.

## 2026-05-24 - Batch G Consultant Desk Intelligence

- Local Batch G implementation is complete.
- `/api/consultants/me` now enriches assigned leads with Priya's `realEstateQualification` fields and automation handoff state.
- The same API now returns `unassignedHandoffs` for workspace leads with no assigned consultant and `LeadAutomationState.status = HANDOFF_REQUIRED`.
- `/dashboard/consultant` now shows a Priya Brief per assigned lead: summary, intent, known data points, missing data points, fields Priya asked for, and consultant next best action.
- `/dashboard/consultant` now shows a handoff alert count and an unassigned handoff alert panel linking to each lead.
- Lead routing, consultant assignment, scoring, and qualification write paths were not changed.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.

## 2026-05-23 - Batch F Schema Alignment Prepared

- Local Batch F code/schema alignment is complete.
- Prisma `DocumentSource` now only allows `TEXT`, `CSV`, and `TXT`.
- `supabase/reset-schema.sql` no longer creates vector, embedding provider fields, embedding columns, HNSW embedding index, PDF knowledge source, or URL knowledge source.
- Reset SQL now includes `AutomationJobType.APPLY_LEAD_ROUTING`, matching the already-applied production Batch D migration.
- Guarded migration `20260523153000_restrict_knowledge_sources_to_text_csv` is present and will refuse to run if any production `KnowledgeDocument` rows use `PDF` or `URL`.
- Production preflight found zero `PDF`/`URL` knowledge rows, and the restriction migration was applied on 2026-05-24.
- Production verification passed: `DocumentSource` now contains only `TEXT`, `CSV`, and `TXT`, and Prisma migration status reports the database schema is up to date.
- Validation passed: Prisma schema validation/generation, `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, `git diff --check`, and GitNexus low-risk review for tracked edits.

## 2026-05-23 - Production Lead Routing Job Migration Applied

- Production database is now up to date with migration `20260523124500_add_apply_lead_routing_job`.
- Verification passed: `AutomationJobType.APPLY_LEAD_ROUTING` exists and `_prisma_migrations` records the migration as applied.
- The temporary `.env.production.local` file created by Vercel env pull was removed after verification.
- Supabase connector SQL tools were not exposed to this session even after installation; Prisma migrate was used against the production database URL from Vercel env.
- Batch F analysis is next: align `supabase/reset-schema.sql`, Prisma `DocumentSource`, and production migration plan with TXT/CSV-only knowledge.

## 2026-05-23 - Batch E Bolna Sequence Validation and Knowledge Isolation

- Batch E is complete and awaiting user review before Batch F.
- `validateSequenceActivationForWorkspace` now validates AI Call nodes by selected workspace calling provider.
- Bolna.ai sequence validation requires an active config with `bolnaApiKey`, `bolnaAgentId`, and `bolnaFromPhoneNumber`, matching `triggerBolnaCall`.
- Vapi sequence validation still requires active Vapi API key and phone number, plus assistant ID only when Vapi manual mode is enabled.
- `processKnowledgeDocument` now loads documents through `knowledgeBase.workspaceId` and scopes failure-state updates by the same workspace.
- Validation passed: focused Batch E tests, `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.
- GitNexus detect changes reports high risk from sequence activation validation paths, expected because the validator feeds sequence GET/PUT activation checks.

## 2026-05-23 - Batch D Post-Reply Routing Timeout Recovery

- Batch D is complete and awaiting user review before Batch E.
- WhatsApp post-reply routing now captures a stable routing reference time and passes it into `evaluateAndApplyLeadRouting`.
- If post-reply routing returns `routing_deferred`, `handleIncomingMessage` enqueues a durable `APPLY_LEAD_ROUTING` automation job.
- `processAutomationJob` now handles `APPLY_LEAD_ROUTING` by delegating to `processLeadRoutingEvaluationJob` in lead routing.
- `lead-routing.ts` owns routing recovery enqueue/process helpers and reactivates cancelled/failed duplicate deterministic routing jobs so replay does not lose follow-up or AI-call jobs.
- Prisma migration `20260523124500_add_apply_lead_routing_job` adds the new automation enum value.
- Validation passed: focused routing recovery tests, `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.
- GitNexus detect changes reports medium risk from eight files and three affected execution flows.

## 2026-05-23 - Batch C WhatsApp Fallback Failure Protection

- Batch C is complete and awaiting user review before Batch D.
- Transient AI provider/runtime failures in `handleIncomingMessage` now continue through the technical fallback reply path instead of throwing before a WhatsApp reply is sent.
- The technical fallback lead-facing message no longer mentions internal processing issues.
- `PROCESS_INBOUND_MESSAGE` now records provider-event failure immediately when WhatsApp processing still throws, then rethrows so retry/dead-letter behavior remains intact.
- Design decision: fallback-sent jobs are not intentionally failed because that would cause retry-driven duplicate WhatsApp replies. Failures are made visible through timeline/trace/provider-event recording.
- Validation passed: `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.
- GitNexus detect changes reports medium risk from five symbols and three affected execution flows.

## 2026-05-23 - Batch B Qualification-Aware Routing

- Batch B is complete and awaiting user review before Batch C.
- `evaluateAndApplyLeadRouting` now loads `Lead.metadata.realEstateQualification` and uses Priya's structured fields for no-reply routing decisions.
- `shouldTriggerCall: false` now prevents WhatsApp/form no-reply AI call scheduling and also blocks scheduled deterministic AI-call jobs if that payload reaches the worker.
- `missingDataPoints` and `askedFor` now control whether WhatsApp follow-up is scheduled and what deterministic follow-up text asks for.
- Leads without structured Priya metadata keep the previous routing behavior for backward compatibility.
- Validation passed: focused lead-routing simulation, `npx tsc --noEmit`, `npx eslint .`, `npm test`, and `npm run build`.
- GitNexus pre-change impact marked `evaluateAndApplyLeadRouting`, `loadRoutingSnapshot`, `scheduleAiCallback`, `scheduleWhatsAppFollowUp`, and `shouldSchedulePriorityAiCall` as critical because they feed WhatsApp, form intake, dashboard status changes, Vapi, Bolna, and automation jobs.

## 2026-05-23 - Batch A Production Queue Enforcement

- Batch A is complete and awaiting user review before Batch B.
- WhatsApp webhook inline AI execution has been removed from the webhook dispatch path.
- Inbound WhatsApp now stores the message, queues `PROCESS_INBOUND_MESSAGE`, and requires the cron/worker path to drain the job.
- `CRON_SECRET` is now mandatory for queue kick configuration. If it is missing after an AI job is queued, the webhook records trace diagnostics and returns `503` so the production misconfiguration is visible.
- The reliable production path is one of:
  - GitHub Actions cron calling `/api/cron/sequences` with `CRON_SECRET`.
  - Vercel cron calling `/api/cron/sequences` with `CRON_SECRET`.
  - Standalone `npm run worker:automation` with `APP_URL` or `NEXTAUTH_URL` plus `CRON_SECRET`.
- Validation passed: queue policy test, `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, `git diff --check`, and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS`.
- GitNexus detect changes reports medium risk from the WhatsApp webhook route and queue policy changes.

## 2026-05-23 - Repo Worktree Hygiene

- Root agent context is now explicit in `AGENTS.md`.
- `CLAUDE.md` now contains stack/runtime context plus the GitNexus block.
- `.claude/skills/gitnexus/*` should be kept with the repo because `CLAUDE.md` references these workflow files.
- Current cleanup goal: commit the validated dirty worktree into a clean restore point without pushing.

## 2026-05-23 - WhatsApp Latency Tracing and Contract Tests

- `handleIncomingMessage` now records cumulative runtime timings for the critical WhatsApp reply path.
- Timed spans include stale inbound check, workspace config load, context build/rebuild, deterministic turn selection, runtime resolution, prompt composition, direct advisor call, tool-agent call, fallback call, lead update, WhatsApp send, automation-state update, and deterministic routing.
- The timings are logged through `handleIncomingMessage.latencyTrace` and stored in AI trace diagnostics when a trace exists.
- The direct Priya advisor prompt now explicitly requires the structured JSON fields needed to sync WhatsApp, memory, calling, and consultant next actions.
- New tests cover the latency helper and the production WhatsApp prompt/tool contract.
- This pass did not modify `buildUnifiedContext`, `runToolAgent`, `qualifyLead`, provider timeouts, routing rules, or database schema.

## 2026-05-23 - WhatsApp Direct Advisor Latency Path

- The 30 second WhatsApp chatbot latency was traced to the normal two-round tool-agent path: provider call, tool/database lookup, provider call, then persistence and WhatsApp send.
- The shared `runToolAgent` timeout was intentionally not changed because it is a CRITICAL shared runtime path for WhatsApp, sequences, settings validation, and follow-up template generation.
- Normal Priya advisory/qualification turns now use a direct WhatsApp advisor mode: the app loads database context first, then calls `qualifyLead` once and stores/sends the resulting structured JSON/message.
- Tool-agent mode remains active for actual side-effect/tool cases: visual assets, interaction-memory recall questions, and human handoff requests.
- Expected effect: normal qualification/advisory turns avoid the extra LLM tool-selection round while keeping Priya's database-backed advisor behavior.

## 2026-05-22 - Sequence Template Approval Visibility

- Sequence node template details now show Meta submission/sync returns and recent template learnings.
- Scheduled Message nodes now reuse the same submit/check Meta controls as Send Message nodes.
- `/api/templates` includes the latest five `WhatsAppTemplateLearning` rows per template.
- Meta submission/sync internals were intentionally left unchanged because GitNexus marks `syncTemplateStatus` as CRITICAL impact across cron, sequence execution, automation processing, and simulations.

## 2026-05-22 - Real-Estate Sequence Templates Added

- `/dashboard/sequences` now creates flows from safe starter templates instead of only a trigger-only blank draft.
- Templates are defined in `src/lib/real-estate/sequence-templates.ts`.
- Available starters: blank, new lead no reply, qualified not booked, booked reminder, hot lead callback, and long-term nurture.
- The full if/else builder is intentionally not implemented yet because current backend validation blocks branching and current `AI_CALL` nodes are terminal.
- Product notes for the future branchable builder are in `docs/real-estate-lead-system/06-sequence-builder-and-templates.md`.

## 2026-05-22 - Local End-to-End Pipeline Test Harness

- `npm run test:pipelines:local` is the new local credibility check for end-to-end runtime paths.
- It starts a disposable local Postgres database, force-pushes the current Prisma schema, seeds a fake workspace, starts a local Next.js server, then exercises WhatsApp, sequence, voice/tool, webhook, inspection, and error paths through `/api/test/simulate`.
- The fake workspace includes mock WhatsApp, AI, and Vapi config, so no real WhatsApp, LLM, Vapi, or Bolna credentials are needed.
- The simulator auth bypass is local-only and requires `ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS=true`; production is not affected.
- The runner refuses known remote production database hosts and expects a localhost DB name containing `test` or `pipeline`.

## 2026-05-22 - WhatsApp Immediate Read Receipt and Typing Indicator

- Inbound WhatsApp webhooks now request the Meta read receipt immediately after workspace lookup and signature verification.
- AI-eligible inbound messages also request WhatsApp's typing indicator while Priya's reply pipeline is processing.
- The fix is route-local to avoid changing the shared WhatsApp client, which GitNexus marks as CRITICAL impact.
- The original lead/conversation/message/automation/provider-event processing order is otherwise preserved.

## 2026-05-22 - WhatsApp Hobby Runtime Queue Safety

- The stuck real WhatsApp conversation for lead `cmpgvig1u00046fijai65nk86` was recovered after deployment.
- The older `Hello` inbound job was superseded, the newer `Yes` inbound job succeeded, and the app sent/read the reply: "Got it. Which one should I help with first: buying, rent/lease, or property-management?"
- The manual cron invocation still hit Vercel's 60 second timeout after completing the useful work, proving webhook inline AI work is still too risky for production.
- Attempted minute-level Vercel cron, but deployment failed because the account is on Hobby and Hobby cron supports daily schedules only.
- Current local fix direction: keep inline processing enabled for this Hobby deployment, keep inline job/concurrency defaults at one, and reduce expensive context work for short deterministic WhatsApp replies.
- Latest production miss: inbound `Helllo` was stored/read and queued, then the full tool-agent called `lookupKnowledgeBase` and timed out. The fix is to treat repeated greetings after the property-choice prompt as deterministic clarification nudges.

## 2026-05-22 - WhatsApp Production Timeout Investigation

- Production Vercel logs showed `POST /api/webhooks/whatsapp` timing out at 60 seconds for the real lead conversation.
- First inbound "Hello" sent the WhatsApp reply but timed out during post-reply work, leaving the automation job leased.
- Second inbound "Yes" entered the full GitHub Copilot tool-agent path, called `lookupInteractionMemory`, and timed out before any reply was sent.
- Local fix is complete:
  - Short affirmative replies to the initial property-intent prompt now use a deterministic fast path.
  - Post-reply deterministic routing is bounded by the remaining request budget.
  - Memory refresh and trace success updates no longer block the automation job from completing after the WhatsApp reply.
- Validation passed: `npx tsc --noEmit`, `npm test`, `npx eslint .`, `npm run build`, `git diff --check`, and GitNexus detect changes reported medium aggregate risk.
- Next production step: deploy this change, then drain or retry the stuck lead's expired `PROCESS_INBOUND_MESSAGE` jobs.

## 2026-05-22 - Dashboard Test AI Call Button Guard

- `/dashboard/test` AI Call simulation now enables the button when either Workspace ID or Lead ID is present.
- A pasted Lead ID can be used directly because simulator authorization resolves the workspace from `leadId` before dispatching to the Vapi simulation handler.
- This is still a lifecycle simulation path and does not create live phone traffic.

## 2026-05-22 - Priya Structured Qualification JSON

- Priya's WhatsApp runtime now produces a final structured qualification state in addition to the lead-facing WhatsApp reply.
- The app still sends WhatsApp text through the existing `suggestedResponse` path, but mirrors the same text into `message` for the final stored JSON contract.
- Structured state is stored in lead metadata under `realEstateQualification` and includes intent, summary, six data points, missing fields, asked fields, consultant next best action, and call-after-no-reply recommendation.
- Required real-estate qualification data points are now: budget, timeline, location, property type/configuration, purpose, and loan approval/financing.
- `realEstateProfile` remains the scoring profile. It is updated from explicit Priya `dataPoints` and `realEstateProfilePatch`, then used for deterministic scoring and next best action.
- The critical deterministic routing engine was not changed in this pass. Existing behavior still schedules WhatsApp follow-up and AI call after no reply; the new structured fields make the reason deterministic and inspectable.
- Validation passed: `npx tsc --noEmit`, `npm test`, `npx eslint .`, and `npm run build`.

## 2026-05-22 - Priya Agent Identity

- The chatbot and voice agent should present as Priya, the workspace lead-conversion advisor.
- Priya identity is enforced in the shared channel prompt overlay, so it applies even when a workspace has custom base prompt text.
- WhatsApp tool-agent contract also names Priya to keep identity present in the strict tool-calling prompt.
- Voice default prompt now names Priya; externally configured native Vapi/Bolna prompts still need to be updated manually on those provider platforms if the app is not provisioning the prompt.
- Risk note: GitNexus reports critical impact for the shared prompt layer because it feeds WhatsApp runtime, sequence follow-ups, prompt preview, voice prompts, and transparency views. No route, schema, tool, or API contract changes were made.

## 2026-05-22 - Embeddings Removed From Knowledge Runtime

- User explicitly chose to remove embeddings because target real estate workspaces will use small TXT/CSV knowledge sets where deterministic text search is lower latency and easier to operate.
- Code changes are complete locally:
  - Knowledge uploads accept TXT, CSV, and raw text only.
  - PDF knowledge upload and browser PDF extraction are disabled.
  - WhatsApp and voice tools use keyword/text search through `searchKnowledgeBaseDetailed`.
  - AI settings no longer expose or persist embedding provider/model/API key fields.
  - Prisma schema no longer contains `DocumentChunk.embedding` or AIConfig embedding fields.
- Validation passed before deployment: `npx prisma generate`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, `git diff --check`, and `npx gitnexus analyze`.
- GitNexus `detect_changes` reports critical aggregate risk because the change touches 42 files, 107 symbols, and 68 execution processes across WhatsApp, voice tools, settings, and schema.
- Code was committed as `e7777ae`, pushed to GitHub `main`, and deployed to Vercel production deployment `dpl_9fAzbDLJxpsu24EExn6FL7JNMcqe`.
- Production migration `20260522183000_remove_embeddings_from_knowledge` was applied after deployment.
- Production verification passed:
  - `AIConfig.embeddingProvider`, `AIConfig.embeddingApiKey`, `AIConfig.embeddingModel`, and `DocumentChunk.embedding` are absent.
  - Postgres `vector` extension is absent.
  - Prisma migration status reports database schema is up to date.
  - Public production root returns 200 and `/api/dashboard` redirects to login instead of raising a schema error.
- Keep `DocumentSource.PDF` enum value for legacy row compatibility. New uploads and processing reject PDF; removing the enum value safely would require a separate data cleanup.

## 2026-05-22 - Production Database Schema Repair

- Production dashboard failure was traced to Prisma error `P2022`: `Booking.consultantId` did not exist in the live Supabase/Postgres database.
- Live database already had application tables but no `_prisma_migrations` history; running `prisma migrate deploy` directly would have tried to recreate existing tables.
- Applied an idempotent repair SQL built from the consultant assignment, cancelled automation job status, and workspace ingestion hardening migrations.
- Verification passed:
  - `Consultant` table exists.
  - `Lead.assignedConsultantId`, `Lead.assignedConsultantAt`, and `Booking.consultantId` exist.
  - 19 target foreign keys and 13 workspace-consistency triggers exist.
  - Dashboard booking Prisma query and lead assigned-consultant relation query execute successfully.
  - `prisma migrate diff --from-url $DIRECT_URL --to-schema-datamodel prisma/schema.prisma --script` returns an empty migration.
  - `prisma migrate status` reports `Database schema is up to date!`.
- `DocumentChunk_embedding_hnsw_idx` was not created because `DocumentChunk.embedding` is a dimensionless vector column; this needs a separate embedding-dimension decision before adding an ANN index.
- `.env.production.local` was pulled from Vercel for the repair and must remain untracked/removed after verification.

## 2026-05-22 - Batch 1 Safe Cleanup

- Restore point before cleanup: `eb307bf Checkpoint production hardening before cleanup`.
- Scope: safe cleanup only. No structural extraction, route behavior changes, or UI behavior changes were made.
- GitNexus was refreshed before editing and used to check the `TemplateDetails` cleanup and representative API route impact.
- Batch 2 is not started. It requires explicit user approval and pre-change signatures before any structural extraction.

## 2026-05-22 - Batch 2 Structural Extraction

- Base commit before Batch 2: `6ce1ce6 chore: Batch 1 cleanup - remove dead imports, unused vars, unused params`.
- User approved Batch 2 with architecture settings skipped, no over-unification of Vapi contexts, simulator fixture dependencies flowing one way, and SettingsPage shared state kept in the parent.
- GitNexus was refreshed before editing and used to inspect impact around AI-calling routes, Vapi handlers, and prompt composition.
- Structural changes completed: shared Vapi tool handler, shared AI-calling call route, AI-calling tool route factory, provider-neutral AI-calling operations, admin customer config section handlers, shared memory prompt formatter, simulator helper split, and parent-owned SettingsPage tab render split.
- Validation: `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, and `git diff --check` passed.
- GitNexus was re-analyzed after extraction and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS` reported critical aggregate risk from 21 tracked files, 68 changed symbols, and 92 affected processes.
- SettingsPage browser smoke reached the expected unauthenticated redirect from `/dashboard/settings` to `/`; full authenticated tab/save smoke was blocked because this checkout has no local `DATABASE_URL`, `NEXTAUTH_SECRET`/`AUTH_SECRET`, or test credentials configured.

## 2026-05-22 - Batch 3 High-Risk Refactor

- Pre-change test baseline was saved at `C:\tmp\wa-followup-batch3-pretest.txt` and passed 41/41 tests.
- GitNexus impact before editing:
  - `executeSequenceNode`: high risk; direct callers are cron sequence route, automation job processor, `startSequence`, and recursive self-call.
  - `handleIncomingMessage`: direct callers are automation job processor and WhatsApp/test simulator flows.
- Completed:
  - `src/lib/services/sequences.ts`: `executeSequenceNode` is now the orchestrator; node-type bodies live in local handlers.
  - `src/lib/services/whatsapp-agent.ts`: deterministic selection, reply send/persist, automation-state update, and trace update logic are extracted into local helpers.
  - `src/lib/ai/chat-agent.ts`: unused GitHub Copilot Responses tool-agent implementation and orphan helpers were removed.
- Validation checkpoints after each major change passed `npx tsc --noEmit` and `npm test`.
- Final validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, and `git diff --check`.
- Final test output saved at `C:\tmp\wa-followup-batch3-final-test.txt` and passed 41/41 tests.
- GitNexus was re-analyzed; `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS` output saved at `C:\tmp\wa-followup-batch3-gitnexus-detect.txt` and reports high risk from 3 files, 35 symbols, and 7 affected flows.
- Supabase Auth helper deletion remains blocked until explicit user confirmation. `@supabase/supabase-js` is still required for storage/media paths.

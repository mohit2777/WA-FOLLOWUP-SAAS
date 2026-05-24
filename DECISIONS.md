# Decisions

## 2026-05-24 - V2 Runtime Rebuild Direction

- Decision: create a v2 documentation source of truth for a self-hosted Linux runtime before any destructive reset.
- Reason: the current app contains valuable product learning but too much accumulated runtime complexity from serverless, Inngest, n8n, Supabase, prompt, and workflow experiments.
- Accepted move: v2 should target one Linux server with app, Postgres database, and always-on worker as the core runtime.
- Accepted move: keep the old app as a reference/backup until v2 Milestone 1 proves the WhatsApp conversion loop.
- Accepted tradeoff: rebuilding the runtime slows immediate patching, but it reduces the risk of continuing a confused system that cannot reliably reply to leads.

## 2026-05-24 - Production-Grade Default Operating Standard

- Decision: future work must default to a revenue-grade multi-tenant SaaS standard, not prototype/skeleton completion.
- Reason: the project goal is an earning lead-conversion platform, and workflow/page/prompt artifacts are misleading if they do not connect to tenant-safe APIs, database ownership, dashboard visibility, consultant handoff, observability, retries, and failure handling.
- Accepted move: agent instructions now require proactive production-flow mapping before building surface-level artifacts.
- Accepted tradeoff: this may slow down rushed requests, but it reduces the chance of creating impressive-looking pieces that cannot run the real pipeline.

## 2026-05-24 - Inngest Owns Scheduled Automation Draining

- Decision: add an Inngest cron function that calls the existing `processDueAutomationJobsBatch` path every minute by default.
- Reason: fresh webhook dispatch alone does not process delayed follow-ups, retries, expired leases, or no-reply routing jobs. A scheduled durable sweep is needed for n8n-like reliability without depending on Vercel Hobby cron.
- Accepted move: keep the database queue and lease logic as the source of truth; Inngest only triggers the existing worker path.
- Accepted tradeoff: one scheduled sweep is intentionally conservative by default. Higher-volume deployments can raise `INNGEST_AUTOMATION_SWEEP_LIMIT` and `INNGEST_AUTOMATION_SWEEP_CONCURRENCY`.

## 2026-05-24 - Direct Advisor Timeout Must Not Start Tool Agent

- Decision: when a normal WhatsApp direct advisor call fails with a transient provider/runtime error, send the existing technical fallback reply instead of falling through to the tool-agent path.
- Reason: production evidence showed direct advisor timeout followed by tool-agent execution caused the whole Vercel request to hit 60 seconds with no WhatsApp reply.
- Accepted tradeoff: the lead gets a less intelligent fallback message for that turn, but the system stays responsive and deterministic instead of silently failing.
- Tool-agent mode remains available for turns that are classified as needing side-effect tools.

## 2026-05-24 - Inngest Dispatch Wraps the Existing Database Queue

- Decision: add Inngest as a durable dispatch layer around `AutomationJob`, not as a replacement for the database queue.
- Reason: the database job row already carries workspace, lead, payload, status, attempts, lease state, trace linkage, and provider-event state. Replacing it would be higher risk than adding durable event delivery and concurrency control on top.
- Accepted move: Inngest event id equals the database job id, and the worker still leases the job before processing. This gives idempotency at the event layer and the database layer.
- Accepted move: cron remains the default provider until production envs are explicitly set to `AUTOMATION_DISPATCH_PROVIDER=inngest`.
- Accepted tradeoff: this does not automatically make a single long LLM turn faster. It makes dispatch/retry/concurrency more reliable; the next speed work must reduce the runtime inside `handleIncomingMessage`.

## 2026-05-23 - Priya JSON Controls No-Reply Call Routing

- Decision: deterministic routing must consume Priya's stored `realEstateQualification` fields before scheduling WhatsApp no-reply follow-ups or AI calls.
- Reason: the previous router scheduled every non-terminal WhatsApp inbound for both WhatsApp retouch and AI call, even when Priya's structured output said the lead should not be called.
- Accepted move: `missingDataPoints` and `askedFor` drive the deterministic WhatsApp follow-up ask; `shouldTriggerCall` controls whether the app schedules the AI call after no reply.
- Accepted move: leads without structured metadata keep the previous behavior for backward compatibility.
- Accepted tradeoff: this changes routing behavior for structured Priya turns by design; the app remains the final scheduler, but it now uses Priya's explicit structured call recommendation.

## 2026-05-23 - Production WhatsApp Queue Must Be Worker/Cron Only

- Decision: WhatsApp webhooks must not execute AI jobs inline in production.
- Reason: the production-readiness audit found inline webhook execution pushes LLM, database, retry, and post-reply work into the Meta webhook path, which can cause slow acknowledgements, retries, and silent reply gaps at scale.
- Accepted move: inbound WhatsApp stores the message and queues `PROCESS_INBOUND_MESSAGE`; cron or the standalone automation worker drains the job.
- Accepted move: missing `CRON_SECRET` is treated as production misconfiguration and fails loudly instead of falling back to inline processing.
- Replaces the 2026-05-22 Hobby compromise where bounded inline processing was kept to compensate for missing minute-level Vercel cron.
- Accepted tradeoff: on Hobby deployments, GitHub Actions cron or a standalone worker is now required for timely replies.

## 2026-05-23 - Measure WhatsApp Latency Before Deeper Runtime Changes

- Decision: add stage-level latency tracing and contract tests before changing tool-agent round limits, provider timeouts, queues, or database lookup internals.
- Reason: the current production problem is not one single proven bottleneck; without timings, changes to prompts, tools, or providers would be guesswork.
- Accepted move: instrument `handleIncomingMessage` only, because GitNexus marks `buildUnifiedContext`, `runToolAgent`, and `qualifyLead` as high or critical impact shared functions.
- Accepted tradeoff: this adds diagnostics noise to logs/traces, but does not change user-facing behavior or external API contracts.

## 2026-05-23 - WhatsApp Normal Turns Use Direct Advisor Mode

- The WhatsApp chatbot latency came mainly from the two-round tool-agent path, not from database lookup.
- Decision: do not reduce latency by removing the LLM or removing shared provider timeouts.
- Reason: Priya must remain an advisor using database/knowledge context, and `runToolAgent` is a CRITICAL shared path for WhatsApp, sequences, settings validation, and follow-up template generation.
- Accepted move: for normal WhatsApp advisory/qualification turns, the app loads database context first and calls `qualifyLead` once to produce strict JSON plus the lead-facing message.
- Tool-agent mode remains for actual side effects and tool-only cases: visual assets, interaction-memory recall questions, and human handoff.
- Accepted tradeoff: normal turns are faster and still database-backed, while image/handoff/memory turns may still be slower because they intentionally require tool side effects.

## 2026-05-22 - Sequence Builder Branching Must Be Backend-Real

- The user wants a simple drag-and-drop if/else sequence builder for real-estate follow-up.
- Decision: do not add decorative branch UI until the backend can execute the branches deterministically.
- Reason: current sequence validation rejects multiple outgoing edges, and `AI_CALL` nodes are terminal. A UI-only branch builder would let operators create flows that look valid but cannot run.
- Accepted near-term move: add production-safe starter templates using the existing linear runtime and document the required backend work for real branching.
- Future work requires Prisma enum migration, branch-keyed edges, runtime branch selection, job locking/idempotency, and full pipeline tests.

## 2026-05-22 - WhatsApp Webhook Worker Strategy On Vercel Hobby

- Production logs showed the manual automation drain sent the lead reply and completed the job, but the cron invocation still reached Vercel's 60 second function timeout.
- Attempted to register `/api/cron/sequences` every minute through `vercel.json`, but Vercel rejected it because the account is on Hobby and Hobby cron is limited to daily schedules.
- Decision: do not deploy queue-first defaults until a Pro cron or external worker is available. Keep inline processing enabled but bounded for this Hobby deployment.
- Accepted tradeoff: this is not the final scale architecture. It keeps the current production app responsive, while larger concurrency still requires a real worker path.

## 2026-05-22 - WhatsApp Webhook Reply Path Must Finish Before Post-Reply Maintenance

- Vercel logs proved that running all WhatsApp AI work and post-reply maintenance synchronously inside the webhook can exceed the 60 second function limit and leave jobs leased.
- The lead-facing reply, lead update, automation-state update, and bounded deterministic routing are treated as the critical path.
- Memory refresh and trace success writes are useful observability/memory maintenance, but they must not block automation job completion after the lead has already been replied to.
- Accepted tradeoff: if Vercel freezes the function after the job completes, some non-critical memory/trace refresh work can be delayed or skipped. This is better than leaving provider events pending and blocking the lead from receiving future replies.

## 2026-05-22 - Structured Chat Memory Without New Dependency

- Priya's WhatsApp turn now stores deterministic structured JSON in lead metadata instead of adding LangChain or a new memory dependency.
- Reason: the app already has durable `LeadMemory`, lead metadata, WhatsApp transcripts, outbound records, call logs, bookings, and consultant assignment. Adding another memory framework would increase failure modes without improving this small, structured real-estate workflow.
- Accepted tradeoff: memory is symbolic and schema-driven, not vector/embedding driven. This matches the earlier decision to remove embeddings and keeps the runtime deterministic.
- Routing remains app-owned. Priya can recommend `shouldTriggerCall`, but the deterministic router decides when calls actually happen.

## 2026-05-22 - Remove Embeddings From Knowledge

- Knowledge retrieval now uses deterministic text/keyword ranking instead of embeddings/vector similarity.
- Reason: target workspace knowledge is expected to be small real estate TXT/CSV data, so embeddings add latency, provider configuration risk, schema complexity, and operational failure modes without enough value.
- PDF knowledge uploads are disabled because the product should ingest clean business data, not opaque documents that require parsing and extraction.
- `DocumentSource.PDF` remains in the Prisma enum for backward compatibility with historical rows; live upload and processing paths reject PDF.
- Applied migrations are not rewritten. A forward migration drops embedding columns and the `vector` extension to avoid Prisma checksum drift in production.

## 2026-05-22 - Production Migration Baseline

- Production had schema drift but no Prisma migration history, so `prisma migrate deploy` was intentionally not used.
- The live schema was first repaired with idempotent SQL and verified with `prisma migrate diff`; only after the diff was empty were the 22 checked-in migrations marked as applied with `prisma migrate resolve --applied`.
- The HNSW vector index from the hardening migration was skipped in production because `DocumentChunk.embedding` is dimensionless to support provider-specific embedding dimensions. A fixed-dimension vector strategy is required before adding an ANN index safely.

## 2026-05-22 - Batch 2 Scope

- Architecture settings extraction was intentionally skipped to keep Batch 2 inside the approved structural scope.
- SettingsPage split kept shared state in the parent to avoid behavior drift between tabs.
- Vapi/Bolna calling work remains provider-neutral at the app boundary; provider-native configuration is expected to stay on the provider platforms unless explicitly changed.

## 2026-05-22 - Batch 3 Guardrails

- Batch 3 requires pre-change test output, GitNexus caller maps for high-risk functions, and validation after each major extraction.
- Supabase helper deletion is blocked until the user explicitly confirms the app is 100% NextAuth + Prisma only.
- Unused dependency removals must happen one package at a time with reference search and build verification after each package.

## 2026-05-22 - Supabase Auth Cleanup Deferred

- `src/utils/supabase/*` and `@supabase/ssr` appear isolated to Supabase Auth helper code, but deletion requires explicit user confirmation.
- `@supabase/supabase-js` is not removable because storage/media code uses it through `src/lib/supabase-storage.ts`.

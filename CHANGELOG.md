# Changelog

Last updated: 2026-05-29

Detailed architecture/documentation changes are recorded in `architectural_decisions.md`.

## 2026-05-29 - YCloud WhatsApp Direct Send Provider

Changed:

- Added YCloud as a WhatsApp outbound provider beside Meta.
- Added YCloud direct-send credentials to WhatsApp configuration: provider, API key, and sender phone.
- Routed chatbot replies, manual inbox sends, deterministic routing sends, sequence sends, lead intake sends, business asset sends, and template sends through one provider-aware WhatsApp client.
- Updated Settings, Super Admin customer config, readiness checks, token renewal, schema repair, Prisma schema, reset SQL, and tests for provider-specific WhatsApp configuration.

Result:

- Workspaces can choose Meta Cloud API or YCloud Direct API for outbound WhatsApp messages.
- YCloud sends use `POST https://api.ycloud.com/v2/whatsapp/messages/sendDirectly` with `X-API-Key`, E.164 `from`/`to`, message `type`, and `externalId`.
- Meta token renewal and Meta template sync stay Meta-only.

Validation:

- `node --test test/ycloud-whatsapp-provider.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Production Prisma migration `20260529123500_add_ycloud_whatsapp_provider` was applied, and `npx prisma migrate status` reported the database schema is up to date.

## 2026-05-29 - Admin Overview Monochrome Correction

Changed:

- Removed the old dark/neon styling system from `/admin/overview`.
- Removed the colored stat tone enum, colored progress classes, colored attention icon classes, and neon CSS tokens from the overview page.
- Updated the shared admin loading spinner from red to black/white.
- Added a source contract test so the admin overview cannot silently drift back to the old colored overview skin.

Result:

- `/admin/overview` now matches the black/white admin dashboard direction: black header, white work surface, white cards, black borders, monochrome progress, and monochrome status treatment.
- Admin overview data fetching, metric math, links, and API contracts were not changed.

Validation:

- `node --test test\admin-overview-style.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-29 - Auth Page Black/White Redesign

Changed:

- Added a shared auth page shell with a white background and subtle black wave-line decoration.
- Restyled workspace and super-admin login cards as black cards with white text, white controls, and monochrome icon treatment.
- Applied the same auth shell/card system to email verification and invitation acceptance states.
- Added a source contract test so auth pages keep using the shared shell instead of drifting back to separate page-level styling.

Result:

- `/`, `/admin`, `/verify-email`, and `/invite/[token]` now share the same black/white auth visual system.
- Dashboard and runtime auth behavior were not changed.

Validation:

- `node --test test\auth-page-style.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Local production server render checked `/` and `/admin` at `127.0.0.1:3100`; Playwright screenshots checked desktop and mobile login layouts.

## 2026-05-29 - Bolna AI Calling Contract Hardening

Changed:

- Aligned Bolna custom-function templates with Bolna's documented custom-task shape: snake_case function names, `pre_call_message`, `api_token`, explicit JSON headers, and Python-style integer/float format placeholders.
- Bolna outbound call prompts now receive snake_case tool instructions, while Vapi keeps camelCase tool names.
- Bolna webhook handling now accepts numeric execution `id` fields as well as string execution/call IDs.
- Settings setup text now shows Bolna snake_case tool names so the dashboard matches the provider configuration.

Result:

- Bolna calls still start through the documented `POST https://api.bolna.ai/call` path.
- Bolna tools now match the provider's current custom-function documentation more closely.
- Bolna execution webhooks are less likely to be ignored because of ID shape differences.

Validation:

- `node --test test\ai-calling-contract.test.cjs test\ai-call-webhook-dispatch.test.cjs test\lead-routing-simulation.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-29 - Role Dashboard Split And Black/White Shell

Changed:

- Split the consultant dashboard into its own `/consultant` route and shell.
- Removed the old mixed workspace dashboard pages for `/dashboard/admin`, `/dashboard/test`, and `/dashboard/consultant`.
- Redirected workspace members away from `/dashboard` to `/consultant`.
- Updated the workspace admin shell and super admin shell to a black sidebar with white workspace surface.
- Reworked the consultant desk status, handoff, and Priya brief styling to black/white instead of colored alert/status UI.
- Added a scoped consultant lead detail page at `/consultant/leads/[id]`.
- Updated cleanup tests so old dashboard routes cannot return silently.

Result:

- Super admin work lives under `/admin`.
- Workspace owner/admin work lives under `/dashboard`.
- Consultant work lives under `/consultant`.
- The old dashboard simulator and mixed admin/consultant workspace pages are no longer active source.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- Focused dashboard/consultant/booking tests passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed after clearing a stale local Windows Node/Prisma DLL lock from the timed-out first build.
- `git diff --check` passed.

## 2026-05-29 - Thinkbig Hypothetical Consultant Seed

Changed:

- Added five active hypothetical consultant profiles to the production `Thinkbig` workspace.
- Each consultant is marked with metadata source `hypothetical_seed`, capacity fields, working-hour notes, languages, and specializations.
- Wrote a production audit log entry for the seed action.

Result:

- Automatic consultant routing now has active consultant targets instead of an empty consultant pool.
- The profiles are dashboard/routing records only; they are not linked to login users.

Validation:

- Verified production `Thinkbig` workspace had zero consultants before the load.
- Verified five active consultants after the load, each with zero assigned leads and zero bookings.

## 2026-05-29 - ThinkBig Website Knowledge And Asset Load

Changed:

- Loaded ThinkBig's current public website project catalog into the production workspace database.
- Created one workspace knowledge base, `ThinkBig Website Projects`, with 22 ready project documents and 147 searchable chunks.
- Created 294 active image assets from verified public image URLs, tagged with `source:thinkbigpropmgmt.in` for reversible cleanup.

Result:

- Priya can now use workspace knowledge for project names, locations, BHK, size ranges, price ranges, possession, status, facilities, and source URLs.
- Priya can now request validated workspace image assets for project galleries, floor plans, unit plans, hero banners, and amenity images.

Validation:

- Verified 22 project records and 294 image URLs from `https://thinkbigpropmgmt.in/`.
- Verified all 294 image URLs responded as images before database load.
- Verified production database counts after cleanup: 22 documents, 147 chunks, 294 distinct ThinkBig website assets.

## 2026-05-29 - WhatsApp Reply Latency And Image Tool Cleanup

Changed:

- Fixed plural image intent detection so messages such as "show me images" expose the real `requestImageSend` live tool instead of falling into JSON-only mode.
- Added Priya reply guards so bracketed/internal tool syntax such as `requestImageSend(...)` cannot be sent to WhatsApp as lead-facing text.
- Removed duplicate lead-memory refresh from the reply-critical outbound send path. WhatsApp chatbot sends now set `refreshMemory: false` on outbound completion/asset send because `PROCESS_WHATSAPP_POST_REPLY` owns memory refresh after the reply.

Result:

- Image requests are routed toward the app-validated image tool instead of fake tool text.
- If a provider still emits tool syntax in a reply, the app replaces it with a safe clarification instead of sending internal syntax to the lead.
- The Meta reply path no longer waits on the same memory refresh that post-reply maintenance already performs.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

## 2026-05-28 - WhatsApp Critical Path Slimming

Changed:

- Added a bounded recent-message limit to unified context loading.
- Changed WhatsApp reply context loading so normal turns do not prefetch knowledge or rich interaction memory before Priya.
- Added dynamic Priya live-tool selection per turn: memory lookup, knowledge lookup, image request, and handoff are exposed only when the latest message needs them and workspace settings allow them.
- Kept `finalizePriyaWhatsAppTurn` always available and used a smaller tool-round budget for finalizer-only turns.
- After live WhatsApp evidence, removed the forced finalizer-only tool call. No-tool turns now use Priya JSON-only chat completion; turns with memory, knowledge, image, or handoff needs still use the compact live-tool menu.
- Removed the leftover no-tool trace/catalog behavior so plain turns no longer build a fake finalizer-only tool list.

Result:

- Ordinary WhatsApp replies now avoid unnecessary database memory search, knowledge retrieval, and extra model tool choices.
- Business, image, memory, and human-handoff requests still have the relevant live tool available.
- The old broad prefetch path was removed instead of leaving a parallel fallback.
- A plain greeting no longer depends on NVIDIA tool-call behavior just to produce Priya's JSON.
- The change is pushed to `main`, deployed on Vercel production, and deployed on the Linux backend worker stack.

Validation:

- Focused WhatsApp/worker tests passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-28 - Linux Automation Backend

Changed:

- Added external automation worker mode so Vercel can store jobs without self-dispatching heavy worker runs.
- Added Linux Docker assets for an isolated local app server plus automation worker.

Result:

- The Linux worker can process the production database queue through a local app server instead of Vercel's serverless worker endpoint.
- n8n remains a separate Docker Compose project and is not part of this backend.
- Server `139.59.21.44` now runs `wa-followup-saas-web` on `127.0.0.1:3200` and `wa-followup-saas-worker` in the private `wa-followup-saas` Docker network.
- A 4 GB swap file `/swapfile-wa-followup` was added so Docker image builds can finish without stopping n8n.

Validation:

- Docker Compose config resolves with Vercel runtime markers disabled for Linux containers.
- `node --test test/whatsapp-queue-policy.test.cjs test/worker-dispatch-cutover.test.cjs test/app-worker-automation-functions.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Linux Docker build completed on server `139.59.21.44`.
- Linux worker logs show `cron.automation.post.success` idle cycles against the production queue.

## 2026-05-28 - Serverless Worker Chain Budget

Changed:

- Changed deferred `/api/automation/worker` runs so they do not drain additional same-lead jobs after the requested work.
- Capped deferred due-batch worker leases to the configured concurrency.
- Added an exact deferred worker kick when WhatsApp post-reply maintenance is queued.
- Added a middleware tombstone for the removed `/api/inngest` endpoint so stale external Inngest traffic receives `410` instead of entering auth/root routing.

Result:

- A WhatsApp reply worker no longer chains itself into post-reply work plus another same-lead maintenance job inside one Vercel invocation.
- Post-reply maintenance still runs quickly, but in its own exact deferred worker request.
- Removed Inngest traffic can no longer look like app/root activity in production logs.

Validation:

- Focused WhatsApp/worker tests passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-28 - WhatsApp Worker Budget Repair

Changed:

- Removed the short-turn rich interaction-memory rebuild from the WhatsApp reply worker path.
- Kept compact Priya memory and recent conversation context for short turns.
- Disabled OpenAI-compatible SDK retries for tool-agent clients so the configured provider timeout is the real upper bound.
- Added an app-owned guard that removes unsupported booking-confirmation wording before Meta send unless a future confirmed booking exists.
- Added contract tests preventing the short-turn rich rebuild and unsupported booking claim from returning.

Result:

- The deferred worker has more budget left for Priya and the Meta reply.
- A stalled NVIDIA/OpenAI-compatible provider call fails inside the app-owned timeout window instead of being multiplied by SDK retries.
- Priya can still suggest booking intent, but false "booked/scheduled/confirmed" wording is blocked until the app has confirmed booking state.

Validation:

- Focused WhatsApp agent, queue pipeline, app-worker, and worker-dispatch tests passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-28 - WhatsApp After-Response Dispatch And Hardcoded Reply Cleanup

Changed:

- Removed the app-owned deterministic recovery reply for Priya provider/tool failure.
- Removed hardcoded fast replies for repeated greetings, identity questions, broad availability questions, and short property-intent messages.
- Changed WhatsApp webhook dispatch from a short self-HTTP worker kick to Next after-response scheduling of the exact queued jobs in the first correction.
- Added `src/lib/automation/after-response-dispatch.ts` as the first correction owner for after-response exact-job processing; this was removed by the deferred worker timeout repair below.
- Kept `/api/automation/worker` for cron/recovery/admin dispatch and other webhook paths that still use secured worker kicks.

Result:

- WhatsApp speed work now fixes the real pipe instead of taking reply wording away from Priya.
- Meta gets a fast webhook response after durable queueing, while the real worker path continues after the response.
- Priya failures are visible to the durable queue instead of being hidden behind a generic app-written reply.

Validation:

- Focused WhatsApp agent, queue pipeline, and worker-dispatch tests passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-28 - WhatsApp Deferred Worker Timeout Repair

Changed:

- Changed WhatsApp after-response dispatch so it requests `/api/automation/worker` with `deferProcessing: true` instead of running Priya directly inside the webhook function's after-response callback.
- Added deferred execution support to `/api/automation/worker`; the endpoint accepts quickly, then runs exact job IDs through its own after-response callback with a fresh function budget.
- Restored a read receipt after the inbound WhatsApp message has been durably accepted and stored, while keeping typing indicators disabled.
- Changed the sequence cron GET path to request deferred app-worker recovery instead of processing due automation jobs inline inside the cron request.
- Removed the obsolete `src/lib/automation/after-response-dispatch.ts` direct runner.

Result:

- Meta webhook requests are no longer tied to Priya/model execution time.
- The live reply worker gets its own serverless invocation budget.
- Stuck expired leases are no longer dependent on the overloaded sequence cron request doing heavy automation work inline.

Validation:

- Focused WhatsApp agent, queue pipeline, app-worker, and worker-dispatch tests passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-28 - WhatsApp No-Reply And Premature Typing Repair

Changed:

- Removed webhook-owned WhatsApp read receipt and typing indicator calls.
- Changed WhatsApp webhook dispatch handling so a durably queued AI job returns success even when the immediate worker kick does not confirm quickly.
- Shortened queue-kick waits so webhooks do not block behind long worker execution.
- Added configurable tool-agent provider timeouts and set WhatsApp Priya live-tool calls to an 8-second provider budget.
- Added app-owned recovery replies and broad deterministic short-message replies in the first version, then removed them in the follow-up correction above because reply wording must stay with Priya unless the deterministic path is a narrow utility case.

Result:

- The app should stop showing blue ticks/typing before it has a reply ready.
- Meta retries should not create duplicate pressure after the app has already queued the inbound message.
- The original broad deterministic reply shortcuts are no longer active after the follow-up correction.
- Provider slowness is now surfaced through the durable queue and trace path instead of being hidden behind a hardcoded app-written reply.

Validation:

- Focused WhatsApp queue/contract/fast-path tests passed.
- TypeScript, lint, full test suite, production build, and diff whitespace check passed.

Recent documentation changes:

- Created `discussion.md` for conversation memory.
- Created `architectural_decisions.md` for timestamped architecture decisions.
- Updated `AGENTS.md` with repo-local operating guidance.
- Added `docs/11-current-system-plain-language-walkthrough.md`.
- Added `docs/12-source-code-ai-agent-calling-tool-audit.md`.
- Added `docs/13-n8n-style-agent-tools-memory-deep-dive.md`.
- Recreated short root context files required by the current root instruction.

Historical note: the initial documentation updates in this reset did not change runtime code.

## 2026-05-28 - WhatsApp Post-Reply Maintenance Queue

Changed:

- Added automation job type `PROCESS_WHATSAPP_POST_REPLY` and applied production migration `20260528193000_add_whatsapp_post_reply_job`.
- Added `src/lib/services/whatsapp-post-reply-maintenance.ts` as the owner for post-reply lead state, automation state, routing recovery, memory refresh, and final trace success.
- Removed the old synchronous post-reply lead-maintenance block from `src/lib/services/whatsapp-agent.ts`.
- Removed stale WhatsApp fallback timeline helpers and unused false fallback flags from the active WhatsApp reply path.
- Updated automation processing, dead-letter labels, dashboard activity labels, and WhatsApp contract tests for the new post-reply job.

Result:

- `PROCESS_INBOUND_MESSAGE` sends and persists the WhatsApp reply, queues durable maintenance, then completes without re-sending on maintenance failure.
- Post-reply failures retry through the durable queue and emit a trace breadcrumb without creating duplicate WhatsApp replies.
- Dashboard activity now labels WhatsApp reply work as WhatsApp work instead of "AI call".

Validation:

- `npx prisma generate`
- `npx tsc --noEmit --pretty false`
- Focused WhatsApp/worker contract tests
- `npm run lint`
- `npm test`
- `npm run build`
- `git diff --check`
- Production Prisma migration applied successfully.
- Production Vercel deployment `wa-followup-saas-bmbj-7v1bpp7fc-mohit2777s-projects.vercel.app` was promoted to the main alias.
- `AUTOMATION_WORKER_SECRET` was rotated after verification found the pulled local env file did not contain the real sensitive value; authenticated worker probe returned `mode: app_worker`.

## 2026-05-28 - Production WhatsApp Latency Repair

Changed:

- Applied production Prisma migration `20260528164500_add_outbound_message_dedupe_key`.
- Added and rotated `AUTOMATION_WORKER_SECRET` in Vercel production.
- Removed stale production Inngest environment variables after the active code cutover.
- Set GitHub Actions secrets `CRON_TARGET_URL` and `CRON_SECRET` so scheduled recovery cron can run.
- Changed WhatsApp runtime ordering so the Meta reply is sent and persisted before post-reply lead maintenance, automation state, and routing work.
- Made trace progress and trace-prepared writes best-effort with short blocking budgets so observability does not hold the lead-facing reply.
- Added a deterministic fast path for simple day/date questions so Priya does not call the LLM for calendar facts.

Result:

- The duplicate-reply dedupe column exists in production.
- Production worker authentication is active.
- New webhook-created jobs can use the app-owned worker path instead of waiting for cron.
- Slow post-reply maintenance can no longer cause Meta reply send to miss the function window.

Validation:

- Production migration status reports schema up to date.
- Production worker endpoint returned `mode: app_worker` for an exact nonexistent-job auth probe.
- `npx tsc --noEmit --pretty false`
- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs`
- `npm run lint`
- `npm test`
- `npm run build`
- `git diff --check -- src/lib/services/whatsapp-agent.ts test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-28 - App Worker Cutover And WhatsApp Reply Idempotency

Changed:

- Removed the Inngest route, Inngest library files, Inngest dependency, and Inngest dispatch policy.
- Added `POST /api/automation/worker` as the app-owned worker endpoint for exact queued automation job IDs.
- Changed immediate dispatch to kick the app worker instead of sending an external workflow event or using cron as the normal path.
- Added `OutboundMessage.dedupeKey` plus migration `20260528164500_add_outbound_message_dedupe_key`.
- Changed WhatsApp chatbot reply sending to claim an outbound dedupe record before calling Meta, keyed by workspace plus inbound WhatsApp message ID.
- Added an already-answered inbound guard so retried jobs skip turns that already have a reply or outbound claim.

Result:

- The normal WhatsApp path is now: webhook intake -> database job -> app worker -> Priya -> outbound dedupe claim -> Meta send -> local persistence.
- Worker ownership is clearer: app worker is primary, cron is scheduled/recovery, and duplicate Meta sends are blocked before provider calls.

Validation:

- `node --test test/app-worker-automation-functions.test.cjs test/worker-dispatch-cutover.test.cjs test/whatsapp-queue-policy.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/whatsapp-agent-production-contract.test.cjs test/ai-call-webhook-dispatch.test.cjs test/lead-routing-simulation.test.cjs test/reliability-control-room.test.cjs`
- `npx prisma generate`
- `npx tsc --noEmit`
- `npm run lint`
- `npm test`
- `npm run build`
- `git diff --check`

## 2026-05-28 - WhatsApp Agent Trace Progress

Changed:

- Added durable AI trace progress breadcrumbs for the WhatsApp worker and Priya runtime.
- `AgentTurnTrace.diagnostics.progress` now records bounded stage entries such as worker received, runtime received, context built, runtime prepared, Priya model call, live tool executed, reply sent, post-reply automation, and failure stage.
- AI Trace Detail now shows an Execution Progress section so operators can see the last completed or failed stage without searching raw server logs.
- Trace diagnostics are merged during prepared/succeeded/failed updates so earlier progress breadcrumbs are not overwritten by final trace writes.

Result:

- A stuck WhatsApp chat-agent turn can be inspected from the dashboard trace record.
- Inngest removal was not started in this slice; the worker-engine replacement still needs a separate high-risk flow-run design and migration.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`

## 2026-05-28 - Production Migration And Environment Audit

Changed:

- Applied the pending Prisma production migration `20260527223000_knowledge_asset_operations` to the Supabase production database from Vercel production database URLs.
- Hardened `supabase/migrations/001_email_queue.sql` before applying it by schema-qualifying objects, enabling RLS, revoking table access from `anon` and `authenticated`, making trigger creation idempotent, and revoking function execution from public client roles.
- Added and applied `supabase/migrations/20260528024650_restrict_email_queue_function_execution.sql` to correct the default PostgreSQL `PUBLIC` function execute grant on the already-applied email queue functions.
- Audited Vercel production environment variables for project `wa-followup-saas-bmbj` without printing secret values.

Result:

- Prisma production schema is up to date.
- Supabase CLI migration history is up to date for `001` and `20260528024650`.
- `public.email_queue` has RLS enabled, no `anon`/`authenticated` table access, and no `anon`/`authenticated` function execute access.
- Vercel production deployment is Ready, Node.js is 24.x, all `.env.example` keys are present, and no secret-looking `NEXT_PUBLIC_*` variables were found.

Validation:

- `npx prisma migrate status` passed after deploy.
- `supabase migration list --db-url <production DIRECT_URL>` shows local and remote migrations aligned.
- Catalog verification confirmed `email_queue` RLS and privilege state.
- `npx vercel env ls production` and `npx vercel project inspect wa-followup-saas-bmbj` passed.
- GitHub push was initially blocked until Git and GitHub CLI authentication were restored in this shell.

## 2026-05-28 - Safe Dead Code Cleanup

Changed:

- Removed the dead-code audit's green safe unused imports from:
  - `src/app/api/settings/route.ts`
  - `src/lib/ai/chat-agent.ts`
  - `src/lib/services/sequences.ts`
  - `src/lib/test-simulator/full-customer-journey.ts`
- Removed the dead-code audit's green safe private stale symbols from:
  - `src/lib/consultants.ts`
  - `src/lib/services/whatsapp-agent.ts`
- Regenerated `docs/dead-code-audit/06-final-removal-report.md` and its JSON evidence.

Result:

- The audit now reports 0 unused imports and 0 green safe deletion candidates.
- Remaining dead-symbol candidates are review-required calendar/WhatsApp client methods.
- Duplicate-code findings remain review-required and were not consolidated in this pass.

Validation:

- Targeted reference checks for the removed imports and private symbols passed.
- `node .tmp/dead-code-audit.mjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `node --test test/final-cleanup-review.test.cjs test/consultant-routing-performance.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/ai-runtime-test-button.test.cjs` passed.
- `npm test` passed.
- `npx next build` passed.
- `npm run build` passed.
- Targeted trailing-whitespace check passed. `git diff --check` could not be run because this shell has no Git executable available on PATH or in standard install locations.

## 2026-05-28 - Read-Only Dead Code Audit Reports

Changed:

- Added `docs/dead-code-audit/00-phase-0-repo-index.md` through `06-final-removal-report.md`.
- Added JSON evidence artifacts under `docs/dead-code-audit/artifacts/`.
- Added `.tmp/dead-code-audit.mjs` as the local scanner used to generate the reports.

Result:

- Scanned 450 repository-owned files and parsed 363 code files.
- Analyzed 2,938 symbols.
- Reported 14 dead-symbol candidates, 25 duplicate-code candidates, 4 unused import findings, and 7 green safe candidates.
- No source deletion or cleanup execution was performed.

Validation:

- `node .tmp/dead-code-audit.mjs` passed.
- `git diff --check -- .tmp/dead-code-audit.mjs docs/dead-code-audit` passed.

## 2026-05-27 - Phases 10-12 Knowledge, Assets, Readiness, And Cleanup

Changed:

- Added knowledge/asset operations migration `20260527223000_knowledge_asset_operations`.
- Expanded `src/lib/services/knowledge.ts` into the owner for knowledge operations overview, dashboard search, update, reprocess, and delete.
- Updated knowledge retrieval to search active ready documents, return document/chunk source attribution, update search/match timestamps, and expose safe no-match policy to Priya and voice tools.
- Rebuilt the Knowledge Base dashboard into an operations surface with search test, source matches, edit, enable/disable, reprocess, and delete.
- Expanded `src/lib/business-assets.ts` into the owner for asset dashboard list, operations search, update, replace, disable, delete, usage timestamp, send timeline, and storage cleanup.
- Rebuilt the Assets dashboard into an operations surface with search test, edit, replace, enable/disable, delete, send count, and last used time.
- Added read-only workspace production readiness through `src/lib/settings-readiness.ts`, `GET /api/settings/readiness`, and the Settings Readiness tab.
- Deleted the obsolete `src/lib/services/pipeline.ts` facade and moved callers/tests to direct service-owner imports.
- Added focused contract tests for knowledge/assets operations, settings readiness, and final cleanup.

Effect:

- Admins can now see what Priya knows, test retrieval, operate document lifecycle, and manage the workspace image catalog.
- Settings now has one production go-live report instead of scattered local readiness hints.
- Active source no longer imports the old pipeline facade or retired WhatsApp tool-agent names.

Validation:

- `node --test test/knowledge-assets-operations.test.cjs test/settings-readiness-gate.test.cjs test/final-cleanup-review.test.cjs test/whatsapp-production-queue-pipeline.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`
- `npm test`
- `npx next build`
- `git diff --check`
- `npm run build`

## 2026-05-27 - Phase 9 Consultant Routing And Performance

Changed:

- Expanded `src/lib/consultants.ts` into the owner for routing policy visibility, consultant capacity metadata, handoff claim/accept/resolve operations, assignment explainability, performance metrics, and fairness reporting.
- Kept the existing automatic routing rule: least-loaded active consultant by non-terminal assigned lead count, then sort order, then profile age.
- Added `POST /api/consultants/handoffs/[leadId]` for consultant claim, accept, and resolve actions.
- Updated `GET /api/consultants` to return routing policy, fairness, load, capacity, and performance overview.
- Updated Consultant Desk to show handoff SLA, open handoff actions, overdue workload, and consultant performance.
- Rebuilt the Consultants page into an operations surface with policy, fairness, capacity fields, workload, and performance.
- Updated Lead Detail to show consultant assignment and handoff routing history from timeline records.
- Added audit actions for consultant assignment, unassignment, profile update, handoff claim, and handoff resolve.
- Added `test/consultant-routing-performance.test.cjs`.

Effect:

- Managers can see workload and performance instead of only a consultant list.
- Consultants can act on handoff alerts from the desk.
- Assignment decisions are recorded with policy and candidate-load context.
- Capacity is visible but not yet enforced by automatic routing.

Validation:

- `node --test test/consultant-routing-performance.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`
- `npm test`
- `npx next build`
- `git diff --check` passed with CRLF warnings only.

## 2026-05-27 - Phase 8 Booking And Calendar Operations

Changed:

- Rebuilt `src/lib/services/booking.ts` as the single owner for booking creation, operational status changes, rescheduling, calendar sync visibility, lead-status correction, timeline records, memory refresh, routing, and booked CRM sync.
- Added manual booking creation to `POST /api/bookings`.
- Added `PATCH /api/bookings/[id]` for booking status actions and reschedule actions.
- Rewrote the Bookings dashboard page to create manual bookings, mark confirmed/cancelled/completed/no-show, reschedule bookings, show consultant owner, source, external calendar event ID, local-only state, and calendar sync failure/review state.
- Updated Lead Detail to link into the canonical booking operation flow and show local-only/calendar-backed booking state.
- Updated Consultant Desk next-booking display so consultants see only active confirmed booking state and calendar/local mode.
- Added booking operation audit actions and focused booking operation contract tests.

Effect:

- Booking state is no longer a read-only dashboard record.
- Routes do not write booking status directly; they delegate to the booking service.
- `BOOKED` lead status is corrected when confirmed bookings are cancelled, completed, or marked no-show and no other future confirmed booking exists.
- External calendar cancel/reschedule failures are stored in booking metadata and surfaced in dashboard instead of being hidden.

Validation:

- `node --test test/booking-operations.test.cjs`
- `npx tsc --noEmit --pretty false`
- `node --test test/booking-operations.test.cjs test/whatsapp-agent-production-contract.test.cjs test/dashboard-truth-cleanup.test.cjs`
- `npm run lint`
- `npm test`
- `npx next build`
- `git diff --check` passed with CRLF warnings only.
- `npm run build` is still blocked before Next build by the known Windows Prisma query-engine DLL rename lock during `prisma generate`.

## 2026-05-27 - Phase 7 AI Calling State Machine

Changed:

- Rebuilt `src/lib/services/ai-call-outcome-policy.ts` as the provider-neutral owner for final voice call outcome application.
- Updated Vapi final event processing to feed `applyVoiceCallOutcome` instead of owning lead status, booking, timeline, memory refresh, and routing directly.
- Updated Bolna final event processing to feed the same shared policy.
- Updated `finalizeAiCallOutcome` so live voice tools use the same policy as provider webhooks.
- Changed `updateLeadStatus` into an observation writer through `recordVoiceLeadStatusObservation`.
- Tightened voice booking creation so provider tools or provider final analysis must include `preferredDate`; otherwise the app records booking intent without creating an arbitrary fallback booking.
- Updated Vapi and Bolna tool schemas/prompt rules to reflect booking-date requirements and observation-first status updates.
- Updated AI calling contract tests to reject old provider-specific final-state writers.

Effect:

- Voice outcome ownership is no longer split between Vapi, Bolna, and live tool finalization paths.
- Durable lead status, booking finality, automation state, timeline, memory refresh, and routing now flow through one app-owned voice policy.
- `BOOKED` still requires a future confirmed booking record.
- No-answer call results remain retryable and do not directly terminalize the lead.

Validation:

- `node --test test/ai-calling-contract.test.cjs test/ai-call-webhook-dispatch.test.cjs test/lead-routing-simulation.test.cjs`
- `npm test`
- `npm run lint`
- `npx tsc --noEmit --pretty false`
- `npx next build`
- `git diff --check`
- `npm run build` still stops at `prisma generate` because Windows cannot rename the Prisma query-engine DLL while the local file is locked.

## 2026-05-27 - Phase 6 Reliability Control Room

Changed:

- Added `src/lib/automation/recovery.ts` for queue recovery read models and explicit operator actions.
- Added admin-only recovery APIs:
  - `GET /api/automation/recovery`
  - `POST /api/automation/jobs/[jobId]/retry`
  - `POST /api/automation/jobs/[jobId]/cancel`
  - `POST /api/automation/provider-events/[eventId]/replay`
- Added `src/components/dashboard/reliability-control-room.tsx` and wired it into the Control Room.
- Added queue-by-job-type state, oldest due pending age, dead-letter list, provider event list, affected lead links, trace links, last worker run, and reply P95 visibility.
- Added recovery audit actions for job retry, job cancel, and provider event replay.
- Updated automation module docs and added reliability control-room tests.
- Removed the duplicate `getDeadLetterSummary` health path; automation health now reads queue, dead-letter, worker, and reply-latency state from the same recovery read model as the Control Room.
- Removed retired WhatsApp tool labels from dashboard activity and updated WhatsApp decision diagnostics to use active Priya tool names.
- Removed the duplicate mock tool-agent fallback branch that still referenced the old `replyToLead` / `finalizeConversationTurn` path.

Effect:

- Operators can now see what is stuck and act from the dashboard.
- Retrying a job reuses the existing deduped automation job, resets it to pending, resets linked provider/trace state where present, and dispatches through the shared worker boundary.
- Cancelling a job refuses active leases, marks safe queued/failed/dead-letter jobs cancelled, and records provider/trace/timeline state.
- Provider replay first reuses a linked job. Unlinked Vapi/Bolna events create one static deduped replay job; unlinked WhatsApp events are not replayed because that would be unsafe without the original automation job.

Validation:

- `node --test test/reliability-control-room.test.cjs`
- `node --test test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/worker-dispatch-cutover.test.cjs`
- `npm test`
- `npm run lint`
- `npx tsc --noEmit --pretty false`
- `npx next build`
- `git diff --check`
- `npm run build` still stops at `prisma generate` because Windows cannot rename the Prisma query-engine DLL while the local file is locked.

## 2026-05-27 - Phase 5 Worker Dispatch Cutover

Changed:

- Rewrote `src/lib/automation/dispatch.ts` as the shared immediate dispatch boundary for queued automation jobs.
- Added `src/lib/automation/queue-kick.ts` so cron POST fallback no longer depends on importing the worker runner.
- Added `src/lib/automation/runtime-status.ts` and `src/lib/automation/README.md`.
- Changed automation dispatch policy so Inngest is primary by default; cron-primary now requires `AUTOMATION_DISPATCH_PROVIDER=cron`.
- Updated WhatsApp webhook dispatch to use the shared dispatch boundary instead of route-local Inngest/cron logic.
- Updated Vapi and Bolna call-result dispatch to use the same metadata-producing dispatch helper.
- Updated due deterministic routing jobs to dispatch immediately while future `runAt` jobs remain sweep-owned until due.
- Added dispatch metadata and worker-run metadata to automation job payloads.
- Exposed worker mode, readiness, last dispatch, last worker run, and last recovery sweep in dashboard and automation health APIs.
- Added worker dispatch cutover tests.

Effect:

- Urgent webhook-created jobs no longer have separate dispatch ownership per route.
- Database jobs remain the source of truth.
- Inngest is the primary low-latency worker path.
- Cron POST remains explicit fallback/recovery instead of being the hidden default.
- Dashboard Control Room can show whether the active worker path is ready or falling back.

Validation:

- `node --test test/whatsapp-queue-policy.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/ai-call-webhook-dispatch.test.cjs test/worker-dispatch-cutover.test.cjs`
- `npm test`
- `npm run lint`
- `npx tsc --noEmit --pretty false`
- `npx next build`
- `git diff --check`
- `npm run build` still reaches `prisma generate` first and hits the known Windows Prisma query-engine DLL rename lock while another Node/Prisma process holds the file.

## 2026-05-27 - Phase 4 Unified Memory Recovery Completion

Changed:

- Added `src/lib/lead-memory-health.ts` for shared memory refresh modes, failure sources, and safe error text.
- Added `POST /api/leads/[id]/memory/rebuild` for workspace-scoped operator memory rebuilds in light or full mode.
- Updated `refreshLeadMemory` to write a recoverable timeline failure event when background memory refresh fails.
- Extended `getLeadMemoryDashboardView` with failure state, latest failure details, and supported rebuild modes.
- Rewrote `src/components/memory/lead-memory-panel.tsx` as an interactive memory recovery surface with rebuild and full rebuild actions.
- Wired memory rebuild actions into Lead Detail and Conversation Detail.
- Added memory missing, stale, and failure counters to the Control Room system panel.
- Added audit logging and lead timeline records for operator memory rebuild attempts.

Effect:

- Operators can now inspect, rebuild, and recover lead memory from the dashboard.
- Memory failures are visible in lead memory panels and Control Room instead of only being logged.
- Full memory refresh is surfaced as an explicit operator action while live webhook paths still use light refresh.

Validation:

- `node --test test/unified-memory-dashboard-view.test.cjs`
- `npm test`
- `npm run lint`
- `npx tsc --noEmit --pretty false`
- `npx next build`
- `git diff --check`

## 2026-05-27 - Unified Memory Operator View

Changed:

- Added `src/lib/lead-memory-dashboard-view.ts`.
- Extended `src/lib/lead-interaction-memory.ts` so durable memory reads include refresh and last-interaction timestamps.
- Updated lead and conversation detail APIs to return `memoryView` built from existing interaction memory.
- Added `src/components/memory/lead-memory-panel.tsx`.
- Updated Lead Detail, Conversation Detail, and AI Trace Detail to show Priya memory, durable lead memory, known preferences, open questions, handoff brief, recent context, refresh state, and compact memory trace summary.
- Added `test/unified-memory-dashboard-view.test.cjs`.

Effect:

- Operators can now inspect what Priya has available as memory without creating a second memory writer.
- Memory remains database-owned and workspace-scoped; the dashboard view uses the hashed workspace-plus-phone Priya session key.
- AI traces now show compact Priya memory as a first-class section instead of burying it only in raw diagnostics.

Validation:

- `node --test test/unified-memory-dashboard-view.test.cjs`
- `npx tsc --noEmit --pretty false`

## 2026-05-27 - Voice Outcome Guard And Call Webhook Dispatch

Changed:

- Added `src/lib/services/ai-call-outcome-policy.ts`.
- Updated `src/lib/services/ai-calling-tool-operations.ts` so `finalizeAiCallOutcome` cannot mark a lead `BOOKED` unless a future confirmed booking record exists.
- Rewrote `src/app/api/vapi/tools/lead-status/route.ts` to delegate to the shared AI-calling tool operation instead of keeping its own lead-status database writer.
- Updated Vapi and Bolna tool schema/prompt copy so `updateLeadStatus` no longer exposes direct booked finality.
- Updated `src/lib/vapi-events.ts` and `src/lib/bolna-events.ts` so provider booked outcomes stay active/interested unless booking creation succeeds.
- Added `src/lib/automation/dispatch.ts`.
- Updated Vapi and Bolna webhooks to immediately dispatch queued call-result jobs through the configured worker path.
- Added `test/ai-call-webhook-dispatch.test.cjs` and expanded `test/ai-calling-contract.test.cjs`.
- Updated the lead-routing simulation booking guard test so its future booking date remains future after 2026-05-27.

Effect:

- Voice providers can report booking intent, but app state becomes `BOOKED` only from a real confirmed booking record.
- Vapi/Bolna call-result jobs no longer depend only on a delayed sweep after webhook enqueue.

Validation:

- `node --test test/ai-calling-contract.test.cjs test/ai-call-webhook-dispatch.test.cjs`
- `npm test`
- `npx tsc --noEmit --pretty false`

## 2026-05-27 - Phase 3 App-Owned Post-Turn Decision Layer

Changed:

- Added `src/lib/services/whatsapp-post-turn-decision.ts`.
- Updated `src/lib/services/whatsapp-agent.ts` so every normal Priya WhatsApp turn now passes through one app-owned post-turn decision step before reply send, automation update, routing, trace completion, and memory refresh.
- Removed the WhatsApp auto-booking repair path that created synthetic `bookCustomerAppointment` tool records after Priya finalized.
- Removed the old scattered WhatsApp lead-update helper and post-reply automation mapper from `whatsapp-agent.ts`.
- Updated `test/whatsapp-agent-production-contract.test.cjs` to assert the app-owned decision layer and the absence of synthetic WhatsApp booking repair.

Effect:

- Priya still owns the WhatsApp reply and extracted understanding.
- The app now owns durable WhatsApp post-turn status, score, handoff acceptance, booking intent policy handoff, routing/follow-up/call consideration, CRM trigger, automation state, timeline event, and trace diagnostics.
- Booking intent no longer creates a booking unless an existing confirmed booking is found or a later app-owned booking policy creates one.

Validation:

- `node --test test/agent-identity-prompt.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-fast-path.test.cjs`
- `npx tsc --noEmit --pretty false`

## 2026-05-27 - Phase 2 Priya Contract Cleanup

Changed:

- Deleted the retired WhatsApp tool-agent module `src/lib/ai/chat-agent-tools.ts`.
- Deleted the retired WhatsApp tool-agent prompt composer `src/lib/ai/compose-agent-prompt.ts`.
- Updated `src/lib/services/priya-whatsapp-tools.ts` so `finalizePriyaWhatsAppTurn` now finalizes the simplified `PriyaWhatsAppAgentOutput` contract directly.
- Updated `src/lib/services/whatsapp-agent.ts` so the direct Priya live-tool run returns the Priya contract first, then adapts it into the existing downstream `QualificationResult` pipeline at the boundary.
- Removed the generic tool-runner fallback that silently simulated old `replyToLead` and `finalizeConversationTurn` calls when a model failed to use tools.
- Updated the production dry run to use the Priya output contract instead of the old qualification result shape.
- Updated WhatsApp prompt/capability wording and focused tests so active WhatsApp runtime language uses `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, `requestHumanHandoff`, and `finalizePriyaWhatsAppTurn`.

Effect:

- Priya now has one active live-tool finalizer contract in the normal WhatsApp path.
- Old broad WhatsApp tool-agent files are no longer present as active source files.
- The remaining `QualificationResult` usage is a downstream compatibility adapter for existing lead update, send, routing, and fast-path behavior.
- No intentional change was made to Meta webhook intake, queue leasing, database schema, booking policy, routing policy, worker dispatch, AI calling, or CRM sync.

Validation:

- `node --test test/agent-identity-prompt.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-fast-path.test.cjs`
- `npx tsc --noEmit --pretty false`
- `git diff --check` passed with line-ending warnings only.

## 2026-05-27 - Phase 1 Dashboard Truth Cleanup

Changed:

- Added `src/lib/ai/priya-live-tool-prompt.ts` so runtime Priya live-tool instructions and Prompt Preview use one shared app-bound prompt helper.
- Updated `src/lib/agent-transparency.ts` to describe WhatsApp as a direct Priya live-tool turn and expose current Priya tools.
- Updated `src/app/(dashboard)/dashboard/agents/page.tsx` to present Priya and the voice provider agent without stale WhatsApp tool-agent language.
- Updated `src/app/api/prompt-preview/route.ts` and `src/app/(dashboard)/dashboard/prompt-preview/page.tsx` so Prompt Preview shows the workspace-editable Priya layer, app-bound Priya instruction layer, finalizer contract, live tools, app-owned workflow ownership, runtime context, and follow-up writer instructions.
- Updated `src/app/(dashboard)/dashboard/settings/page.tsx` so AI settings describe Priya provider configuration, workspace-editable Priya guidance, read-only app-bound instructions, and the Priya dry run.
- Updated `src/components/settings/agent-architecture-panel.tsx` so architecture settings separate Priya-visible tools from app-owned workflow policy.
- Updated `src/app/api/dashboard/activity/route.ts` so current Priya tool names are first-class and old WhatsApp tool names are labeled as legacy.
- Added `test/dashboard-truth-cleanup.test.cjs`.
- Updated `test/ai-runtime-test-button.test.cjs` for the new Priya dry-run button label.

Effect:

- Dashboard-facing surfaces now match the accepted architecture: Priya owns WhatsApp reply, extraction, bounded live tools, and finalizer JSON; the app owns durable status, score, routing, booking, calls, CRM, follow-up, retries, and recovery.
- No intentional change was made to WhatsApp webhook intake, queue dispatch, outbound send, lead update, booking, routing, or provider callback behavior.

Validation:

- `node --test test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npx tsc --noEmit --pretty false`
- `git diff --check` passed for the Phase 1 changed code files with line-ending warnings only.

## 2026-05-26 - Priya Contract And Memory Foundation

Changed:

- Added `src/lib/ai/priya-contract.ts`.
- Added `src/lib/ai/priya-memory.ts`.
- Updated `src/lib/ai/qualify.ts` so direct Priya requests the simplified Priya JSON contract and adapts it into the current `QualificationResult` pipeline.
- Updated `src/lib/ai/whatsapp-direct-advisor.ts` so Priya no longer owns operational fields such as AI call scheduling, booking finality, CRM sync, sequence enrollment, consultant assignment, or durable lead status.
- Updated `src/lib/services/whatsapp-agent.ts` to attach compact Priya memory session diagnostics to prepared WhatsApp traces.
- Added `test/priya-contract-memory.test.cjs`.
- Updated `test/whatsapp-agent-production-contract.test.cjs`.

Effect:

- Establishes the simplified Priya output contract and privacy-safe workspace-plus-phone memory session boundary.
- Direct Priya now speaks to the app through the lightweight contract, while the existing downstream send/update/routing pipeline still receives `QualificationResult`.
- Tool request execution is not fully wired yet.

Validation:

- `node --test test/priya-contract-memory.test.cjs`
- `node --test test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npx tsc --noEmit --pretty false`

## 2026-05-26 - App-Owned Priya Tool Request Execution

Changed:

- Added `src/lib/services/priya-whatsapp-tools.ts`.
- Updated `src/lib/services/whatsapp-agent.ts` to execute Priya `toolRequests` after direct agent output and before lead update/reply send.
- Updated `src/lib/ai/priya-contract.ts` and `src/lib/ai/qualify.ts` to preserve Priya tool requests, handoff signal, and confidence on the adapted result.
- Updated `src/lib/ai/whatsapp-direct-advisor.ts` so human handoff wording uses direct Priya plus app-owned handoff execution.
- Added `getWorkspaceAssetCatalogItem` in `src/lib/business-assets.ts` for workspace-scoped asset validation.
- Updated focused WhatsApp/Priya tests.

Effect:

- Priya can now request narrow app-owned tools for lead context, knowledge lookup, workspace image send, and human handoff.
- Human handoff is now executed by app logic from the simplified Priya contract, not by giving the chatbot broader workflow authority.
- The old tool-agent path still exists for remaining fallback cases.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-26 - n8n-Style Priya Session Memory Injection

Changed:

- Added `formatPriyaMemoryForPrompt` in `src/lib/ai/priya-memory.ts`.
- Updated `src/lib/services/whatsapp-agent.ts` so direct Priya receives a `PRIYA SESSION MEMORY` block before replying.
- Updated `src/lib/ai/qualify.ts` to label the combined context as app-preloaded context.
- Updated focused memory and WhatsApp contract tests.

Effect:

- Priya now has n8n-style attached memory scoped by workspace plus lead phone through the privacy-safe session key.
- Memory is still app-owned and database-backed; the prompt block is only the compact read model.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-direct-advisor.test.cjs`

## 2026-05-26 - Live Priya WhatsApp Tool Execution

Changed:

- Updated `src/lib/services/whatsapp-agent.ts` so direct Priya runs with bounded live tools and finalizes through `finalizePriyaWhatsAppTurn`.
- Updated `src/lib/services/priya-whatsapp-tools.ts` to keep the live tool surface as the direct Priya tool path.
- Removed the old post-output Priya tool request execution from the WhatsApp runtime.
- Updated `src/lib/ai/whatsapp-direct-advisor.ts` so memory and visual requests stay on direct Priya with live tools.
- Updated focused WhatsApp/Priya tests.
- Added the user's "rewrite instead of layering, and cut the old flow completely" rule to `AGENTS.md`.

Effect:

- Priya can now execute `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, and `requestHumanHandoff` herself during the direct WhatsApp turn.
- Direct Priya must still return the app-bound JSON through `finalizePriyaWhatsAppTurn`.
- The app still validates tool side effects; Priya does not get tools for calls, bookings, CRM sync, durable status, durable score, consultant assignment, or routing.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-26 - Production-Style LLM Tool Test

Changed:

- Replaced the placeholder AI settings tool simulation in `src/lib/ai/runtime-validation.ts`.
- Updated `/api/integrations/ai/test` to run a workspace-aware Priya production dry run.
- Updated AI settings save validation to use the same workspace-aware runtime validation.
- Updated the settings UI labels from simulated tool test to production dry run.
- Updated `test/ai-runtime-test-button.test.cjs`.

Effect:

- The "Test LLM + Tools" button now creates a temporary diagnostic lead/conversation/messages/memory, loads real unified context, runs the configured provider through Priya live tools, validates `lookupLeadContext -> lookupKnowledge -> finalizePriyaWhatsAppTurn`, then cleans up the diagnostic lead.
- The test does not send WhatsApp messages.
- Hard-coded fake knowledge and fake old WhatsApp tool placeholders were removed.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`

## 2026-05-26 - Production Chat Agent Work Plan

Changed:

- Added `docs/14-production-chat-agent-plan.md`.
- Updated `CONTEXT.md`, `discussion.md`, and `architectural_decisions.md` to make the plan today's source of truth.

Effect:

- Defines the target production WhatsApp chat-agent flow, current code state, gaps, and ordered todo for cutting conflicting old agent paths.

Validation:

- Documentation only.

## 2026-05-26 - Cut Legacy WhatsApp Tool-Agent Runtime Branch

Changed:

- Refactored `src/lib/services/whatsapp-agent.ts` so normal inbound WhatsApp model execution uses only direct Priya live tools.
- Removed old runtime preparation for `createWhatsAppChatAgentTools`, old WhatsApp tool-agent prompt composition, `agent_execution.tool_agent`, direct AI fallback, technical fallback reply, and deterministic tool-context fallback from the normal inbound path.
- Added a hard finalizer check: Priya live mode fails if `finalizePriyaWhatsAppTurn` was not executed.
- Updated deterministic memory/image fast-path trace records to use target Priya tool names instead of old `replyToLead` / `finalizeConversationTurn` records.
- Updated `test/whatsapp-agent-production-contract.test.cjs` to assert the new production runtime contract.

Effect:

- Direct Priya live tools are now the only model-backed WhatsApp chat-agent path for normal inbound replies.
- Provider/tool-call failure is visible and retryable instead of being converted into a fake successful WhatsApp reply.
- The old WhatsApp tool-agent code still exists outside the runtime and should be treated as legacy until later cleanup.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/whatsapp-agent-production-contract.test.cjs`
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npm test` still fails only on the known unrelated missing demo prompt file and lead-routing booking-guard expectation.

## 2026-05-26 - Docs-First Current App Inventory

Changed:

- Added `docs/v3-production-architecture/00-current-app-inventory.md`.
- Updated `discussion.md`, `architectural_decisions.md`, and `CONTEXT.md` with the docs-first architecture reset direction.

Effect:

- Records the real current app from source before target architecture docs are written.
- Covers dashboard surfaces, settings, leads, inbox, handoff, Priya WhatsApp agent, unified memory, AI calling, bookings, consultant routing/performance gaps, knowledge base, assets, reliability, and stale/broken areas.

Validation:

- Documentation only.

## 2026-05-26 - Product Operating Model

Changed:

- Added `docs/v3-production-architecture/01-product-operating-model.md`.
- Updated `discussion.md`, `architectural_decisions.md`, and `CONTEXT.md` so the v3 docs-first reset now points to the target operating model.

Effect:

- Defines the intended production operating model across workspace ownership, WhatsApp, Priya, memory, routing, handoff, AI calling, bookings, consultant routing/performance, dashboard surfaces, settings, knowledge, assets, reliability, and provider boundaries.
- Keeps the app-owned workflow boundary explicit: Priya speaks and extracts; the app owns durable state and business workflow.

Validation:

- Documentation only.

## 2026-05-26 - Dashboard And Roles Contract

Changed:

- Added `docs/v3-production-architecture/02-dashboard-and-roles.md`.
- Updated `discussion.md`, `architectural_decisions.md`, and `CONTEXT.md` so the v3 docs-first reset now points to the dashboard and role contract.

Effect:

- Defines what every dashboard area should show, who should operate it, what currently exists, and what is missing.
- Records the target role model for Owner, Admin, Consultant, Member, and Super Admin.
- Marks the next architecture doc as `docs/v3-production-architecture/03-settings-and-configuration.md`.

Validation:

- Documentation only.

## 2026-05-26 - Settings And Configuration Contract

Changed:

- Added `docs/v3-production-architecture/03-settings-and-configuration.md`.
- Updated `discussion.md`, `architectural_decisions.md`, and `CONTEXT.md` so the v3 docs-first reset now points to the settings and production-readiness contract.

Effect:

- Defines Settings as the workspace production-readiness gate.
- Records current and target behavior for workspace profile, WhatsApp, AI prompts, architecture toggles, AI calling, CRM, API keys, notifications, knowledge/assets readiness, routing readiness, calendar readiness, secret handling, and audit.
- Marks the next architecture doc as `docs/v3-production-architecture/04-lead-conversation-and-handoff.md`.

Validation:

- Documentation only.

## 2026-05-26 - Lead Conversation And Handoff Contract

Changed:

- Added `docs/v3-production-architecture/04-lead-conversation-and-handoff.md`.

Effect:

- Defines the source-based lead lifecycle from WhatsApp event receipt through Priya reply, memory, lead state, handoff, routing, call consideration, and dashboard visibility.

Validation:

- Documentation only.

## 2026-05-26 - WhatsApp Agent Contract

Changed:

- Added `docs/v3-production-architecture/05-whatsapp-agent-contract.md`.

Effect:

- Defines Priya as one bounded WhatsApp conversation agent with live tools, finalizer output, advisory status/score signals, and app-owned workflow decisions.

Validation:

- Documentation only.

## 2026-05-26 - Unified Memory Contract

Changed:

- Added `docs/v3-production-architecture/06-unified-memory.md`.

Effect:

- Defines the target memory model across prompt memory, durable lead memory, messages, timeline, calls, bookings, traces, and workspace-plus-phone session scope.

Validation:

- Documentation only.

## 2026-05-26 - AI Calling Contract

Changed:

- Added `docs/v3-production-architecture/07-ai-calling.md`.

Effect:

- Defines the source-based Vapi/Bolna calling model and the target provider-neutral call outcome state machine owned by the app.

Validation:

- Documentation only.

## 2026-05-26 - Bookings And Calendar Contract

Changed:

- Added `docs/v3-production-architecture/08-bookings-and-calendar.md`.

Effect:

- Defines bookings as operational records with ownership, status, calendar visibility, timeline effects, and dashboard actions.

Validation:

- Documentation only.

## 2026-05-26 - Consultant Routing And Performance Contract

Changed:

- Added `docs/v3-production-architecture/09-consultant-routing-and-performance.md`.

Effect:

- Records the current least-loaded active consultant assignment behavior and defines the target routing, handoff, capacity, SLA, and performance model.

Validation:

- Documentation only.

## 2026-05-26 - Knowledge And Assets Contract

Changed:

- Added `docs/v3-production-architecture/10-knowledge-and-assets.md`.

Effect:

- Records the current raw text/CSV/TXT knowledge pipeline and image asset pipeline, then defines the target operations and traceability model.

Validation:

- Documentation only.

## 2026-05-26 - Reliability And Observability Contract

Changed:

- Added `docs/v3-production-architecture/11-reliability-and-observability.md`.

Effect:

- Defines the current queue, lease, retry, dead-letter, provider-event, Inngest, cron, trace, and health model, and identifies split dispatch as the major reliability gap.

Validation:

- Documentation only.

## 2026-05-26 - V3 Build Cutover Plan

Changed:

- Added `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Updated `discussion.md`, `architectural_decisions.md`, and `CONTEXT.md` to point at docs 00 through 12.

Effect:

- Defines the implementation order for the docs-first reset, starting with dashboard truth cleanup before high-risk runtime refactors.

Validation:

- Documentation validation run after memory updates.

## 2026-05-29 - Dashboard Role Surface Split

Changed:

- Added `src/lib/dashboard-access.ts` as the shared dashboard access decision helper.
- Updated `src/app/(dashboard)/layout.tsx` to route dashboard access through the helper instead of hard-coded member redirects.
- Updated `src/components/dashboard/dashboard-shell.tsx` so workspace admins see sales/content/setup pages and super admins also see internal system pages.
- Updated `src/app/(dashboard)/dashboard/page.tsx` so workspace admins get an agency operations overview while super admins keep worker/traces/system visibility.
- Updated `src/app/(dashboard)/dashboard/settings/page.tsx` so workspace admins configure readiness, workspace, WhatsApp, and Chat Assistant, while super-admin-only tabs hold Call Assistant, CRM Sync, and Architecture internals.
- Updated dashboard/settings APIs to return operator role metadata for UI decisions.
- Added super-admin enforcement to internal dashboard APIs for agent internals, AI traces, prompt preview, API keys, follow-up rules, automation recovery/health, CRM setup/sync, and Vapi calling metadata.
- Stopped `/api/dashboard` and `/api/settings` from returning internal system/calling/architecture payloads to workspace admins.
- Added regression coverage in `test/final-cleanup-review.test.cjs`.

Effect:

- Super admin can see everything.
- Workspace admin can see all consultant-facing operational value: leads, inbox, bookings, assets, knowledge base, consultant list/performance, and setup.
- Workspace admin no longer sees internal agent/traces/prompt/API-key/follow-up-rule surfaces in the sidebar or settings tabs.
- Workspace admin cannot manually call the backing internal dashboard APIs for those hidden surfaces.
- Consultants remain on `/consultant`.

Validation:

- `git diff --check` passed.
- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm test` passed.
- `npm run build` passed.

# Current Context

Last updated: 2026-05-29

Current focus:

- YCloud WhatsApp direct outbound support is implemented locally and the production Prisma migration has been applied. Workspaces can choose `META` or `YCLOUD` in WhatsApp settings; YCloud requires API key plus sender phone and sends through `https://api.ycloud.com/v2/whatsapp/messages/sendDirectly`. Provider-aware outbound is wired through chatbot replies, manual inbox sends, deterministic routing, sequences, lead intake, templates, and business asset sends.
- Current YCloud boundary: this slice implements outbound direct send only. Inbound WhatsApp webhook intake remains Meta-shaped at `/api/webhooks/whatsapp`; a separate YCloud inbound webhook adapter is still needed before a workspace can run the entire receive-and-reply loop only through YCloud.
- Admin overview visual correction is implemented locally: `/admin/overview` no longer uses the old dark/neon overview skin. Its header, cards, progress bars, attention states, loading spinner, and source test are now black/white. This changed presentation only; `/api/admin/metrics`, `/api/admin/expenditure`, metric calculations, links, and admin auth behavior were not changed.
- Auth page visual refresh is implemented locally: `/`, `/admin`, `/verify-email`, and `/invite/[token]` use a shared white-background auth shell with black ocean-wave line decoration and black cards with white text/controls. This changed presentation only; NextAuth credential handling, redirects, invite acceptance API behavior, and dashboard shells were not changed.
- AI calling path check on 2026-05-29: the app schedules outbound calls from lead-routing jobs, not directly from WhatsApp request handling. A call can be started by `START_AI_CALL` only after workspace calling config is active, voice calling is enabled in workspace architecture, the lead is not resolved/booked/handoff-blocked, max call attempts are not exhausted, and no newer inbound reply cancels the no-reply condition.
- Current call trigger policy: hot or already qualified WhatsApp/form leads get a forced priority AI callback after 15 minutes; normal form or WhatsApp leads that still have missing qualification data can get a deterministic WhatsApp follow-up first and then an AI call after 120 minutes if no inbound reply arrives; failed/no-answer voice calls can retry after 240 minutes up to 3 total attempts.
- Bolna contract hardening is now implemented locally: outbound calls still use Bolna's documented `/call` API, Bolna custom functions use snake_case names and custom-task configuration, and Bolna execution webhooks accept numeric or string execution IDs.
- Vapi remains a supported calling provider path. The old `START_VAPI_CALL` job type and `/api/vapi/tools/*` routes are retained for compatibility, while provider-neutral `/api/ai-calling/tools/*` owns shared AI calling operations.
- Role dashboards are now split by operator type. Super admin uses `/admin`, workspace owner/admin uses `/dashboard`, and linked consultants use `/consultant`.
- Old mixed workspace dashboard pages were removed from active source: `/dashboard/admin`, `/dashboard/test`, and `/dashboard/consultant`.
- Workspace members who enter `/dashboard` are redirected to `/consultant`; owner/admin users can still use `/dashboard` and jump to the consultant desk when needed.
- Dashboard shells now use a black/white operating theme: black navigation, white work surface, monochrome consultant states and handoff panels.
- Consultant lead detail now exists at `/consultant/leads/[id]` and is scoped to the linked consultant's assigned leads or unassigned human handoffs.
- Production workspace `Thinkbig` now has five active hypothetical consultant profiles for routing and dashboard testing: Aisha Rao, Rohan Mehta, Priyanka Nair, Arjun Varma, and Sana Khan.
- These consultant profiles are tagged in metadata with `source: hypothetical_seed`; they are not linked to real `User` accounts, so they do not create consultant login access by themselves.
- Because they are active, automatic consultant routing can now assign new eligible leads to them using the current least-loaded active consultant policy.
- Production workspace `Thinkbig` now has imported public project content from `https://thinkbigpropmgmt.in/`.
- The import created knowledge base `ThinkBig Website Projects` with 22 ready documents and 147 chunks.
- The import created 294 active external-URL image assets tagged `source:thinkbigpropmgmt.in`; duplicate cleanup confirmed 294 distinct URLs.
- Priya can now use the knowledge and asset tools for ThinkBig projects instead of answering from an empty workspace catalog. Pricing/availability should still be treated as source-site ranges and verified before final commitments.
- Latest live WhatsApp check on 2026-05-29: replies are now arriving, but traces show the user-facing path is still roughly 25 seconds to Meta send and around one minute until trace completion because post-reply maintenance finishes afterward.
- The latest production traces show worker dispatch is fast and jobs are succeeding. The remaining critical-path costs were about 3 seconds stale-check, 3 seconds context build, 1-6 seconds Priya, and 10-14 seconds inside `whatsapp_reply_send`.
- The `whatsapp_reply_send` path was doing duplicate memory refresh through outbound side effects even though `PROCESS_WHATSAPP_POST_REPLY` refreshes memory after the reply. The active code now sets `refreshMemory: false` for chatbot outbound completion and asset sends.
- A live "show me images" reply leaked `[requestImageSend(...)]` text because plural "images" did not trigger the image live tool. Plural image/photo/brochure/layout terms now route to `requestImageSend`, and leaked app-tool syntax is blocked from lead-facing replies.
- Current deployment slice is active: server `139.59.21.44` runs the isolated `wa-followup-saas` Docker Compose project without touching existing n8n containers.
- n8n remains on ports `80/443`; the app backend binds only to `127.0.0.1:3200` and the worker polls `http://web:3000` inside the private compose network.
- Vercel production has `AUTOMATION_EXTERNAL_WORKER_ENABLED=true`, so webhook/API code stores jobs but does not self-dispatch heavy worker execution.
- Server build support now includes `/swapfile-wa-followup` because the box has 3.8 GB RAM and no default swap.
- Fresh production verification found the reply path is recovered, but a deferred worker request could still hit Vercel's 60-second ceiling after business logic completed because it drained another same-lead post-reply job in the same invocation.
- Current correction: deferred `/api/automation/worker` runs no longer drain same-lead jobs, deferred due-batch runs are capped to worker concurrency, and WhatsApp post-reply maintenance now requests its own exact deferred worker kick after enqueue.
- Stale external Inngest traffic was still hitting `/api/inngest` after code removal, so middleware now returns `410` before auth/root routing for that removed endpoint.
- Latest correction: the hardcoded WhatsApp provider recovery reply and broad short-message reply shortcuts were removed. Priya remains responsible for normal lead-facing wording; the app may only use narrow deterministic utility replies.
- WhatsApp webhook dispatch now uses Next after-response work only to request a separate deferred `/api/automation/worker` invocation. Priya no longer runs inside the webhook function's remaining timeout budget.
- The current live WhatsApp pipe is: webhook stores event/message/job -> marks the durably accepted inbound as read -> returns success to Meta -> after-response schedules deferred app-worker request -> worker leases exact job with a fresh function budget -> Priya runs -> outbound dedupe claims before Meta send -> post-reply maintenance runs as separate durable work.
- Latest worker-budget repair: short WhatsApp turns no longer rebuild rich interaction memory after the initial light context, OpenAI-compatible tool-agent clients have SDK retries disabled so the configured provider timeout is not multiplied, and unsupported booking-confirmation wording is blocked before Meta send unless a future confirmed booking exists.
- Latest runtime repair: WhatsApp webhook intake marks a durably accepted inbound message as read but does not send typing indicators. The reply worker still owns the actual WhatsApp reply.
- WhatsApp Priya live-tool calls now use an 8-second provider budget. If Priya/provider fails before finalization, the job fails visibly for retry/dead-letter instead of sending an app-invented reply.
- Latest validation after the worker-budget correction passed: focused WhatsApp queue/contract/app-worker/worker-dispatch tests, TypeScript, lint, full test suite, production build, and diff whitespace check.
- Latest runtime cleanup: WhatsApp post-reply maintenance is now durable queue work. `PROCESS_INBOUND_MESSAGE` sends the Meta reply and queues `PROCESS_WHATSAPP_POST_REPLY`; the new maintenance job owns app post-turn lead decisions, automation state, deterministic routing recovery, memory refresh, and final trace success without sending another WhatsApp message.
- Production Prisma migration `20260528193000_add_whatsapp_post_reply_job` has been applied.
- Production Vercel deployment `wa-followup-saas-bmbj-7v1bpp7fc-mohit2777s-projects.vercel.app` is promoted to `wa-followup-saas-bmbj.vercel.app`.
- `AUTOMATION_WORKER_SECRET` was rotated and the production worker endpoint authenticated successfully with `mode: app_worker`.
- The old synchronous post-reply maintenance block, stale fallback timeline helpers, and false WhatsApp fallback flags were removed from `src/lib/services/whatsapp-agent.ts`.
- Dashboard activity now labels `PROCESS_INBOUND_MESSAGE` as WhatsApp reply work and `PROCESS_WHATSAPP_POST_REPLY` as WhatsApp post-reply maintenance.
- Latest validation after this cleanup passed: Prisma generate, TypeScript, focused WhatsApp/worker contract tests, lint, full test suite, package build, and diff whitespace check.
- Current runtime slice: Inngest has been removed from active code. WhatsApp/Vapi/Bolna/due-routing jobs now dispatch through the app-owned `/api/automation/worker` endpoint after they are stored as database automation jobs.
- WhatsApp chatbot replies now claim `OutboundMessage.dedupeKey` before calling Meta, keyed by workspace ID plus inbound WhatsApp message ID, so worker retries do not double-send the same Priya reply.
- Production database migrations have been applied. Prisma production migrations `20260527223000_knowledge_asset_operations` and `20260528164500_add_outbound_message_dedupe_key` are applied, and `npx prisma migrate status` reports the database schema is up to date. Supabase CLI migrations `001` and `20260528024650` are also applied and aligned.
- Vercel production now has `AUTOMATION_WORKER_SECRET`, the stale Inngest production env keys have been removed, and the app worker endpoint authenticated successfully with `mode: app_worker`.
- GitHub Actions now has `CRON_TARGET_URL` and `CRON_SECRET` secrets for the scheduled recovery cron.
- Latest validation after the production latency repair passed: `npx tsc --noEmit --pretty false`, focused WhatsApp/worker tests, `npm run lint`, `npm test`, `npm run build`, and targeted `git diff --check`.
- The pending Supabase email queue migration was hardened before production apply: `public.email_queue` has RLS enabled, `anon` and `authenticated` have no table privileges, and public client roles cannot execute the queue functions.
- Git and GitHub CLI authentication are now available in this shell for pushing the release to `origin/main`.
- The approved green safe dead-code cleanup has been executed. The current audit under `docs/dead-code-audit/` now reports 450 repository-owned files scanned, 2,935 symbols analyzed, 11 review-required dead-symbol candidates, 25 duplicate-code review candidates, 0 unused imports, and 0 green safe deletion candidates.
- Duplicate-code findings and calendar/WhatsApp client method findings remain review-required. Do not remove those without a manual affected-area review.
- Latest validation after safe cleanup passed: audit scanner, targeted reference checks, TypeScript, lint, focused cleanup/runtime tests, full test suite, Next production build, package build, and targeted trailing-whitespace check.
- The docs-first production architecture reset baseline is complete through `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Phase 1 dashboard truth cleanup from the cutover plan is implemented.
- Phase 2 Priya contract cleanup from the cutover plan is implemented.
- Phase 3 app-owned WhatsApp post-turn decision layer from the cutover plan is implemented.
- Earlier high-risk production cuts after Phase 3 are implemented: voice booked finality requires a confirmed booking record, and Vapi/Bolna call-result webhooks dispatch queued jobs immediately.
- Unified memory is now exposed as an operator view on Lead Detail, Conversation Detail, and AI Trace Detail through `memoryView`; it is built from existing interaction memory and does not create a second memory writer.
- Phase 4 unified memory productization is complete for operator use: Lead Detail and Conversation Detail can rebuild memory in light or full mode, rebuild attempts write audit/timeline records, memory refresh failures write timeline failure events, and Control Room shows memory missing/stale/failure counters.
- Phase 5 worker dispatch ownership is now app-worker primary: WhatsApp/Vapi/Bolna/due routing jobs use one dispatch helper, dispatch and worker-run metadata are recorded on jobs, and dashboard health exposes worker mode, readiness, last dispatch, last worker run, and last recovery sweep when recent jobs provide that signal.
- Phase 6 reliability control room is implemented for operator actionability: admins can inspect queue state by job type, oldest due pending jobs, dead letters, failed/pending provider events, lead links, trace links, worker timestamps, and reply P95; admins can retry safe failed/dead-letter jobs, cancel safe queued/failed/dead-letter jobs, and replay provider events through deduped jobs.
- Cleanup after Phase 6 removed duplicate/obsolete leftovers in the touched scope: automation health now uses the recovery read model instead of the old dead-letter helper, dashboard activity no longer labels retired WhatsApp tools, WhatsApp decision diagnostics use active Priya tool names, and the generic mock tool-agent no longer contains a second stale fallback branch.
- Phase 7 AI calling state machine is implemented for final outcome ownership: Vapi callbacks, Bolna callbacks, and live voice finalization all feed `src/lib/services/ai-call-outcome-policy.ts`; provider status tools are observation-only; provider files no longer own final lead status, booking, timeline, memory, or routing side effects.
- Voice booking creation from AI calling now requires a concrete `preferredDate`; provider text alone cannot create a fallback booking slot. A booked final state still requires a future confirmed booking record.
- Phase 8 booking/calendar operations is implemented for the dashboard operations scope: manual booking creation, booking status actions, reschedule, local-only/calendar-backed labels, calendar sync failure/review visibility, lead detail booking entry point, consultant next-booking visibility, audit actions, timeline records, memory refresh, routing effects, and booked CRM sync now flow through `src/lib/services/booking.ts`.
- Booking APIs now delegate to the booking service instead of writing booking state directly. `POST /api/bookings` creates manual bookings through the app-owned booking service, and `PATCH /api/bookings/[id]` handles status/reschedule actions through the same owner.
- Remaining booking/calendar risk: external calendar reschedule uses create-new-event plus best-effort old-event cancellation because the calendar client does not yet expose a native update event operation. If old-event cancellation fails, the dashboard marks the booking as needing calendar review.
- Phase 9 consultant routing/performance is implemented for routing visibility and handoff operations: `src/lib/consultants.ts` owns policy display, capacity metadata, handoff claim/accept/resolve, assignment reason details, performance metrics, and fairness reporting.
- Existing automatic consultant assignment still uses least-loaded active consultant. Capacity is visible in the dashboard but not enforced yet.
- Consultants page now shows routing policy, fairness, capacity fields, workload, and conversion/no-show performance. Consultant Desk now lets linked consultants claim unassigned handoffs, accept assigned handoffs, and resolve open handoffs. Lead Detail now shows consultant routing history.
- Phase 10 knowledge/assets operations is implemented for the current operations scope: knowledge documents can be test-searched, edited, disabled, reprocessed, and deleted; knowledge matches include source IDs and no-match policy; assets can be test-searched, edited, replaced, disabled, deleted, and tracked by send count/last used time.
- Phase 11 settings readiness is implemented as a read-only production gate: Settings now opens with a Readiness tab backed by `src/lib/settings-readiness.ts` and `GET /api/settings/readiness`.
- Phase 12 cleanup is implemented in the touched scope: the obsolete `src/lib/services/pipeline.ts` facade was deleted, callers now import real service owners directly, and tests assert no active source reintroduces that facade or retired WhatsApp tool-agent names.
- Latest validation after Phases 10-12 passed: knowledge/assets operations test, settings readiness gate test, final cleanup review test, WhatsApp production queue pipeline test, TypeScript, lint, full test suite, Next production build, diff whitespace check, and package build. `npm run build` required stopping the local Next dev server processes that were holding Prisma's Windows query-engine DLL, then passed.
- Latest validation after Phase 9 passed: focused consultant routing/performance test, full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` still needs the active local Prisma DLL lock cleared before its `prisma generate` pre-step can complete.
- Latest validation after Phase 8 passed: focused booking/WhatsApp/dashboard tests, full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` is still blocked at Prisma generate by the known Windows query-engine DLL file lock.
- Latest user rule recorded: when proceeding through high-risk affected areas, proceed after approval but keep the work scoped, do not duplicate code, upgrade the affected callers/contracts, remove obsolete code from the touched scope, and record the affected areas and validation in repo memory.
- Latest validation after Phase 7 passed: focused AI-calling/routing tests, full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` is still blocked at Prisma generate by the known Windows query-engine DLL file lock from an active Node/Prisma process.
- Latest validation after Phase 6 cleanup passed: focused recovery/dashboard/WhatsApp contract tests, full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` is still blocked at Prisma generate by the known Windows query-engine DLL file lock from an active Node/Prisma process.
- Latest validation for Phase 5 passed: full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` is still blocked at Prisma generate by the known Windows query-engine DLL file lock from an active Node/Prisma process.
- Latest validation for Phase 4 passed: full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` still needs the active Node/Prisma file lock cleared before its `prisma generate` pre-step can rename the Windows query engine.
- Do not describe the remaining work as a handoff to "next phase" for the user. Treat it as one ship-readiness queue and continue removing runtime risks in source-backed slices.
- User rule recorded: when a risk is visible inside the current phase/path, correct it in the same slice instead of only documenting it.
- Use `docs/v3-production-architecture/00-current-app-inventory.md` as the current factual baseline.
- Use `docs/v3-production-architecture/01-product-operating-model.md` as the target product operating model.
- Use `docs/v3-production-architecture/02-dashboard-and-roles.md` as the dashboard surface and role contract.
- Use `docs/v3-production-architecture/03-settings-and-configuration.md` as the settings and production-readiness contract.
- Use `docs/v3-production-architecture/04-lead-conversation-and-handoff.md` as the lead lifecycle and handoff contract.
- Use `docs/v3-production-architecture/05-whatsapp-agent-contract.md` as the Priya WhatsApp agent contract.
- Use `docs/v3-production-architecture/06-unified-memory.md` as the memory ownership contract.
- Use `docs/v3-production-architecture/07-ai-calling.md` as the AI calling contract.
- Use `docs/v3-production-architecture/08-bookings-and-calendar.md` as the booking and calendar contract.
- Use `docs/v3-production-architecture/09-consultant-routing-and-performance.md` as the consultant routing and performance contract.
- Use `docs/v3-production-architecture/10-knowledge-and-assets.md` as the knowledge and asset contract.
- Use `docs/v3-production-architecture/11-reliability-and-observability.md` as the queue, worker, and observability contract.
- Use `docs/v3-production-architecture/12-build-cutover-plan.md` as the implementation sequence.
- Keep `docs/14-production-chat-agent-plan.md` as the recent WhatsApp chat-agent implementation plan, but let the v3 cutover plan govern the next implementation slices.

Current working direction:

- Use an n8n-style mental model for tools and memory where helpful.
- Keep app-owned workflow decisions inside the app.
- Use memory scoped by workspace and lead phone, but store durable business memory in the app database.
- Prefer a simple recent-chat memory for the agent and a durable lead memory for business facts.
- Priya contract and memory foundation has started in code.
- Direct Priya now requests the simplified contract, then adapts it back into the existing `QualificationResult` downstream pipeline.
- Priya tool request execution now exists in `src/lib/services/priya-whatsapp-tools.ts`.
- Direct Priya now executes approved tools herself during the turn: lead-context lookup, knowledge lookup, validated workspace image staging, and human handoff.
- The old post-output Priya tool request execution path has been removed from the WhatsApp runtime to avoid competing direct-tool ownership.
- Human handoff wording now stays on direct Priya and app-owned execution disables AI, updates automation state, records timeline, cancels routing, and refreshes memory.
- Direct Priya now receives explicit n8n-style session memory before replying.
- Session memory is differentiated per lead by workspace ID plus normalized phone through the privacy-safe `wa:{workspaceId}:{digest}` key.
- The prompt-facing memory block is compact and read-only; durable business memory remains in database-owned `LeadMemory`, messages, timeline, calls, bookings, and outbound records.
- Memory and visual requests now stay on direct Priya with live tools instead of going to the old WhatsApp tool-agent path.
- Settings > AI "Test LLM + Tools" now runs a production-style Priya dry run against real workspace database context and live Priya tools. It creates and later deletes a temporary diagnostic lead; it does not send WhatsApp.
- User preference recorded in `AGENTS.md`: when replacing behavior, completely cut the obsolete flow and rewrite the scoped path cleanly instead of isolating old logic or layering patches over stale logic.
- Normal inbound WhatsApp model execution now has one model-backed path: direct Priya live tools.
- The old WhatsApp tool-agent branch, old direct fallback, technical fallback reply, and deterministic tool-context fallback were cut from `src/lib/services/whatsapp-agent.ts`.
- If direct Priya fails or the provider does not call `finalizePriyaWhatsAppTurn`, the turn fails visibly and the automation job can retry instead of sending a fake fallback reply.
- Deterministic memory and image fast paths remain as app-owned pre-agent paths, but their trace records now use target Priya tool names instead of old `replyToLead` / `finalizeConversationTurn` names.
- User is considering rebuilding from documentation first because the app feels unclear and messy.
- A source-derived current app inventory now exists at `docs/v3-production-architecture/00-current-app-inventory.md`.
- The inventory records what is actually visible/configurable today across dashboard, settings, leads, inbox, handoff, AI calling, unified memory, tools, bookings, consultant routing, performance gaps, knowledge base, assets, reliability, and stale surfaces.
- A target product operating model now exists at `docs/v3-production-architecture/01-product-operating-model.md`.
- The operating model defines the business boundary: Priya owns WhatsApp reply and extraction, while the app owns durable state, routing, calls, bookings, consultant assignment, CRM, retries, and dashboard recovery.
- A dashboard and role contract now exists at `docs/v3-production-architecture/02-dashboard-and-roles.md`.
- The dashboard contract defines the target role model, page-by-page dashboard ownership, current gaps, and required recovery behavior.
- A settings and configuration contract now exists at `docs/v3-production-architecture/03-settings-and-configuration.md`.
- The settings contract defines Settings as the workspace production-readiness gate across workspace profile, WhatsApp, AI, tools, memory, calling, CRM, routing, notifications, secrets, and audit.
- Lead conversation, handoff, WhatsApp agent contract, unified memory, AI calling, bookings, consultant routing, knowledge/assets, reliability, and build cutover docs now exist through `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Phase 1 from `docs/v3-production-architecture/12-build-cutover-plan.md` is implemented: Agents, Prompt Preview, Settings AI, Settings Architecture, Agent Transparency, and dashboard activity labels now speak in the direct Priya live-tool contract.
- Prompt Preview now shows the two Priya prompt layers: workspace-editable guidance and read-only app-bound tool/finalizer instructions.
- Settings > AI now shows Priya provider configuration, workspace-editable Priya guidance, read-only app-bound Priya layer, and a Priya dry-run action.
- Phase 2 from `docs/v3-production-architecture/12-build-cutover-plan.md` is implemented: retired old WhatsApp tool-agent files were deleted, Priya live-tool finalization now returns the simplified Priya contract, the downstream qualification shape is now only a boundary adapter, and the generic tool runner no longer simulates old `replyToLead` / `finalizeConversationTurn` success.
- Phase 3 from `docs/v3-production-architecture/12-build-cutover-plan.md` is implemented: `src/lib/services/whatsapp-post-turn-decision.ts` now owns app-side durable status, score, handoff acceptance, booking-intent policy handoff, routing/follow-up/call consideration, CRM trigger, automation state, timeline event, and trace diagnostics after Priya finalizes.
- WhatsApp auto-booking repair has been cut from `src/lib/services/whatsapp-agent.ts`; Priya output no longer creates synthetic `bookCustomerAppointment` records or final booking state.
- `src/lib/services/ai-call-outcome-policy.ts` now centralizes the first voice outcome guard: booked finality requires an existing future confirmed booking.
- `finalizeAiCallOutcome` now records app decision metadata and downgrades booking claims without a booking record to interested/active state.
- Vapi-specific `lead-status` now delegates to the shared AI-calling tool operation instead of owning a separate database update path.
- Vapi and Bolna provider callback processors no longer finalize `BOOKED` before booking succeeds; failed booking creation leaves the lead interested/active and records the risk in call timeline/metadata.
- `src/lib/automation/dispatch.ts` now provides the shared immediate worker dispatch boundary for webhook-created automation jobs and due routing jobs; WhatsApp, Vapi, Bolna, and lead routing use it after enqueue.

Important files:

- `docs/v3-production-architecture/00-current-app-inventory.md`
- `docs/v3-production-architecture/01-product-operating-model.md`
- `docs/v3-production-architecture/02-dashboard-and-roles.md`
- `docs/v3-production-architecture/03-settings-and-configuration.md`
- `docs/v3-production-architecture/04-lead-conversation-and-handoff.md`
- `docs/v3-production-architecture/05-whatsapp-agent-contract.md`
- `docs/v3-production-architecture/06-unified-memory.md`
- `docs/v3-production-architecture/07-ai-calling.md`
- `docs/v3-production-architecture/08-bookings-and-calendar.md`
- `docs/v3-production-architecture/09-consultant-routing-and-performance.md`
- `docs/v3-production-architecture/10-knowledge-and-assets.md`
- `docs/v3-production-architecture/11-reliability-and-observability.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/14-production-chat-agent-plan.md`
- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `docs/11-current-system-plain-language-walkthrough.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`
- `src/lib/ai/priya-live-tool-prompt.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/whatsapp-post-turn-decision.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/app/api/automation/worker/route.ts`
- `src/lib/automation/dispatch.ts`
- `src/lib/automation/outbound.ts`
- `src/lib/ai/chat-agent.ts`
- `test/dashboard-truth-cleanup.test.cjs`

Known risk:

- The current source still contains overlapping deterministic routing, voice tool, and callback ownership paths.
- Remaining risk: the downstream WhatsApp path still uses `QualificationResult` as a compatibility adapter for reply cleanup, send, fast paths, and some routing inputs.
- Live Priya tools may increase latency and depend on provider tool-call compliance.
- The AI settings production dry run is more realistic and can be slower than the old placeholder test.
- Prompt size is slightly larger because direct Priya now receives explicit compact memory.
- Browser layout has not yet been visually checked after the Phase 1 dashboard copy and section changes.
- Booking intent is now only handed to app policy; a full booking operations phase still needs explicit booking-pending/reschedule/cancel/complete/no-show behavior.
- Consultant routing is only least-loaded active assignment today; true consultant performance tracking still needs a product contract.
- The dashboard role contract is stricter than the current navigation and will need careful rollout when code changes resume.
- The settings readiness contract is stricter than current behavior and should be introduced first as read-only readiness before blocking production traffic.
- Bookings are visible but management actions are thin.
- AI calling now has a provider-neutral final outcome policy for Vapi, Bolna, and live voice finalization. Remaining AI-calling product risk is dashboard visibility for normalized call observations and richer booking-needed/call-recovery surfaces.
- Worker dispatch now has one shared app-owned primary boundary and dashboard health/readiness visibility. Remaining worker risk is empty-sweep heartbeat proof, alerting, and a deeper per-lead incident view.
- Worker recovery controls now exist for admin retry/cancel/replay. Remaining worker/observability risks are empty-sweep heartbeat proof, alerting, and a deeper per-lead incident view.
- Phase 4 memory recovery, Phase 5 worker dispatch ownership, Phase 6 reliability actionability, Phase 7 AI calling final outcome ownership, Phase 8 booking operations, and Phase 9 consultant routing visibility are complete for their scoped areas. Remaining production risks are knowledge/asset operations, settings readiness gates, final cleanup/removal, calendar update/reconnect depth, and deeper consultant policy enforcement.
- WhatsApp critical path slimming is implemented locally: normal reply turns no longer prefetch knowledge or rich interaction memory before Priya, context recent messages are bounded, and Priya gets only the live tools needed for the current turn plus the mandatory finalizer.
- The WhatsApp critical path slimming commit is pushed to `main`, Vercel production is ready, and the Linux `wa-followup-saas` containers are rebuilt/restarted. n8n remains untouched and running.
- Live evidence after that deploy: a plain `Hello` reached the Linux worker but NVIDIA timed out on a forced finalizer-only tool call. The active correction is to use JSON-only Priya chat completion for no-tool turns and reserve live tools for memory, knowledge, image, and handoff turns with compact n8n-style tool descriptions.
- Remaining WhatsApp runtime risk after this slice: live production latency must be measured after deploy, and `whatsapp_reply_send` may need subspan instrumentation if Meta/provider send remains slow.

## Dashboard Role Surface Split - 2026-05-29

Current state:

- Super admin can see the full internal workspace system from `/dashboard`: operations, content, setup, automation rules, agent internals, AI traces, prompt preview, and API keys.
- Workspace admin can see business operations from `/dashboard`: overview, inbox, leads, bookings, consultants, performance, project details, project images, and setup.
- Workspace admin settings now focus on readiness, workspace profile, WhatsApp, and Chat Assistant. Call Assistant, CRM Sync, and Architecture tabs are super-admin-only.
- Internal dashboard APIs for agent internals, AI traces, prompt preview, API keys, follow-up rules, automation recovery/health, CRM setup/sync, and Vapi calling metadata now require super-admin access.
- `/api/dashboard` returns system health only to super admins, and `/api/settings` returns calling/architecture internals only to super admins.
- Consultants remain on `/consultant`; regular workspace members are redirected there.

Files changed:

- `src/lib/dashboard-access.ts`
- `src/app/(dashboard)/layout.tsx`
- `src/components/dashboard/dashboard-shell.tsx`
- `src/app/(dashboard)/dashboard/page.tsx`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/app/api/dashboard/route.ts`
- `src/app/api/settings/route.ts`
- `src/app/api/agents/[agentId]/route.ts`
- `src/app/api/ai-traces/route.ts`
- `src/app/api/ai-traces/[traceId]/route.ts`
- `src/app/api/api-keys/route.ts`
- `src/app/api/prompt-preview/route.ts`
- `src/app/api/sequences/route.ts`
- `src/app/api/sequences/[id]/route.ts`
- `src/app/api/automation/health/route.ts`
- `src/app/api/automation/recovery/_utils.ts`
- `src/app/api/crm/route.ts`
- `src/app/api/crm/sync/route.ts`
- `src/app/api/integrations/vapi/metadata/route.ts`
- `src/app/api/vapi/browser-assistant/route.ts`
- `src/lib/permissions.ts`
- `test/final-cleanup-review.test.cjs`

Known risk:

- Visual browser verification of the revised dashboard role surfaces is still not done in this local run.

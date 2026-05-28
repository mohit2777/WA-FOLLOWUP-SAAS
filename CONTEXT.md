# Current Context

Last updated: 2026-05-28

Current focus:

- Current diagnostic slice: WhatsApp agent turns now write durable progress breadcrumbs into `AgentTurnTrace.diagnostics.progress`, and AI Trace Detail shows an Execution Progress panel. This is the first step before replacing the worker engine because it tells us where a live WhatsApp turn is stuck: worker lease, app runtime, context build, provider/model call, tool execution, Meta send, post-reply automation, maintenance, or failure.
- Inngest has not been removed. The next worker-runtime decision should be a separate high-risk design/build slice for an app-owned FlowRun/FlowStep worker that replaces Inngest dispatch cleanly instead of deleting the current worker before a replacement exists.
- Production database migrations have been applied. Prisma production migration `20260527223000_knowledge_asset_operations` is applied and `npx prisma migrate status` reports the database schema is up to date. Supabase CLI migrations `001` and `20260528024650` are also applied and aligned.
- The pending Supabase email queue migration was hardened before production apply: `public.email_queue` has RLS enabled, `anon` and `authenticated` have no table privileges, and public client roles cannot execute the queue functions.
- Vercel production env audit for `wa-followup-saas-bmbj` passed the critical checks: production deployment Ready, Node.js 24.x, all `.env.example` keys present, critical DB/auth/worker/WhatsApp/voice/Supabase keys present, durable storage enabled, and no secret-looking `NEXT_PUBLIC_*` variables found. Non-blocking cleanup: `AUTOMATION_DISPATCH_PROVIDER` is set but empty, and `WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE` is set true even though production code ignores it under `NODE_ENV=production`.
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
- Phase 5 worker dispatch cutover is complete for dispatch ownership: Inngest is primary by default, WhatsApp/Vapi/Bolna/due routing jobs use one dispatch helper, dispatch and worker-run metadata are recorded on jobs, and dashboard health exposes worker mode, readiness, last dispatch, last worker run, and last recovery sweep when recent jobs provide that signal.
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
- Worker dispatch now has one shared primary boundary and basic dashboard health/readiness visibility. Remaining worker risk is recovery actionability: retry/cancel dead-letter jobs, provider event replay, empty-sweep heartbeat proof, and per-lead incident view.
- Worker recovery controls now exist for admin retry/cancel/replay. Remaining worker/observability risks are empty-sweep heartbeat proof, alerting, and a deeper per-lead incident view.
- Phase 4 memory recovery, Phase 5 worker dispatch ownership, Phase 6 reliability actionability, Phase 7 AI calling final outcome ownership, Phase 8 booking operations, and Phase 9 consultant routing visibility are complete for their scoped areas. Remaining production risks are knowledge/asset operations, settings readiness gates, final cleanup/removal, calendar update/reconnect depth, and deeper consultant policy enforcement.

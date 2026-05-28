# 12 - Build Cutover Plan

Date: 2026-05-26
Timezone: Asia/Kolkata
Status: Implementation sequence for the production architecture reset

Update 2026-05-28: Phase 5 worker ownership was revised during implementation. The active code uses the app-owned `/api/automation/worker` endpoint instead of Inngest, and WhatsApp chatbot replies are idempotent through `OutboundMessage.dedupeKey`.

This document converts the v3 architecture docs into a build order.

It does not change runtime code. It defines what to keep, what to remove, what to rewrite first, and what must be verified before each next phase.

## 1. Purpose

The codebase already contains many real production pieces:

- WhatsApp webhook intake.
- Database-owned leads and conversations.
- Background automation jobs.
- Provider event dedupe.
- Priya live-tool runtime.
- Memory.
- Human handoff.
- AI calling.
- Booking service.
- Consultant assignment.
- Knowledge and assets.
- AI traces.
- Dashboard surfaces.

The problem is not that everything is missing.

The problem is that the codebase has overlapping generations of architecture:

- Old WhatsApp tool-agent language.
- New direct Priya live-tool runtime.
- Old qualification result shape.
- New Priya contract adapter.
- Multiple worker dispatch paths.
- Multiple call outcome paths.
- Basic consultant routing but no performance model.
- Visible pages that do not yet show the actual runtime contract.

The cutover goal is to make one clean production system without blindly restarting the entire app.

## 2. Cutover Principle

Do not patch around old flows.

When a module is selected for cleanup:

1. Read its callers and downstream effects.
2. Decide the target owner.
3. Remove or retire the old path after proving it is not the active production path.
4. Rewrite the module boundary cleanly.
5. Keep only code that has a current purpose.
6. Update dashboard language, traces, tests, and docs in the same phase.

No "temporary old flow plus new flow plus compatibility wrapper" unless there is a written migration reason.

If compatibility is required, it must be named as compatibility and have a removal condition.

## 3. What Must Not Change First

Do not start by deleting random files.

Do not start by rebuilding the UI.

Do not start by changing database schema.

Do not start by changing prompts only.

Do not start by adding more AI providers.

Do not start by adding embeddings.

Do not start by adding more tools to Priya.

The first implementation work should make the current production path explicit, observable, and consistent.

## 4. What We Keep

Keep these foundations:

- Workspace tenant boundary.
- Prisma database ownership.
- WhatsApp configuration model.
- WhatsApp webhook provider-event recording.
- Conversation and message storage.
- Outbound message records.
- Automation job queue.
- Job leases, retry, dedupe, and dead-letter behavior.
- Agent turn traces.
- Lead timeline events.
- Direct Priya live-tool runtime.
- Priya finalizer requirement.
- Compact Priya memory keyed by workspace plus phone digest.
- Human handoff state.
- Consultant assignment service.
- Booking service.
- Vapi and Bolna provider support.
- Knowledge text/CSV/TXT pipeline.
- Image business asset pipeline.
- Control Room health foundation.
- Settings production dry run foundation.

These are real and should not be thrown away.

## 5. What We Retire Or Rewrite

Retire or rewrite these areas:

- Dashboard language that describes old WhatsApp tools as the active path.
- Agent transparency records that show stale tool names.
- Prompt Preview when it does not match direct Priya live tools.
- Architecture toggle wording that gives Priya ownership over app workflow.
- Old WhatsApp tool-agent code paths that are not active production behavior.
- WhatsApp auto-booking repair logic that creates synthetic booking tool records after Priya.
- Voice call outcome logic that lets multiple paths own final lead state.
- Cron route responsibilities that mix sequence work, automation work, and token renewal without clear dashboard ownership.
- Any LLM test that does not exercise real app context and tool execution.

Retirement must be done with impact tracing and tests. Do not delete unknown code because it looks old.

## 6. Phase 0 - Freeze And Baseline

Goal:

Create a stable baseline before runtime edits.

Actions:

- Treat docs 00 through 12 as the source of current architecture intent.
- Confirm which branch is the active branch.
- Confirm current deployment target.
- Run the existing test suite or at least the targeted production-contract tests.
- Record current broken states in `CONTEXT.md`.
- Do not make runtime edits until the build sequence is accepted.

Files likely touched:

- Docs only.
- Memory files only.

Validation:

- Docs exist.
- Worktree changes are understood.
- No runtime behavior changed.

Exit criteria:

- User accepts the architecture direction.
- We know which runtime area is first.

## 7. Phase 1 - Dashboard Truth Cleanup

Goal:

Make the dashboard describe the actual production path before deeper runtime changes.

Why first:

Operators cannot trust a system if the dashboard describes an old system.

Actions:

- Update Agents page to show direct Priya live-tool contract.
- Update Prompt Preview to show the two-part prompt:
  - workspace-editable layer
  - app-bound instruction layer
- Update Settings AI tab labels so admins can see where to configure the editable layer.
- Update Architecture tab wording to separate:
  - Priya-visible tools
  - app-owned workflow policies
- Remove stale references to old WhatsApp tool names from user-facing debug surfaces.

Do not change:

- Runtime WhatsApp reply behavior.
- Queue behavior.
- Booking logic.
- AI calling logic.

Risk:

- Low runtime risk, but high product clarity impact.

Validation:

- Prompt Preview matches actual direct Priya tools.
- Agents page no longer claims Priya has retired tools.
- Settings dry run still passes.
- No stale old tool names appear in visible production dashboard areas unless explicitly labeled legacy.

Exit criteria:

- A user can answer: "Where do I configure Priya's editable prompt?"
- A user can answer: "What tools can Priya actually use?"
- A user can answer: "What does the app own after Priya replies?"

## 8. Phase 2 - Priya Contract Cleanup

Goal:

Make WhatsApp Priya a single clean agent contract.

Status, 2026-05-27:

- Implemented for the active model-backed WhatsApp contract.
- Retired broad WhatsApp tool-agent files were deleted.
- `finalizePriyaWhatsAppTurn` now finalizes `PriyaWhatsAppAgentOutput`.
- The existing downstream `QualificationResult` shape remains only as a compatibility adapter until Phase 3.
- The generic tool runner no longer simulates old `replyToLead` / `finalizeConversationTurn` completion.

Current reality:

Direct Priya live tools are active, but the result still adapts into an older qualification result shape. Some surrounding code and tests still mention older tool-agent concepts.

Actions:

- Define one internal Priya result contract.
- Keep the required finalizer tool.
- Keep advisory score and status signals.
- Keep collected data and lead summary.
- Keep handoff signal.
- Keep image request result through app validation.
- Remove synthetic old-tool records from the normal production path.
- Remove or isolate old WhatsApp tool-agent files if they are not active.
- Update tests to assert the new direct contract.

Do not change:

- Meta webhook intake.
- Queue leasing.
- Database lead schema unless absolutely required.

Risk:

- Medium. WhatsApp reply generation is core.

Validation:

- Inbound WhatsApp job still queues.
- Worker runs Priya.
- Priya must call finalizer.
- Missing finalizer fails visibly.
- Reply sends through existing outbound path.
- Handoff still pauses AI.
- Image requests still require workspace-owned assets.
- Settings dry run exercises real tools.

Exit criteria:

- There is one active WhatsApp agent contract.
- Old flow is not silently kept under the normal path.

## 9. Phase 3 - App-Owned Post-Turn Decision Layer

Status, 2026-05-27:

- Implemented for the normal WhatsApp Priya runtime.
- Added `src/lib/services/whatsapp-post-turn-decision.ts` as the single app-owned post-turn decision step.
- `src/lib/services/whatsapp-agent.ts` no longer creates synthetic WhatsApp booking tool records after Priya.
- Successful WhatsApp turn traces now include `appPostTurnDecision`.
- Booking intent without an existing future confirmed booking is handed to app policy as pending intent; it is not marked final booked by Priya output.

Goal:

Move all post-Priya workflow decisions into one app-owned decision step.

Why:

Priya should say what reply to send and what she understood. The app should decide durable workflow actions.

Actions:

- Create one post-turn app decision sequence after Priya finalizes.
- Normalize advisory score and status into durable lead updates through app policy.
- Decide handoff state.
- Decide whether routing should run.
- Decide whether follow-up should be scheduled.
- Decide whether AI call should be considered.
- Decide whether booking intent should be handed to booking policy.
- Record a clear lead timeline event with the app decision.
- Record the decision in trace diagnostics.

Remove:

- WhatsApp auto-booking repair that creates synthetic booking tool results after the turn.
- Any hidden path where Priya output directly causes booking finality without app policy.

Risk:

- High. This changes post-reply behavior.

Validation:

- Same inbound message still gets a WhatsApp reply.
- Lead state changes are explainable.
- Handoff works.
- Routing still runs.
- Booking is not marked final unless booking policy creates or finds a booking.
- Tests cover qualified, handoff, image, knowledge, and no-finalizer cases.

Exit criteria:

- Priya does not own durable workflow.
- App decision is visible in lead timeline or trace.

## 10. Phase 4 - Unified Memory Productization

Status, 2026-05-27:

- Completed for the Phase 4 dashboard and operator-recovery scope.
- Added `src/lib/lead-memory-dashboard-view.ts` as a dashboard read model built from existing interaction memory.
- Lead Detail and Conversation Detail now return and render `memoryView`.
- AI Trace Detail now shows compact Priya memory as a first-class section.
- Lead Detail and Conversation Detail now provide one-lead memory rebuild actions in light and full mode.
- Memory rebuild attempts write audit logs and lead timeline events.
- Background memory refresh failures write timeline failure events.
- Control Room now shows memory missing, stale, and failure counters.
- Scheduled full refresh remains part of the later worker/reliability scope so Phase 4 does not introduce another unsupervised background runner.

Goal:

Make memory understandable and reliable across WhatsApp, calls, bookings, and dashboard.

Current reality:

Memory exists, but it is spread across lead memory, interaction memory, compact Priya memory, messages, calls, bookings, timeline, and traces.

Actions:

- Keep `workspaceId + phone` scoped Priya memory key.
- Make compact memory builder the only Priya prompt-facing memory builder.
- Define when memory refresh runs:
  - inbound message stored
  - outbound reply sent
  - handoff started
  - call completed
  - booking created
  - consultant assignment changed
- Add a dashboard memory panel in lead detail or trace.
- Show last memory refresh time and source.
- Ensure memory redaction rules are consistent.

Do not change:

- Existing message or lead storage.

Risk:

- Medium. Memory quality affects reply quality but should not break queueing.

Validation:

- Priya sees prior preferences on repeat WhatsApp message.
- Memory differs by workspace and phone.
- Handoff and image sends appear in interaction memory.
- Call and booking context appear when relevant.

Exit criteria:

- A user can inspect what Priya remembered and why.

## 11. Phase 5 - Worker Dispatch Cutover

Status, 2026-05-27:

- Implemented for the Phase 5 dispatch-ownership scope.
- `src/lib/automation/dispatch.ts` is now the shared immediate dispatch boundary.
- Inngest is the default primary dispatch mode; `AUTOMATION_DISPATCH_PROVIDER=cron` is now the explicit cron-primary override.
- WhatsApp, Vapi, Bolna, and due lead-routing jobs dispatch through the shared boundary after the database job is stored.
- Future `runAt` routing jobs are not dispatched immediately, so scheduled follow-ups and calls are not pulled forward.
- Dispatch attempts are recorded on automation job payload metadata.
- Worker processing records source/status metadata on automation jobs.
- Dashboard and automation health APIs expose worker mode, readiness, last dispatch, last worker run, and last recovery sweep when available.
- Cron POST remains fallback/recovery; scheduled sweep remains backup.

Goal:

Choose and enforce one primary background execution path.

Recommended decision:

Use Inngest as the primary worker. Keep database jobs as source of truth. Keep scheduled sweep as recovery.

Actions:

- Configure Inngest as authoritative dispatch path.
- Make WhatsApp inbound jobs dispatch to Inngest.
- Make Vapi callback jobs dispatch to Inngest.
- Make Bolna callback jobs dispatch to Inngest.
- Make important routing and booking jobs dispatch consistently.
- Keep sweep due jobs as backup.
- Keep cron POST as manual fallback or recovery endpoint.
- Expose active worker mode in dashboard health.
- Add last successful dispatch and last successful sweep timestamps.

Do not change:

- Job table.
- Lease semantics.
- Retry semantics.

Risk:

- High if worker config is wrong.

Validation:

- WhatsApp webhook queues and dispatches job.
- Vapi webhook queues and dispatches job.
- Bolna webhook queues and dispatches job.
- Duplicate provider event does not duplicate job effect.
- Expired lease recovery still works.
- Dead-letter still works.
- Health endpoint shows active worker path.

Exit criteria:

- No urgent webhook-created job depends only on a delayed sweep.

## 12. Phase 6 - Reliability Control Room

Status, 2026-05-27:

- Implemented for admin operator actionability.
- `src/lib/automation/recovery.ts` now owns queue recovery read models and safe operator actions.
- Control Room shows queue state by job type, oldest due pending jobs, dead-letter jobs, provider events, affected lead links, trace links, last worker run, and reply P95.
- Admins can retry failed/dead-letter jobs, cancel safe queued/failed/dead-letter jobs, and replay provider events through the durable automation queue.
- Retry reuses the existing deduped job; provider replay reuses a linked job or creates one static deduped Vapi/Bolna replay job. Unlinked WhatsApp replay is blocked as unsafe.
- Cleanup completed in the touched scope: automation health uses the recovery read model, the old dead-letter summary helper is removed, dashboard activity uses active Priya tool labels, and the duplicate mock tool-agent fallback branch is removed.

Goal:

Turn existing health data into operator recovery tools.

Actions:

- Add queue state by job type.
- Add oldest pending by job type.
- Add dead-letter list.
- Add retry job action.
- Add cancel job action.
- Add provider event list.
- Add replay provider event action.
- Add affected lead links.
- Add trace links.
- Add last worker run.
- Add latency P95 display.

Do not change:

- Core job execution logic unless required for retry safety.

Risk:

- Medium. Recovery actions can cause duplicate effects if unsafe.

Validation:

- Retry action respects idempotency.
- Replay action respects provider event dedupe.
- Only admins can use recovery actions.
- Every recovery action writes audit/timeline where appropriate.

Exit criteria:

- Operators can answer: "What is stuck and what can I do?"

## 13. Phase 7 - AI Calling State Machine

Status, 2026-05-27:

- Implemented for final voice outcome ownership.
- `src/lib/services/ai-call-outcome-policy.ts` is now the shared app-owned policy for Vapi callbacks, Bolna callbacks, and live voice finalization.
- Vapi and Bolna final processors normalize provider payloads into shared observations and no longer own final lead status, booking finality, timeline, memory refresh, or routing side effects.
- `updateLeadStatus` is now an observation tool; durable lead status is applied by the shared finalizer.
- `BOOKED` requires a future confirmed booking record.
- Voice booking creation now requires `preferredDate`, so provider text alone cannot create a fallback booking.

Goal:

Make Vapi and Bolna feed one provider-neutral app-owned call outcome policy.

Actions:

- Define call lifecycle states.
- Normalize Vapi and Bolna callbacks into one internal call event shape.
- Normalize voice tools into observations, not final durable truth.
- Make one app-owned finalizer decide:
  - no answer
  - voicemail
  - interested
  - not interested
  - callback requested
  - booking requested
  - booking confirmed
  - handoff required
- Ensure `BOOKED` requires a booking record or explicit booking-pending state.
- Record final call outcome into call log, lead timeline, memory, and routing.

Remove:

- Any direct voice path that marks durable booked status only because provider text says booked.

Risk:

- High. AI calling affects lead status, booking, and routing.

Validation:

- Vapi completed call updates one normalized outcome.
- Bolna completed call updates one normalized outcome.
- No-answer retry policy still works.
- Booking requested but failed does not become booked.
- Already-spoke-with-consultant case is handled.

Exit criteria:

- Voice outcome ownership is no longer split.

## 14. Phase 8 - Booking And Calendar Operations

Status, 2026-05-27:

- Implemented for the dashboard booking-operations scope.
- `src/lib/services/booking.ts` is now the single owner for manual booking creation, status actions, reschedule, calendar sync visibility, lead-status correction, timeline writes, memory refresh, routing effects, and booked CRM sync.
- `POST /api/bookings` creates manual bookings through the booking service.
- `PATCH /api/bookings/[id]` handles confirm/cancel/complete/no-show and reschedule through the booking service.
- The Bookings dashboard now exposes manual booking creation, status actions, reschedule, owner/source/event visibility, local-only state, calendar-backed state, and calendar sync failure/review state.
- Lead Detail and Consultant Desk now reflect booking operation state without adding a second booking writer.
- Native calendar event update is still not exposed by the calendar client; reschedule creates a replacement external event when possible and marks old-event cancellation failures as calendar review state.
- Validation passed for focused booking/WhatsApp/dashboard tests, full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` remains blocked by the known local Windows Prisma DLL file lock during `prisma generate`.

Goal:

Make bookings operational, not just records.

Actions:

- Add manual booking creation from lead detail.
- Add booking status actions:
  - confirmed
  - cancelled
  - completed
  - no-show
- Add reschedule action.
- Show whether booking is real calendar event or local fallback.
- Require consultant ownership where policy requires it.
- Show calendar sync failure state.
- Add booking timeline events.

Do not change:

- Existing booking records unless migration is planned.

Risk:

- Medium. Calendar providers and user expectations are sensitive.

Validation:

- Booking page reflects changes.
- Lead detail reflects changes.
- Consultant desk reflects changes.
- Memory refreshes after booking changes.
- CRM sync runs only when policy says so.

Exit criteria:

- Booked status is explainable from a booking record.

## 15. Phase 9 - Consultant Routing And Performance

Status, 2026-05-27:

- Implemented for routing visibility, handoff operations, and consultant performance read models.
- `src/lib/consultants.ts` owns consultant routing policy display, capacity interpretation, handoff claim/accept/resolve, assignment reason timeline details, performance metrics, and fairness reporting.
- Existing least-loaded active consultant assignment remains the automatic policy; capacity is visible but not enforced yet.
- `GET /api/consultants` returns operations overview with routing policy, fairness, capacity, load, and performance.
- `POST /api/consultants/handoffs/[leadId]` lets linked consultants claim, accept, or resolve handoffs through the consultant service.
- Consultants page exposes policy, fairness, capacity fields, workload, and performance.
- Consultant Desk exposes handoff SLA, claim/accept/resolve actions, open handoffs, and overdue workload.
- Lead Detail exposes consultant routing history from durable timeline records.
- Validation passed for the focused consultant routing/performance contract test, full test suite, lint, TypeScript, Next production build, and diff whitespace check. `npm run build` still needs the local Windows Prisma DLL lock cleared before `prisma generate` can complete.

Goal:

Make human ownership measurable.

Actions:

- Add routing policy display.
- Add consultant capacity fields.
- Add handoff claim/accept action.
- Add handoff resolution action.
- Add assignment reason visibility.
- Add consultant performance metrics:
  - assigned leads
  - active leads
  - handoffs received
  - handoffs accepted
  - time to first action
  - bookings created
  - conversion rate
  - missed or overdue leads
- Add fairness report.

Do not change:

- Existing least-loaded assignment until new policy is tested.

Risk:

- Medium. Routing changes affect business trust.

Validation:

- Active consultants receive assignments.
- Inactive consultants do not receive new assignments.
- Manual override works.
- Handoff queue is visible.
- Performance numbers can be traced to durable records.

Exit criteria:

- Managers can see both workload and performance.

## 16. Phase 10 - Knowledge And Asset Operations

Status, 2026-05-27:

- Implemented for the operations scope.
- `src/lib/services/knowledge.ts` now owns knowledge operations overview, dashboard search, document update, reprocess, and delete.
- Knowledge retrieval now searches active ready documents, returns document/chunk attribution, records `lastSearchedAt` and `lastMatchedAt`, and exposes no-match policy to Priya and voice tools.
- Knowledge Base dashboard now supports search test, source matches, raw text edit, metadata edit, enable/disable, reprocess, and delete.
- `src/lib/business-assets.ts` now owns dashboard asset list, operations search, metadata update, replacement upload, disable, delete, usage timestamp, and lead timeline recording for asset sends.
- Assets dashboard now supports search test, edit, replace, enable/disable, delete, send count, and last used time.
- Added migration `20260527223000_knowledge_asset_operations`.

Goal:

Make knowledge and assets manageable and traceable.

Actions:

- Add knowledge search test in dashboard.
- Add document edit, disable, delete, and reprocess.
- Add source attribution in AI traces.
- Add factual no-match behavior visibility.
- Add asset edit, disable, delete, and replace.
- Add asset search test.
- Add asset usage history.
- Add last used timestamp where feasible.

Do not start with:

- Embeddings.
- PDF parsing.
- Website crawling.

Why:

The immediate production gap is not search sophistication. It is content operations and traceability.

Risk:

- Low to medium.

Validation:

- Priya answers factual questions from ready knowledge.
- No-match behavior is safe.
- Image send uses active workspace asset only.
- Disabled asset cannot be sent.

Exit criteria:

- Admin can see what Priya knows and what she is allowed to send.

## 17. Phase 11 - Settings Readiness Gate

Status, 2026-05-27:

- Implemented as a read-only go-live checklist.
- Added `src/lib/settings-readiness.ts` and `GET /api/settings/readiness`.
- Settings now opens with a Readiness tab and shows `productionTrafficAllowed`, ready/missing/disabled/info counts, and per-area checks.
- The report covers workspace profile, WhatsApp, AI provider, worker runtime, durable storage, knowledge, assets, consultant routing, calendar mode, AI calling, and CRM.
- The gate does not block traffic yet.

Goal:

Make Settings the production go-live checklist.

Actions:

- Add workspace readiness report.
- Show WhatsApp inbound readiness.
- Show WhatsApp outbound readiness.
- Show AI provider readiness.
- Show Priya dry-run status.
- Show prompt layer readiness.
- Show worker readiness.
- Show consultant/routing readiness.
- Show knowledge/assets readiness.
- Show calling readiness.
- Show CRM readiness.
- Add "production traffic allowed" state.

Do not immediately block traffic:

- First show readiness.
- Then warn.
- Then enforce with user approval.

Risk:

- Medium. Incorrect readiness gates can block working users.

Validation:

- Existing configured workspace shows accurate ready/missing states.
- Missing provider config is visible.
- Disabled optional features do not block core WhatsApp if policy allows.

Exit criteria:

- Workspace admin can tell exactly why production is or is not ready.

## 18. Phase 12 - Cleanup And Removal Pass

Status, 2026-05-27:

- Implemented for the touched replacement scope.
- Deleted the obsolete `src/lib/services/pipeline.ts` re-export facade.
- Updated active callers to import the real service owners directly: WhatsApp agent, booking, sequences, CRM sync, and Vapi calls.
- Updated production queue tests to stub the real service owners.
- Added final cleanup tests that assert no active source imports the deleted facade or retired WhatsApp tool-agent names.
- Old voice tool names remain only where they belong to Vapi/Bolna voice tools.

Goal:

Remove dead code, stale docs, and duplicate ownership after replacements are verified.

Actions:

- Search for old WhatsApp tool names.
- Search for retired prompt paths.
- Search for old auto-booking repair path.
- Search for duplicate voice outcome handling.
- Search for obsolete dashboard copy.
- Remove dead code only when:
  - no active caller remains
  - tests cover replacement
  - deployment path is known
- Update `ARCHITECTURE.md`, `DECISIONS.md`, `CHANGELOG.md`, `CONTEXT.md`.

Risk:

- Medium if deletion is done without impact tracing.

Validation:

- Type checks pass.
- Tests pass.
- Runtime smoke paths pass.
- Dashboard copy matches runtime.

Exit criteria:

- No active page or service describes retired behavior as current.

## 19. Daily Work Rule

For each build day, pick one phase or one slice of a phase.

Before editing:

1. Read memory files.
2. Read the relevant v3 doc.
3. Build impact map.
4. Name files likely touched.
5. Name what will not be touched.

After editing:

1. Run targeted checks.
2. Update `CHANGELOG.md`.
3. Update `CONTEXT.md`.
4. Update `architectural_decisions.md` if architecture changed.
5. Add or update folder README if a complex module was changed.

This prevents the codebase from accumulating unclear patches.

## 20. Suggested First Implementation Slice

Best first runtime slice:

Dashboard truth cleanup for Priya.

Why:

- Low runtime risk.
- High clarity impact.
- It removes stale mental models.
- It shows exactly where the two prompt layers live.
- It prepares the user to safely approve deeper runtime cleanup.

Suggested scope:

- Prompt Preview WhatsApp section.
- Agents WhatsApp section.
- Settings AI tab labels.
- Architecture tab wording.
- Tests for visible tool names if available.

Do not touch:

- WhatsApp webhook runtime.
- Queue.
- Booking.
- AI calling.
- Database schema.

## 21. Highest-Risk Phases

High risk:

- Phase 3: app-owned post-turn decision layer.
- Phase 5: worker dispatch cutover.
- Phase 7: AI calling state machine.

These phases touch core production behavior.

Before each high-risk phase:

- Create a detailed impact map.
- Add tests first or alongside the change.
- Keep rollback path clear.
- Do not merge unrelated cleanup.

## 22. Definition Of Done For The Reset

The reset is done when:

- Dashboard shows the actual Priya contract.
- Settings exposes the two-part prompt clearly.
- Priya has one active WhatsApp contract.
- Priya does not own durable workflow.
- App-owned post-turn decision is visible.
- Memory is scoped and inspectable.
- Worker dispatch is consistent.
- Call outcomes have one app-owned state machine.
- Booking status comes from booking records.
- Consultant routing and handoff are visible.
- Knowledge and assets are traceable.
- Operators can retry or recover stuck jobs.
- Old flows are removed or explicitly labeled legacy with removal dates.

## 23. Source Documents

This cutover plan is based on:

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

## 24. Immediate Next Step

After this doc is accepted, start with Phase 1 unless the user explicitly chooses a different phase.

The first implementation change should be a clean dashboard truth cleanup, not a runtime refactor.

Current implementation note, 2026-05-27:

- Phase 1 through Phase 12 are implemented for the documented production-readiness scope.
- Phase 4 now exposes unified memory in lead/conversation detail and AI trace detail, supports one-lead light/full rebuild actions, writes audit/timeline records for rebuild attempts, records memory refresh failures into the lead timeline, and shows memory health in Control Room.
- Phase 5 is implemented for worker dispatch ownership: Inngest is primary by default, WhatsApp/Vapi/Bolna/due routing jobs use one dispatch helper, dispatch and worker metadata are visible through dashboard health, and cron remains fallback/recovery.
- Phase 6 is implemented for reliability actionability: admins can see queue/provider failures and recover them through retry, cancel, and replay actions that write audit/timeline records and dispatch through the shared worker boundary.
- Phase 7 is implemented for final voice outcome ownership: Vapi, Bolna, and live voice finalization feed one provider-neutral policy, voice status tools are observation-only, provider files no longer own final lead workflow side effects, and voice booking creation requires `preferredDate` plus a confirmed booking record before final `BOOKED`.
- Phase 8 is implemented for booking operations.
- Phase 9 is implemented for consultant routing visibility and handoff operations.
- Phase 10 is implemented for knowledge and asset operations.
- Phase 11 is implemented for read-only settings readiness.
- Phase 12 is implemented for obsolete facade removal and stale active-source cleanup.
- Additional high-risk production cuts are implemented out of sequence because they blocked shipping confidence:
  - Voice booked finality now requires a future confirmed booking record.
  - Vapi-specific lead-status writes now route through the shared AI-calling operation.
  - Vapi/Bolna provider booked outcomes do not leave final booked state when booking creation fails.
  - Vapi/Bolna call-result webhooks now request immediate worker dispatch after enqueue.
- Continue remaining work as one production-readiness queue, not as a user-facing "next phase" handoff.

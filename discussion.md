# Discussion Memory

Purpose: read this file before planning or changing this repo. It stores the working conversation summary, current product direction, open decisions, and user preferences.

Last updated: 2026-05-29

## Current Situation

The current `WA-FOLLOWUP-SAAS` app has real production pieces: workspace ownership, WhatsApp webhook intake, database jobs, Priya WhatsApp agent, Vapi/Bolna calling, tools, lead routing, bookings, and dashboard visibility.

The current weakness is now narrower: Priya and the app have clearer ownership, but production still needs live WhatsApp validation, worker/env verification, and continued cleanup of old documentation assumptions.

## 2026-05-29 YCloud WhatsApp Direct Send

User asked to add official WhatsApp API support through YCloud and specifically use the direct-send endpoint instead of YCloud's queued message endpoint.

Completed:

- Added YCloud as an outbound WhatsApp provider.
- Used YCloud's direct send URL: `https://api.ycloud.com/v2/whatsapp/messages/sendDirectly`.
- Stored YCloud API key and sender phone in workspace WhatsApp config.
- Made the active WhatsApp outbound paths provider-aware instead of leaving Meta-only senders in chatbot/manual/sequence/routing paths.
- Kept Meta token renewal, Meta template sync, and Meta metadata discovery scoped to Meta configs.
- Applied the production Prisma migration for the YCloud WhatsApp configuration columns.

Important boundary:

- YCloud inbound webhooks are not wired yet. The current inbound webhook still expects Meta's webhook shape and phone number mapping. To run the complete receive-and-reply loop only through YCloud, the next backend slice must add a YCloud inbound webhook adapter and event verification based on YCloud's webhook documentation.

## 2026-05-29 Admin Overview Visual Correction

User pointed out that the previous black/white visual pass missed `/admin/overview`.

Completed:

- Removed the old dark/neon `/admin/overview` CSS skin.
- Removed colored stat tone variants from the overview page logic.
- Converted overview cards, progress, attention states, error state, and loading spinner to a black/white operating style.
- Added a source test to prevent the old colored overview skin from returning.

Important note:

- This was presentation-only. Admin metrics and expenditure APIs were not changed.

## 2026-05-29 Auth Page Visual Refresh

User asked for login pages to use a white background, black login card, white text, and black ocean-wave-like lines moving right and left.

Completed:

- Added one shared auth page shell for the visual system.
- Login, admin login, email verification, and invite acceptance now use the same white background and black card treatment.
- The decorative wave lines are CSS/SVG and do not affect auth behavior.
- Auth/session/API logic was not changed.

## 2026-05-29 AI Calling / Bolna Call Path Audit

User asked when the system will place a call, whether call paths/tools work, and to align with Bolna documentation.

Current call behavior from code:

- WhatsApp/form events do not call immediately inside the webhook. They create routing decisions and durable automation jobs.
- A hot or already qualified lead can get a forced priority AI callback after 15 minutes.
- A normal WhatsApp/form lead with missing qualification data can get a WhatsApp follow-up first, then an AI call after 120 minutes if the lead does not reply.
- Failed or no-answer AI calls can retry after 240 minutes, up to 3 total attempts.
- Calls are blocked when the lead is already resolved/booked, human handoff is active, the workspace voice architecture is disabled, calling config is inactive, call attempts are exhausted, or the lead replied after the no-reply checkpoint.

Bolna correction made:

- Bolna outbound API path already matched the official `POST /call` contract.
- Bolna tool names now use snake_case custom-function names.
- Bolna prompt injection now refers to those snake_case tool names.
- Bolna webhook parsing now accepts numeric and string execution IDs.

## 2026-05-29 Role Dashboard Split

User asked to implement separate dashboards and remove old dashboard code, with a white and black theme.

Completed:

- Super admin is now kept under `/admin`.
- Workspace owner/admin remains under `/dashboard`.
- Consultant work moved to `/consultant`.
- The old workspace dashboard pages `/dashboard/admin`, `/dashboard/test`, and `/dashboard/consultant` were removed from active source instead of kept as alternate dashboards.
- Workspace `MEMBER` users are redirected from `/dashboard` to `/consultant`.
- Consultant lead detail exists at `/consultant/leads/[id]` and only loads leads assigned to the linked consultant or unassigned handoffs.
- The dashboard shells and consultant surfaces were moved toward black/white UI: black navigation, white work area, and monochrome operational states.

Important note:

- The five hypothetical consultants are still routing records only. They do not create consultant login access until matching users/emails are linked.

## 2026-05-29 Thinkbig Hypothetical Consultants

User asked to add hypothetical consultants in the app.

Completed against production workspace `Thinkbig`:

- Confirmed the workspace had zero consultants before the change.
- Added five active consultant routing profiles:
  - Aisha Rao, Senior Property Consultant
  - Rohan Mehta, Luxury Homes Consultant
  - Priyanka Nair, Investment Advisor
  - Arjun Varma, Site Visit Coordinator
  - Sana Khan, NRI Client Advisor
- Added capacity metadata, working-hour notes, languages, and specializations for dashboard visibility.
- Marked every row with `metadata.source = hypothetical_seed`.

Important note:

- These are routing/dashboard records, not real login users. They can be assigned to leads because they are active, but they cannot open the Consultant Desk as individual users until real `User` accounts are linked later.

## 2026-05-29 ThinkBig Website Content Load

User asked to load ThinkBig website projects, project details, and images into the app so Priya can use them.

Completed against production workspace `Thinkbig`:

- Source inspected: `https://thinkbigpropmgmt.in/` and its current public app bundle.
- Extracted 22 project records.
- Verified 294 public image URLs as image responses.
- Created production knowledge base `ThinkBig Website Projects`.
- Inserted 22 ready project documents and 147 chunks.
- Inserted 294 active business image assets tagged `source:thinkbigpropmgmt.in`.
- Removed 7 duplicate image records created by overlap after the first server command timed out.

Important note:

- These records come from the public website and should be treated as source-site project ranges, not live inventory guarantees. Priya can answer factual project questions from them, but exact availability, offers, final price, and booking commitments still need human/app verification.

## 2026-05-29 WhatsApp Live Reply Status

Live WhatsApp replies are now coming, but the current timing is still too slow for production chat.

Observed from production database/trace records:

- Worker dispatch is fast and the latest inbound WhatsApp jobs are succeeding.
- Replies are being sent to Meta around 25 seconds after job creation, while full trace completion is around one minute because post-reply maintenance finishes later.
- The largest critical-path cost was `whatsapp_reply_send`, partly because outbound completion refreshed lead memory even though the post-reply maintenance job also refreshes memory.
- A "show me images" turn exposed a bug: plural image wording did not select the real image tool, so Priya emitted fake tool-like text in the WhatsApp reply.

Correction made:

- Plural visual requests now expose `requestImageSend`.
- Lead-facing replies now block leaked app-tool syntax.
- Chatbot reply sends no longer refresh memory in the critical path; post-reply maintenance owns that refresh.

## 2026-05-28 Linux Backend Direction

The server reachable by the local SSH key is `139.59.21.44`. It already runs n8n in Docker on ports 80/443 and must not be stopped or modified.

The safe backend direction is:

- Keep n8n untouched.
- Add `WA-FOLLOWUP-SAAS` as a separate Docker Compose project.
- Bind the local app server only to `127.0.0.1:3200`.
- Run the automation worker against `http://web:3000` inside that compose network.
- Enable `AUTOMATION_EXTERNAL_WORKER_ENABLED=true` on Vercel so Vercel stores jobs but Linux owns heavy queue processing.

Deployment status:

- Active on `139.59.21.44` as `wa-followup-saas-web` and `wa-followup-saas-worker`.
- n8n stayed untouched and continues running as `n8n-docker-caddy-*`.
- `/swapfile-wa-followup` exists for Docker build memory headroom.

## 2026-05-28 WhatsApp Critical Path Slimming

Production evidence showed that successful WhatsApp jobs still spent too much time before the reply reached Meta: context building, live-tool model execution, and WhatsApp send were all expensive.

Corrected direction:

- Keep normal lead-facing wording with Priya, not hardcoded app replies.
- Keep one normal model path: direct Priya live tools.
- Do not load rich interaction memory before every normal reply.
- Do not prefetch knowledge before every normal reply.
- Load a smaller recent-message window for WhatsApp reply turns.
- Expose Priya tools only when the current turn needs them: memory questions get memory lookup, business/factual questions get knowledge lookup, media requests get image request, and escalation requests get handoff.
- Always require `finalizePriyaWhatsAppTurn`.

Current expected Priya path:

`Worker leases WhatsApp job -> app loads compact lead/conversation context -> app selects current-turn Priya tools -> Priya finalizes reply/collected data/summary/signals -> app validates output -> outbound dedupe -> Meta send -> post-reply maintenance job`

Remaining evidence to collect:

- Live WhatsApp latency after deployment.
- Split timing inside `whatsapp_reply_send` if Meta send remains slow.

## 2026-05-28 WhatsApp Pipe Correction

The user rejected the previous hardcoded reply shortcut approach. That rejection is correct.

Corrected direction:

- Do not hardcode broad WhatsApp replies for identity questions, availability questions, repeated greetings, property-intent messages, or provider failure recovery.
- Priya must remain the owner of normal lead-facing wording.
- The app may keep narrow deterministic utility paths only when the answer is mechanical and not business advice, such as simple day/date questions or already-owned media/memory confirmations.
- The real speed fix is the pipe: Meta webhook stores the event/message/job, schedules exact queued jobs after the webhook response, the app worker leases the job, Priya runs once with bounded tools, outbound dedupe claims the reply before Meta send, and post-reply maintenance runs as a separate durable job.
- The webhook no longer depends on a short self-HTTP call to `/api/automation/worker` for live WhatsApp dispatch. It uses Next's after-response hook to start exact queued job processing after Meta has received `200`.

Superseded first correction pipe:

`Meta webhook -> verify workspace/signature -> store provider event/lead/conversation/message -> create trace/job -> after-response worker dispatch -> lease exact job -> Priya live tools/finalizer -> outbound dedupe -> Meta send -> mark inbound read after reply -> queue post-reply maintenance -> app-owned lead/routing/memory decisions`

This was superseded later the same day because running the worker directly inside the webhook after-response callback still shared the webhook function timeout.

## 2026-05-28 WhatsApp Timeout Correction

Production evidence showed the previous after-response correction still ran Priya inside the webhook function's remaining time budget. The webhook stored the message and queued the job, then `processAutomationJobsByIds` ran from the webhook `after()` callback and the whole `/api/webhooks/whatsapp` invocation timed out at 60 seconds before a reply was sent.

Corrected direction:

- The webhook may use `after()` only to make a fast request to `/api/automation/worker`.
- The worker endpoint owns the Priya execution budget.
- The worker endpoint can return `202` quickly and run exact job IDs through its own after-response callback.
- Mark accepted inbound messages read after durable storage so the lead sees blue ticks when the app has accepted the message.
- Keep typing disabled until the app has a deliberate typing policy.
- Cron recovery should request the app worker instead of processing heavy automation jobs inline inside `/api/cron/sequences`.

Current expected WhatsApp pipe after this correction:

`Meta webhook -> verify workspace/signature -> store provider event/lead/conversation/message -> mark accepted inbound read -> create trace/job -> after-response request to deferred app worker -> worker leases exact job with fresh function budget -> Priya live tools/finalizer -> outbound dedupe -> Meta send -> queue post-reply maintenance`

Follow-up worker-budget correction:

- Production logs after the deferred worker deploy showed the webhook was no longer the only blocker; a fresh `/api/automation/worker` invocation could still spend too much time before Meta send.
- The short WhatsApp turn path was doing a light context load, then a second rich interaction-memory rebuild before Priya. That was removed for short turns.
- OpenAI-compatible tool-agent clients now set `maxRetries: 0` so NVIDIA and similar providers obey the explicit app timeout instead of silently retrying inside the same serverless budget.
- The app now guards booking-confirmation wording before send: if Priya says a call/site visit is booked but the app has no future confirmed booking, the reply is replaced with a narrow clarification. This keeps booking finality app-owned.

Serverless worker-chain correction:

- Production logs after the reply recovery showed post-reply business work completed, but the same worker invocation still timed out because it drained another same-lead maintenance job.
- Deferred serverless worker calls now process the requested lease only and do not drain same-lead jobs.
- WhatsApp post-reply maintenance now gets its own exact deferred worker request after enqueue.
- The standalone/non-deferred worker path can keep drain behavior, but the Vercel deferred path must stay budget-bounded.
- Stale external Inngest calls still hit production after code removal. The app now tombstones `/api/inngest` with `410` in middleware so the removed worker path cannot enter auth or root routing.

## 2026-05-28 WhatsApp No-Reply Repair

Live production logs showed the lead could get blue ticks and typing before the worker had a reply, then the worker could time out during Priya/context/model execution and never send a message.

Implemented direction after correction:

- Webhook intake no longer sends Meta read receipts or typing indicators. The worker still marks the inbound as read after the outbound reply is sent.
- A durably queued WhatsApp AI job is treated as accepted once it is stored and scheduled for after-response processing.
- Queue kicks remain available for non-webhook worker/recovery dispatch, but the live WhatsApp webhook path no longer waits on a self-HTTP worker kick.
- Priya's WhatsApp live-tool call has an 8-second provider budget. If provider/tool execution fails before finalization, the job fails visibly and retries/dead-letters through the queue; the app does not invent a replacement WhatsApp reply.

Important boundary:

- The previous deterministic recovery reply and broad short-message reply shortcuts were removed.
- Future speed fixes must optimize dispatch, context loading, provider latency, and post-reply isolation without taking wording away from Priya.

## 2026-05-28 App Worker And Duplicate Reply Fix

Implemented:

- Removed Inngest from active runtime code and dependency list.
- Added the app-owned `/api/automation/worker` endpoint for low-latency exact job processing.
- Changed immediate dispatch so webhook-created jobs are stored first, then the app worker leases exact job IDs.
- Added outbound reply idempotency before Meta sends: workspace ID plus inbound WhatsApp message ID becomes the chatbot reply dedupe key.
- Added a guard so retried inbound jobs skip if the inbound already has an assistant reply or outbound claim.

Current operational note:

- Before live WhatsApp testing, apply Prisma migration `20260528164500_add_outbound_message_dedupe_key`.
- Production should configure `AUTOMATION_WORKER_SECRET`; the code can fall back to `CRON_SECRET`.

## 2026-05-28 WhatsApp Agent Debugging Direction

The user wanted to move away from Inngest toward an n8n-like flow completion model for high-volume WhatsApp messages.

Decision for the immediate slice:

- First add app-visible WhatsApp agent progress breadcrumbs so broken or stuck chat-agent turns can be diagnosed from AI Trace Detail.
- Then cut the old external dispatch path and make app-owned worker dispatch the normal path.

Implemented diagnostic behavior:

- Worker progress records when a queued WhatsApp job is leased, when the worker invokes Priya, when Priya completes, and when the worker fails.
- WhatsApp runtime progress records the main app stages: runtime received, stale-message guard, workspace config, context build, runtime preparation, Priya execution, tool execution, app decision, post-turn decision, Meta send, post-reply automation, maintenance scheduling, and failure stage.
- AI Trace Detail now exposes these breadcrumbs in the dashboard.

## 2026-05-28 Production Release Operations

Completed:

- Pulled Vercel production environment into a temporary local file, used it for migration and audit work, and deleted the temporary file after use.
- Applied pending Prisma migration `20260527223000_knowledge_asset_operations` to the Supabase production database.
- Hardened and applied the pending Supabase `email_queue` migration.
- Added and applied a follow-up Supabase migration to revoke default PostgreSQL public function execution on the email queue functions.
- Verified Prisma migration status, Supabase migration history, RLS, table privileges, and function privileges.
- Audited Vercel production env presence and deployment state.

Release push status:

- Git and GitHub CLI authentication were restored after the migration/env audit, so the release can be pushed to `origin/main`.

## 2026-05-28 Dead Code Audit

A read-only dead-code and duplicate-code audit has been generated in `docs/dead-code-audit/`.

Important results:

- Phase 0 scanned 450 repository-owned files and parsed 363 code files.
- Phase 1 analyzed 2,938 symbols and found 14 dead-symbol candidates.
- Phase 2 found 25 raw exact duplicate candidates and no high-confidence large near-duplicates.
- Phase 3 found 164 environment/feature/deprecation/unreachable review findings.
- Phase 4 found 4 unused import findings.
- Phase 5 classified 83 items: 7 green safe candidates and 76 yellow review-required items.
- Phase 6 wrote the final removal report at `docs/dead-code-audit/06-final-removal-report.md`.

The initial audit was a plan, not approval to remove code.

Approved safe cleanup later performed on 2026-05-28:

- Removed the 4 unused import findings from the settings route, chat-agent, sequence service, and full-customer-journey simulator.
- Removed the 3 green private stale symbol findings from consultant routing and WhatsApp agent fallback code.
- Regenerated the audit report. Current report shows 0 unused imports and no green safe deletion order.
- Remaining 11 dead-symbol candidates are review-required calendar/WhatsApp client methods.
- Remaining 25 duplicate-code findings are review-required and were not consolidated in this pass.

Latest cleanup after the reliability work:

- Automation health now uses the Reliability Control Room recovery read model instead of a duplicate dead-letter summary helper.
- Dashboard activity no longer describes retired WhatsApp tool names.
- WhatsApp decision diagnostics now reason from active Priya tool names and app-owned booking intent.
- The generic mock tool-agent no longer contains the stale duplicate fallback branch that referenced old WhatsApp reply/finalize tools.
- Voice calling still legitimately uses `lookupKnowledgeBase`, `lookupInteractionMemory`, and `bookCustomerAppointment`; those were not removed because they are part of the calling tool contract, not the WhatsApp Priya contract.

Latest user rule added on 2026-05-27:

- When working through high-risk affected areas, proceed after the user has authorized the risk, but keep the work scoped and do not duplicate code.
- Build the affected-area map before changing runtime behavior.
- Upgrade all callers/contracts inside the touched path instead of leaving old and new owners beside each other.
- Remove obsolete code from the touched scope after the replacement works.
- Store the rule and the previous high-risk tracking instruction in repo memory so future sessions follow it.

## Phase 7 AI Calling State Machine

Implemented on 2026-05-27.

What changed:

- `src/lib/services/ai-call-outcome-policy.ts` is now the provider-neutral voice outcome owner for final call outcome, durable lead status, automation state, booking finality, handoff, timeline, memory refresh, and routing.
- Vapi and Bolna final webhook processors now normalize provider data and call `applyVoiceCallOutcome` instead of owning lead status, booking, timeline, memory, and routing directly.
- `finalizeAiCallOutcome` now uses the same app-owned policy as provider webhooks.
- `updateLeadStatus` now records a lead-status observation only; it does not directly update durable lead status.
- Voice booking creation from provider tools or provider final analysis now requires a concrete `preferredDate`. Provider text alone cannot manufacture an arbitrary fallback booking.
- No-answer outcomes now stay normalized as no-answer call status so retry policy can act on the call result without turning the lead into a terminal state.

Affected areas:

- Voice tool operations.
- Vapi event processing.
- Bolna event processing.
- Call logs and call metadata.
- Lead status updates.
- Lead automation state.
- Lead timeline events.
- Memory refresh after calls.
- Deterministic routing after calls.
- AI calling tool schemas and prompt rules.
- AI calling contract tests and no-answer routing simulation tests.

What remains:

- The full call lifecycle dashboard is still thin; operators can inspect provider events and jobs through Control Room, but Lead Detail does not yet show a rich normalized call state timeline.
- Vapi and Bolna still have provider-specific extraction adapters before the shared policy. That is acceptable; durable app state is no longer split between those adapters.

Validation:

- Focused AI-calling/routing tests passed.
- Full test suite, lint, TypeScript, Next production build, and diff whitespace check passed.
- `npm run build` still stops at Prisma generation because the Windows Prisma query-engine DLL is locked locally.

## Phase 8 Booking And Calendar Operations

Implemented on 2026-05-27.

What changed:

- `src/lib/services/booking.ts` now owns manual booking creation, booking status changes, reschedule, calendar sync visibility, lead-status correction, timeline writes, memory refresh, routing effects, and booked CRM sync.
- `POST /api/bookings` creates manual bookings through the booking service.
- `PATCH /api/bookings/[id]` handles `status` and `reschedule` actions through the booking service.
- The Bookings dashboard can create manual bookings, mark confirmed/cancelled/completed/no-show, reschedule, show consultant owner, show source, show event ID, and distinguish local-only bookings from external calendar bookings.
- Lead Detail now has a booking operation entry point and shows local-only/calendar-backed state per booking.
- Consultant Desk now shows only active confirmed next booking state and includes local/calendar mode.
- Booking operation audit actions were added.

Affected areas:

- Booking service.
- Booking list and action APIs.
- Bookings dashboard.
- Lead Detail booking tab.
- Consultant Desk.
- Audit action vocabulary.
- Booking operation tests.

What remains:

- Calendar clients still do not have a native update-event method. Reschedule uses create-new-event plus best-effort cancellation of the old event. If old event cancellation fails, the booking is marked as needing calendar review.
- Settings calendar readiness and calendar reconnect/retry are still part of the later settings readiness slice.
- Consultant performance metrics are still part of the consultant routing/performance slice.

Validation so far:

- `node --test test/booking-operations.test.cjs`
- `npx tsc --noEmit --pretty false`
- Focused WhatsApp/dashboard cleanup tests passed with the booking operation test.
- Full `npm test`, lint, TypeScript, Next production build, and diff whitespace check passed.
- `npm run build` still stops at Prisma generation because the Windows Prisma query-engine DLL is locked locally.

## Phase 9 Consultant Routing And Performance

Implemented on 2026-05-27.

What changed:

- `src/lib/consultants.ts` now owns consultant routing policy display, consultant capacity metadata, handoff claim/accept/resolve actions, assignment reason details, performance metrics, and fairness reporting.
- Automatic assignment still uses the existing least-loaded active consultant rule; this was not changed because the docs explicitly said not to replace it until a new policy is tested.
- Consultant capacity is stored in consultant metadata and shown to operators, but not enforced by automatic routing yet.
- `GET /api/consultants` now returns an operations overview instead of only a basic list.
- `POST /api/consultants/handoffs/[leadId]` lets the linked consultant claim unassigned handoffs, accept assigned handoffs, and resolve open handoffs.
- Consultants page now shows routing policy, fairness, capacity, active workload, handoff workload, bookings, no-shows, and conversion rate.
- Consultant Desk now shows handoff SLA, overdue work, and action buttons for handoff claim/accept/resolve.
- Lead Detail now shows assignment and handoff routing history from durable timeline events.
- Manual consultant assignment/unassignment and consultant profile updates now write audit actions.

Affected areas:

- Consultant service and routing selection.
- Consultant list and update APIs.
- Consultant handoff API.
- Consultant Desk.
- Consultants admin page.
- Lead Detail assignment panel.
- Lead detail API timeline include.
- Audit action vocabulary.
- Consultant routing/performance contract test.

What remains:

- Capacity is visible but not enforced by automatic routing.
- Working-hours enforcement still needs a real policy/schema slice.
- Handoff is still represented through lead automation state and timeline events, not a first-class handoff table.
- Escalation and date-range performance analytics remain future work.

Validation so far:

- `node --test test/consultant-routing-performance.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`
- `npm test`
- `npx next build`
- `git diff --check` passed with CRLF warnings only.
- `npm run build` remains subject to the known local Prisma query-engine DLL lock during `prisma generate`.

## Phases 10-12 Knowledge, Assets, Readiness, And Cleanup

Implemented on 2026-05-27.

What changed:

- Knowledge operations now have one service owner: `src/lib/services/knowledge.ts`.
- Knowledge documents can be searched from the dashboard, edited, disabled, reprocessed, and deleted.
- Knowledge retrieval now uses active ready documents, returns document/chunk source IDs, records search/match timestamps, and tells Priya/voice tools when no reliable source matched.
- Business asset operations now have one service owner: `src/lib/business-assets.ts`.
- Assets can be searched, edited, replaced, disabled, deleted, and tracked with send count plus last used time.
- Asset sends now update `lastUsedAt` and write a `BUSINESS_ASSET` timeline event.
- Settings now has a Readiness tab backed by `src/lib/settings-readiness.ts` and `GET /api/settings/readiness`.
- The old `src/lib/services/pipeline.ts` facade was deleted; active callers import the real service owner directly.

Affected areas:

- Knowledge service, RAG lookup, Priya tools, voice RAG route, knowledge APIs, Knowledge Base page.
- Business asset service, asset storage cleanup, asset APIs, Assets page, outbound asset send timeline.
- Settings readiness service/API/page.
- Automation process, WhatsApp webhook, sequence cron, Vapi booking/call routes, and simulators that used the old pipeline facade.
- Audit action vocabulary and focused contract tests.

What remains:

- Knowledge is still keyword search, not semantic retrieval.
- AI traces do not yet show every per-answer knowledge source as a first-class trace section.
- Settings readiness reports state but does not block traffic yet.
- Asset governance still needs approval/freshness/project grouping if the catalog grows.

Validation so far:

- `node --test test/knowledge-assets-operations.test.cjs test/settings-readiness-gate.test.cjs test/final-cleanup-review.test.cjs test/whatsapp-production-queue-pipeline.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`
- `npm test`
- `npx next build`
- `git diff --check`
- `npm run build` passed after stopping the local Next dev server processes that were holding Prisma's Windows query-engine DLL.

Recent source-code audit created:

- `docs/12-source-code-ai-agent-calling-tool-audit.md`

Main audit conclusion:

- The app should own workflow decisions.
- Priya should own lead-facing wording and extraction.
- Tools should perform narrow verified actions.
- Routing should own business decisions such as calls, follow-ups, handoff, and booking progression.
- Database should own durable state.

## Current User Direction

The user wants the WhatsApp chatbot agent simplified into one smart, lightweight WhatsApp agent.

The user proposed that the chatbot agent should only tell the app:

- what reply to send
- data/preferences collected
- score
- status
- lead summary
- human handoff

The user wants AI calling and other downstream actions handled by app logic, not by the WhatsApp chatbot agent.

Assessment:

This direction is accepted as the working architecture. The agent should not directly own AI calling, follow-up timing, consultant assignment, booking finality, sequence enrollment, durable lead status, durable lead score, or CRM sync. Those should be deterministic app-owned decisions.

Accepted refinement:

The chatbot agent should output:

- `reply`: exact WhatsApp text to send
- `collectedData`: fields or preferences captured in this turn
- `leadSummary`: short current lead summary
- `statusSignal`: conversational state signal, not necessarily final durable lead status
- `scoreSignal`: optional confidence/interest score signal; the app normalizes final durable score
- `handoffRequested`: whether the lead explicitly needs a human
- `confidence`: confidence in the extraction and reply
- `toolRequests`: narrow requests such as image lookup/send or database lookup, if supported by the selected route

The app should compute:

- durable lead status
- durable score
- missing fields
- whether to call
- when to call
- whether to follow up
- consultant assignment
- booking state
- CRM sync
- sequence enrollment

## Proposed Chatbot Prompt Architecture

The user wants the chat agent system prompt split into two layers.

### Layer 1: Workspace-Editable Tone And Collection Layer

This layer can differ across workspaces.

It should define:

- agent tone and identity
- business description
- fields to collect
- how to collect fields naturally
- workspace-specific do/don't language
- business-specific guidance
- supported languages if needed

This layer should not define app mechanics, JSON protocol, tool schemas, database behavior, routing rules, or provider behavior.

### Layer 2: App-Bound Instruction Layer

This layer is controlled by the app and should not be workspace-editable.

It should define:

- exact output format
- required JSON shape
- safety rules
- tool names and tool usage rules
- what the agent may decide
- what the app owns
- what never appears in the WhatsApp reply

This layer should be small, strict, and stable.

## Suggested WhatsApp Agent Tools

The user suggested tools for:

- sending image URL and caption
- looking up into the database

Recommended tool set for a simplified WhatsApp agent:

1. `lookupLeadContext`
   - Read-only.
   - Fetches known lead profile, preferences, memory, previous messages, bookings, and consultant assignment.
   - Should be called only when the preloaded context is insufficient or the lead asks about previous context.

2. `lookupKnowledge`
   - Read-only.
   - Fetches workspace facts such as projects, pricing ranges, amenities, availability notes, policies, FAQs, and process details.
   - Should be used for factual questions only.

3. `requestImageSend`
   - Narrow side-effect request.
   - Agent asks the app to send a known image URL/asset with a caption.
   - The app validates the asset belongs to the workspace before sending.

4. `requestHumanHandoff`
   - Narrow side-effect request.
   - Used only when the lead explicitly asks for a human or the agent confidence is too low.

Avoid giving the WhatsApp agent tools for:

- starting AI calls
- enrolling sequences
- directly changing durable lead status
- directly booking final appointments without app validation
- direct CRM sync
- direct routing decisions

## Open Discussion Items

- Final exact JSON schema for the simplified WhatsApp agent.
- Exact list of fields to collect for real-estate leads.
- Whether image sending should be a tool call or deterministic app path after agent requests an image.
- Whether database lookup should be one generic tool or split into lead memory and knowledge tools.
- How to migrate current `qualifyLead`, tool-agent, and routing logic without breaking production.

## n8n-Style Tool And Memory Direction

The user wants Priya to use tools like an n8n AI Agent uses tools, with simple agent memory disguised/scoped by workspace ID plus phone number.

Assessment:

- This is directionally correct if n8n is treated as the architecture pattern, not automatically as the runtime owner.
- Priya should behave like one n8n-style agent node inside an app-owned workflow.
- The app should remain responsible for Meta webhook verification, tenant isolation, database state, retries, outbound sends, routing, booking finality, calls, and dashboard visibility.
- The memory key should logically be `workspaceId + normalizedPhone`.
- For production privacy, prefer `wa:{workspaceId}:{hmac(normalizedPhone)}` instead of raw phone numbers in logs or third-party execution history.
- Simple agent memory should hold recent conversation continuity only.
- Durable business memory should stay in the app database through `LeadMemory`, messages, timeline, bookings, calls, and outbound records.

New deep dive:

- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Implementation started:

- Added the simplified Priya WhatsApp output contract in `src/lib/ai/priya-contract.ts`.
- Added the privacy-safe Priya memory/session helper in `src/lib/ai/priya-memory.ts`.
- Wired the compact Priya memory session summary into WhatsApp agent trace diagnostics.
- Updated direct Priya qualification to request the simplified Priya JSON contract.
- Added an adapter so simplified Priya output still flows into the existing `QualificationResult` pipeline.
- Added `test/priya-contract-memory.test.cjs`.
- The live WhatsApp reply/send/update/routing pipeline still receives `QualificationResult`, so downstream behavior remains compatible.
- Added app-owned execution for Priya tool requests in `src/lib/services/priya-whatsapp-tools.ts`.
- Direct Priya tool requests now support lead context lookup, knowledge lookup, validated workspace image request, and human handoff request.
- Human handoff phrases now stay on direct Priya and are executed by the app-owned handoff tool executor instead of forcing the old full WhatsApp tool-agent path.
- Direct Priya now receives a preloaded `PRIYA SESSION MEMORY` block before replying.
- The memory block is keyed by `workspaceId + phone` through the privacy-safe `wa:{workspaceId}:{digest}` session key.
- The memory block contains durable summary, known preferences, open questions, recent messages, last assistant action, lead status/score, and assigned consultant label.
- User explicitly corrected the tool direction: Priya should be able to execute the approved tools herself during the turn, like an n8n agent, not only emit tool requests for the app to execute after JSON.
- Direct Priya now runs through bounded live tools: `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, `requestHumanHandoff`, and `finalizePriyaWhatsAppTurn`.
- Memory and visual requests now stay on direct Priya with live tools instead of being diverted to the old WhatsApp tool-agent route.
- The old post-output Priya tool-request executor was removed from the WhatsApp runtime so direct Priya has one tool path, not two competing paths.
- The normal inbound WhatsApp model runtime no longer falls back to the old WhatsApp tool-agent path.
- Direct Priya live tools are now the only model-backed path for normal inbound WhatsApp replies.
- Missing `finalizePriyaWhatsAppTurn` is now a hard failure for Priya live mode, so provider/tool-call failure is visible instead of being hidden by a fake completion.
- The old WhatsApp tool-agent source still exists outside the normal runtime and should be treated as legacy until removed or explicitly repurposed.
- New user preference recorded in `AGENTS.md`: when replacing behavior, completely cut the old flow and rewrite the scoped section cleanly. Do not isolate the old flow as a fallback unless the user explicitly approves that exception.
- User flagged that the Settings > AI "Test LLM + Tools" result was misleading because it used placeholder-style fake memory/knowledge tools. The test path has been changed to a production-style dry run: create a temporary workspace-owned lead/conversation/messages/memory, load real unified context, run the configured provider through Priya's live tools, validate tool order, return the dry-run reply, and delete the temporary lead afterward. It does not send a WhatsApp message.
- Today's stated goal is to make the WhatsApp chat agent run like a real production-grade system. The working plan is now `docs/14-production-chat-agent-plan.md`. Today's work should follow that plan instead of adding unrelated features.

## Docs-First Architecture Reset Direction

The user is considering restarting from docs because the app feels messy and unclear.

Current recommendation:

- Do not delete or restart code blindly.
- First document the real current system from source code.
- Then write the target production architecture in natural language.
- Then refactor only the parts that violate the accepted architecture.

New current-state baseline:

- `docs/v3-production-architecture/00-current-app-inventory.md`

New target operating model:

- `docs/v3-production-architecture/01-product-operating-model.md`

Important findings from this inventory:

- The dashboard already exposes Control Room, Inbox, Leads, My Leads, Consultants, Bookings, Analytics, Knowledge, Assets, Agents, AI Traces, Prompt Preview, and Settings.
- The app already has real records for workspace, leads, conversations, messages, outbound messages, memory, timeline, jobs, provider events, traces, consultants, bookings, call logs, knowledge, assets, CRM, billing, and audit logs.
- Human handoff is a real operational state: it disables AI, updates automation state, cancels routing, records timeline, refreshes memory, and enables manual inbox reply.
- Consultant assignment already uses a simple least-loaded active-consultant strategy, but consultant performance tracking is not production-grade yet.
- Prompt Preview and Agent Transparency still contain stale WhatsApp agent language from the older tool-agent contract.
- Settings architecture toggles still imply older WhatsApp ownership for auto-booking, sequence enrollment, and CRM sync; target docs must separate app-owned policy from Priya-visible tools.
- AI calling is functional in shape but still needs one provider-neutral call outcome state machine.
- Knowledge currently supports raw text, CSV, and TXT only; assets currently support images only.
- The next docs should define product operating model, dashboard/roles, settings, lead lifecycle, WhatsApp agent contract, unified memory, AI calling, bookings, consultant routing/performance, knowledge/assets, reliability, and cutover plan.

Operating model decisions now recorded:

- The product should be treated as a workspace-isolated lead-conversion operating system.
- Priya remains one WhatsApp conversation agent, not the workflow owner.
- The app owns routing, durable status/score, calls, bookings, consultant assignment, CRM, retry, and recovery.
- Dashboard pages must become operating surfaces: Control Room, Inbox, Leads, My Leads, Consultants, Bookings, Analytics, Knowledge, Assets, AI Traces, Prompt Preview, and Settings must each expose the current state, ownership, and recovery path for their domain.
- The recommended next doc is `docs/v3-production-architecture/02-dashboard-and-roles.md`.

Dashboard and role contract now created:

- `docs/v3-production-architecture/02-dashboard-and-roles.md`

Important decisions from the dashboard/roles doc:

- The dashboard should be treated as an operating console, not a reporting-only area.
- The current app already has most major pages: Control Room, Inbox, Leads, My Leads, Consultants, Bookings, Analytics, Sequences, Knowledge, Assets, Agents, AI Traces, Prompt Preview, API Keys, Notifications, Admin, Test Simulator, and Settings.
- The role model needs to distinguish workspace roles from the business consultant role.
- Consultant should become a first-class production role with assigned queue, handoff work, booking ownership, and performance visibility.
- Control Room should add recovery actions, not just health indicators.
- Inbox and Lead Detail should show the latest Priya decision package, handoff reason, ownership, and failure state.
- Prompt Preview and Agents must be cleaned up so they describe direct Priya live tools and app-owned workflow, not older overlapping tool-agent language.
- Bookings, routing, notifications, and analytics need stronger production ownership and recovery behavior.
- The recommended next doc is `docs/v3-production-architecture/03-settings-and-configuration.md`.

Settings and configuration contract now created:

- `docs/v3-production-architecture/03-settings-and-configuration.md`

Important decisions from the settings/configuration doc:

- Settings should be treated as the production readiness gate for each workspace.
- The current Settings page already has real surfaces for workspace profile, WhatsApp, architecture toggles, AI calling, AI prompts, CRM, Meta discovery, embedded signup, token renewal, GitHub device login, live model fetch, and production-style Priya dry run.
- Production readiness should be one report, not scattered local checks.
- Workspace-editable settings should contain business language, tone, fields to collect, escalation, prohibited claims, supported languages, and timezone.
- App-locked settings should contain Priya JSON contract, tool schemas, finalizer rule, webhook verification, retry policy, tenant isolation, routing state, and durable workflow behavior.
- WhatsApp readiness should eventually prove inbound challenge, signature verification, outbound send, delivery callback, token health, phone-to-workspace mapping, and template readiness.
- AI readiness should require provider credentials, model selection, live model availability when possible, production Priya dry run, required tool calls, and visible two-part prompt layers.
- Architecture toggles must be rewritten so they control app-owned capability policy, not Priya-owned workflow authority.
- AI calling settings should prove provider trigger credentials, webhook/tool setup, required labels, and final call outcome path.
- CRM settings should stay app-owned and need field mapping, sync logs, retry, and per-lead dry-run visibility later.
- Routing, consultant readiness, calendar readiness, knowledge readiness, asset readiness, API key scopes, and actionable notifications must become part of the production readiness picture.
- The v3 architecture sequence now continues through `docs/v3-production-architecture/12-build-cutover-plan.md`.

Remaining v3 production architecture docs now created:

- `docs/v3-production-architecture/04-lead-conversation-and-handoff.md`
- `docs/v3-production-architecture/05-whatsapp-agent-contract.md`
- `docs/v3-production-architecture/06-unified-memory.md`
- `docs/v3-production-architecture/07-ai-calling.md`
- `docs/v3-production-architecture/08-bookings-and-calendar.md`
- `docs/v3-production-architecture/09-consultant-routing-and-performance.md`
- `docs/v3-production-architecture/10-knowledge-and-assets.md`
- `docs/v3-production-architecture/11-reliability-and-observability.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`

Important decisions from the remaining v3 docs:

- Lead conversation and handoff: inbound WhatsApp should store the event, update the lead/conversation, queue Priya, send a reply through app-owned outbound logic, and let app-owned policy decide durable lead state, follow-up, handoff, call, booking, and routing.
- WhatsApp agent contract: Priya is one WhatsApp conversation agent with bounded live tools. She replies, extracts facts, gives advisory status/score signals, requests handoff/image where needed, and finalizes through the app-bound JSON contract.
- Unified memory: memory is not one thing. Prompt memory, durable lead memory, messages, timeline, bookings, calls, and traces have different jobs. Priya receives compact read-only session memory keyed by workspace plus phone digest.
- AI calling: Vapi and Bolna should feed one provider-neutral call outcome policy. Voice output should become observations first; the app decides durable lead state and booking state.
- Bookings and calendar: bookings must become operational records with ownership, status, reschedule/cancel/complete/no-show behavior, timeline events, and calendar-sync visibility.
- Consultant routing and performance: current routing is simple least-loaded active assignment. Production needs capacity, handoff claim/accept/resolution, assignment reason, SLA, and consultant performance metrics.
- Knowledge and assets: current knowledge is raw text/CSV/TXT keyword search and assets are workspace-owned images. Production needs content operations, traceability, source attribution, search tests, asset usage, and disable/delete behavior before advanced search work.
- Reliability and observability: the app already has a serious database queue, leases, retries, dead letters, provider-event dedupe, Inngest, cron, and traces. The broken part is split dispatch ownership and weak operator recovery.
- Build cutover: do not restart blindly. Keep the real production primitives, clean dashboard truth first, then cut old WhatsApp agent language, unify Priya contract, define app-owned post-turn decisions, productize memory, choose one worker path, and then handle calling, bookings, routing, knowledge/assets, and cleanup.

Recommended next implementation slice:

- Phase 1 from `docs/v3-production-architecture/12-build-cutover-plan.md`: dashboard truth cleanup for Priya, Prompt Preview, Settings AI labels, and Architecture wording.
- No runtime refactor should start until the user accepts that phase.

## Phase 1 Dashboard Truth Cleanup

Implemented on 2026-05-27.

What changed:

- Dashboard-facing WhatsApp agent language now describes direct Priya live tools instead of the older broad WhatsApp tool-agent contract.
- Prompt Preview now exposes the two Priya prompt layers: workspace-editable business guidance and read-only app-bound tool/finalizer instructions.
- Settings > AI now presents Priya provider configuration, workspace-editable Priya guidance, and a read-only app-bound Priya layer.
- Settings architecture wording now separates Priya-visible tools from app-owned workflow policy.
- AI trace/activity labels now mark old WhatsApp tool names as legacy and use current Priya tool names for the active path.
- A shared prompt helper now keeps runtime Priya live-tool instructions and Prompt Preview aligned.
- Added focused tests for the dashboard truth cleanup.

Files changed:

- `src/lib/ai/priya-live-tool-prompt.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/agent-transparency.ts`
- `src/app/(dashboard)/dashboard/agents/page.tsx`
- `src/app/api/prompt-preview/route.ts`
- `src/app/(dashboard)/dashboard/prompt-preview/page.tsx`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/components/settings/agent-architecture-panel.tsx`
- `src/app/api/dashboard/activity/route.ts`
- `test/dashboard-truth-cleanup.test.cjs`
- `test/ai-runtime-test-button.test.cjs`

Validation:

- `node --test test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `git diff --check` passed for the Phase 1 changed code files with line-ending warnings only.

Historical next move at that time:

- Review the updated dashboard surfaces in browser if visual confirmation is needed.
- Then start Phase 2 from `docs/v3-production-architecture/12-build-cutover-plan.md`: remove or clearly quarantine remaining legacy WhatsApp agent surfaces outside the normal runtime and continue aligning the code to the Priya/app-owned boundary.

## Phase 2 Priya Contract Cleanup

Implemented on 2026-05-27.

What changed:

- Deleted the retired WhatsApp tool-agent source files:
  - `src/lib/ai/chat-agent-tools.ts`
  - `src/lib/ai/compose-agent-prompt.ts`
- `finalizePriyaWhatsAppTurn` now returns the simplified Priya contract directly instead of returning the older `QualificationResult` shape.
- `src/lib/services/whatsapp-agent.ts` now adapts Priya output into `QualificationResult` only at the downstream boundary needed by existing lead persistence, reply send, routing, and fast-path helpers.
- `src/lib/ai/chat-agent.ts` no longer creates fake old-tool success by internally calling `replyToLead` and `finalizeConversationTurn`.
- `src/lib/ai/runtime-validation.ts` now tests the production dry run against `PriyaWhatsAppAgentOutput`.
- Prompt and test wording now use the active Priya tool contract: `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, `requestHumanHandoff`, and `finalizePriyaWhatsAppTurn`.

What this means:

- The active WhatsApp model-backed path has one Priya finalizer contract.
- Old broad WhatsApp tool-agent code is no longer left beside the new path as a fallback.
- The app still uses the existing downstream qualification pipeline until Phase 3 replaces scattered post-Priya decisions with one app-owned decision step.

Validation:

- `node --test test/agent-identity-prompt.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-fast-path.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `git diff --check` passed with line-ending warnings only.

Historical next move at that time:

- Phase 3 is now implemented. Do not return to the old WhatsApp auto-booking repair model.

## Phase 3 App-Owned Post-Turn Decision Layer

Implemented on 2026-05-27.

What changed:

- Added `src/lib/services/whatsapp-post-turn-decision.ts` as the single app-owned decision step after Priya finalizes a WhatsApp turn.
- `src/lib/services/whatsapp-agent.ts` now asks the decision layer to normalize durable lead status, durable score, handoff state, booking intent policy handoff, routing/follow-up/call consideration, CRM sync trigger, automation state, timeline, and trace diagnostics.
- Removed the hidden WhatsApp auto-booking repair path that created synthetic `bookCustomerAppointment` tool records after Priya.
- Removed the old scattered WhatsApp lead update helper and the old post-reply automation mapper from the active WhatsApp runtime.

What this means:

- Priya remains the conversation agent: reply, collected facts, summary, advisory status/score, confidence, and bounded tools.
- The app now owns the operational result after Priya: database status, score, handoff, booking policy handoff, routing, follow-up, AI call consideration, CRM, and automation state.
- A lead can move to `BOOKED` from this path only when a future confirmed booking already exists. Booking intent alone becomes `BOOKING_POLICY_PENDING` for app-owned routing/booking policy, not a synthetic booking.

Validation:

- `node --test test/agent-identity-prompt.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-fast-path.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

Historical next move at that time:

- This was superseded by the later production cuts for voice booked finality and call-result dispatch.

## Voice Outcome And Dispatch Production Cut

Implemented on 2026-05-27.

What changed:

- Added a shared voice outcome policy so `BOOKED` requires an actual future confirmed booking record.
- Changed `finalizeAiCallOutcome` so provider booking claims without a booking record become interested/active, not booked.
- Rewrote the Vapi lead-status route so it uses the shared AI-calling operation instead of a separate writer.
- Removed booked from provider-facing `updateLeadStatus` schemas and dashboard guidance.
- Tightened Vapi/Bolna provider callback processors so booking failure does not leave final booked state behind.
- Added immediate dispatch for Vapi/Bolna call-result jobs after webhook enqueue.

What this means:

- Voice agents can ask for booking or report a booked outcome, but the app decides whether booked is real.
- Vapi/Bolna call-result latency should no longer depend only on scheduled sweep when worker dispatch is configured.

Validation:

- `node --test test/ai-calling-contract.test.cjs test/ai-call-webhook-dispatch.test.cjs` passed.
- `npm test` passed after fixing the time-drifted future-booking guard test date.
- `npx tsc --noEmit --pretty false` passed.

Current work rule:

- Continue as one production-readiness queue. Do not frame the remaining work as "next phase" to the user.

## Unified Memory Operator View

Completed for the Phase 4 dashboard scope on 2026-05-27.

What changed:

- Added one dashboard memory read model that wraps the existing interaction memory loader.
- Lead Detail and Conversation Detail now receive `memoryView`.
- Lead Detail shows Priya memory as an operator surface.
- Conversation Detail shows a compact handoff-oriented memory panel beside the thread.
- AI Trace Detail now has a first-class "Memory Used By Priya" section using the compact memory diagnostics already stored during a turn.
- Lead Detail and Conversation Detail now provide operator rebuild actions for light and full memory refresh.
- Memory rebuild attempts write audit logs and lead timeline events.
- Background memory refresh failures now write timeline failure events.
- Control Room shows memory missing, stale, and failure counters plus a link to the latest failed lead.

What this means:

- Memory is now inspectable without changing who owns memory.
- Memory is now recoverable from the dashboard for one lead.
- Priya still reads compact memory and cannot write durable memory directly.
- The app still writes durable memory after meaningful events through existing memory refresh paths.
- The session key shown to operators is the hashed workspace-plus-phone key, not the raw phone number.

Current rule added by the user:

- When a phase or production path is touched, complete that scoped path to production-grade before moving on. Do not leave a touched feature half-wired.
- When a risk is visible inside the current phase or production path, correct it in the same slice instead of only documenting it.

## Phase 5 Worker Dispatch Cutover

Completed for dispatch ownership on 2026-05-27.

What changed:

- Inngest is now the default primary automation dispatch path.
- Cron-primary mode now requires `AUTOMATION_DISPATCH_PROVIDER=cron`.
- WhatsApp, Vapi, Bolna, and due deterministic routing jobs use `src/lib/automation/dispatch.ts` after creating a durable database job.
- Future `runAt` jobs are not immediately dispatched, so scheduled follow-ups and AI calls wait until due.
- Dispatch attempts and worker processing runs are recorded on automation job payload metadata.
- Dashboard and automation health APIs expose worker mode, readiness, last dispatch, last worker run, and last recovery sweep when recent job metadata exists.

What this means:

- Urgent jobs no longer have route-specific worker ownership.
- Database jobs remain the source of truth.
- Cron POST remains fallback/recovery, not the hidden default.
- The remaining reliability work is operator actionability: retry/cancel dead letters, provider-event replay, empty-sweep heartbeat proof, and per-lead incident view.

## Phase 6 Reliability Control Room

Completed for operator actionability on 2026-05-27.

What changed:

- Added an admin-only recovery read model for queue state by job type, oldest due pending jobs, dead letters, provider events, worker timestamps, and reply P95.
- Added Control Room recovery actions for retrying failed/dead-letter jobs, cancelling safe queued/failed/dead-letter jobs, and replaying provider events.
- Retry reuses the existing deduped automation job and dispatches through the shared worker boundary.
- Cancel refuses active leases so it does not race a running worker.
- Provider replay first reuses a linked automation job. If no linked job exists, only Vapi/Bolna can create one static deduped replay job; WhatsApp replay without a linked job is blocked as unsafe.
- Recovery actions write audit records and lead timeline records where a lead is known.

What remains:

- Empty sweep heartbeat proof still needs a durable heartbeat table or equivalent runtime signal.
- Per-lead incident view is still deeper than the Control Room list and remains future work.

## Current Worktree Warning

As of 2026-05-26, several previously tracked root docs and v2 docs are deleted in the working tree, including uppercase `AGENTS.md`, `CHANGELOG.md`, `CONTEXT.md`, `DECISIONS.md`, and `docs/v2/*`.

Do not restore or delete those unless the user explicitly confirms the desired cleanup/reset state.

## Production WhatsApp Latency Repair - 2026-05-28

The live 4-5 minute reply problem was not one single LLM issue.

What was actually broken:

- Production database was missing `OutboundMessage.dedupeKey`, so the new duplicate-send guard failed at runtime.
- Production did not have `AUTOMATION_WORKER_SECRET`, so webhook-created jobs could fail to kick the app worker.
- GitHub scheduled cron secrets were missing, so the recovery cron was failing before it could call the app.
- A real production trace showed the WhatsApp runtime spending too much of the 60-second function window before the Meta send.

What changed:

- Applied the missing production Prisma migration.
- Added/rotated the production worker secret.
- Removed stale Inngest production env keys.
- Set GitHub cron secrets.
- Refactored the WhatsApp reply path so Meta send happens before lead maintenance/routing work.
- Made trace writes best-effort instead of blocking the reply for seconds.
- Added a deterministic fast path for simple day/date questions.

Rule to remember:

- For WhatsApp, the lead-facing reply is the critical path. Anything not required to safely send or dedupe the reply belongs after the send or in a durable follow-up job.

## WhatsApp Post-Reply Maintenance Queue - 2026-05-28

Implemented after the first latency repair showed that delivered replies could still remain inside a leased inbound job while post-reply maintenance kept running.

What changed:

- Added `PROCESS_WHATSAPP_POST_REPLY` as a durable automation job.
- Moved post-turn lead decision, automation-state update, deterministic routing, routing recovery, memory refresh, and final trace success into `src/lib/services/whatsapp-post-reply-maintenance.ts`.
- Cut the old inline post-reply maintenance block from `src/lib/services/whatsapp-agent.ts`.
- Removed stale WhatsApp fallback timeline helpers and old false fallback flags from the active WhatsApp reply path.
- Fixed dashboard activity naming so WhatsApp jobs are no longer shown as "AI call" work.

Why:

- A WhatsApp reply job should not keep running business maintenance after Meta send.
- If lead maintenance fails, the app should retry that maintenance, not retry the already-delivered WhatsApp reply.
- This matches the user rule: remove the clunky old path instead of patching another timeout onto it.

Validation:

- Local TypeScript, lint, focused WhatsApp/worker tests, full tests, production build, and diff check passed.
- Production Prisma migration for the new enum value was applied.
- Production was redeployed to `wa-followup-saas-bmbj-7v1bpp7fc-mohit2777s-projects.vercel.app` and aliased to `wa-followup-saas-bmbj.vercel.app`.
- `AUTOMATION_WORKER_SECRET` was rotated because the pulled local env file could not be used to verify sensitive values; the production worker probe then authenticated successfully.

## User Operating Preference - 2026-05-28

Rule:

- After code changes, validate, commit, and push to `main` unless the user explicitly says not to push or names another branch.
- Do not leave completed code changes only in the local working tree.
- Documentation-only changes should also be pushed when they record repo memory, runtime decisions, deployment notes, or future operating rules.

## Dashboard Role Clarification - 2026-05-29

User direction:

- Super admin should see everything.
- Workspace admin should see everything consultants see plus all business operations: leads, assets, knowledge base, consultant performance, bookings, inbox, and setup.
- Internal system complexity should not be mixed into the normal agency admin dashboard.

Implemented interpretation:

- `/admin` remains platform/super-admin territory.
- `/dashboard` is now workspace owner/admin operations first.
- Super admin still sees the full `/dashboard` system surface.
- `/consultant` stays the simple consultant workbench.
- Hidden internal dashboard surfaces are also blocked at the backing API layer, not only removed from navigation.

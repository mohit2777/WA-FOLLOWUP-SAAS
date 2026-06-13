# Architectural Decisions

Purpose: timestamp architecture decisions, accepted risks, and implementation changes. Keep this current until the related work is complete.

## 2026-05-29 13:44 IST - YCloud Direct Send Is A WhatsApp Outbound Provider

Decision status:

- Implemented and validated locally.

Decision:

- Add YCloud as an official WhatsApp outbound provider without reintroducing a second chatbot flow.
- Keep `src/lib/whatsapp.ts` as the provider boundary: Meta and YCloud both expose the same outbound client interface to the rest of the app.
- Use YCloud's direct send endpoint, not the queued endpoint: `POST https://api.ycloud.com/v2/whatsapp/messages/sendDirectly`.
- Treat YCloud credentials as provider-specific WhatsApp send configuration: API key plus sender phone.
- Keep Meta-only behavior, such as token renewal, embedded signup metadata discovery, template create/sync, and Meta inbound webhooks, scoped to Meta configs.

Previous state:

- The app had one active WhatsApp provider path: Meta Cloud API.
- Most outbound callers either constructed a Meta WhatsApp client directly or assumed Meta credentials from `WhatsAppConfig`.
- `WhatsAppConfig` required Meta fields even when a workspace wanted a different outbound provider.

New state:

- `WhatsAppConfig` has `provider`, optional Meta fields, `ycloudApiKey`, and `ycloudFromPhone`.
- Provider-aware outbound client creation is used by chatbot replies, manual conversation sends, lead intake sends, sequence sends, cron sequence sends, deterministic lead-routing sends, template sends, and business asset sends.
- Outbound message records capture the actual provider used where the touched path creates the record.
- Settings and Super Admin customer config expose provider selection and YCloud credentials.
- Readiness checks validate the active provider's required send credentials.
- Meta token renewal skips YCloud configs.

Affected areas:

- `src/lib/whatsapp.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20260529123500_add_ycloud_whatsapp_provider/migration.sql`
- `supabase/reset-schema.sql`
- `src/app/api/settings/route.ts`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/lib/admin/customer-config-sections.ts`
- `src/app/(admin)/admin/customers/[id]/page.tsx`
- `src/lib/services/whatsapp-agent.ts`
- `src/app/api/conversations/[id]/route.ts`
- `src/lib/services/sequences.ts`
- `src/app/api/cron/sequences/route.ts`
- `src/lib/services/lead-routing.ts`
- `src/lib/leads/intake.ts`
- `src/lib/whatsapp-templates.ts`
- `src/lib/business-assets.ts`
- `src/lib/settings-readiness.ts`
- `src/lib/whatsapp-token-renewal.ts`
- `src/app/api/integrations/whatsapp/metadata/route.ts`
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/lib/production-schema-repair.ts`
- `test/ycloud-whatsapp-provider.test.cjs`

Remaining gap:

- YCloud inbound webhook intake is not implemented in this slice. `/api/webhooks/whatsapp` still parses Meta webhook payloads. A workspace that wants the complete receive-and-reply loop through YCloud needs a YCloud webhook adapter next.

Validation:

- `node --test test/ycloud-whatsapp-provider.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Production Prisma migration `20260529123500_add_ycloud_whatsapp_provider` was applied.
- Production `npx prisma migrate status` reported the database schema is up to date.

## 2026-05-29 12:22 IST - Admin Overview Uses The Monochrome Admin Surface

Decision status:

- Implemented and validated locally.

Decision:

- Treat `/admin/overview` as part of the black/white admin dashboard surface.
- Remove the old dark/neon page-local visual system instead of keeping it beside the new dashboard shell.
- Keep overview data loading, metric calculations, and links unchanged.

Previous state:

- `src/app/(admin)/admin/overview/overview.module.css` owned a separate dark/neon dashboard look with cyan, amber, rose, and emerald tokens.
- `src/app/(admin)/admin/overview/page.tsx` carried a colored stat tone enum and mapped overview cards/progress/statuses through those colors.
- The admin loading spinner still used a red border.

New state:

- `/admin/overview` uses a black header, white page surface, white cards, black borders, monochrome sparklines/progress bars, and monochrome attention states.
- The colored overview tone enum and tone color helper are removed.
- The admin loading spinner uses black/white styling.
- A source contract test protects this page from returning to the old colored overview skin.

Affected areas:

- `src/app/(admin)/admin/overview/page.tsx`
- `src/app/(admin)/admin/overview/overview.module.css`
- `src/app/(admin)/admin/loading.tsx`
- `test/admin-overview-style.test.cjs`

Risk:

- This is presentation-only. Authenticated browser visual verification was not performed because `/admin/overview` is super-admin guarded in local runs without a session.

Validation:

- Admin overview style contract test passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-29 12:08 IST - Auth Pages Share One Black/White Visual Shell

Decision status:

- Implemented and validated locally.

Decision:

- Use one shared auth presentation shell for workspace login, super-admin login, email verification, and invite acceptance.
- Keep the auth pages visually aligned with the current black/white operating theme: true white page background, black auth card, white text, white primary controls, and subtle black wave-line background decoration.
- Keep authentication/session/API behavior unchanged.

Previous state:

- Workspace and admin login used the global `ops-shell` / `ops-header-panel` surface.
- Verify-email and invite pages used separate `bg-muted/30` light card styling.
- Auth pages did not share one visual owner.

New state:

- `src/components/auth/auth-page-shell.tsx` owns the auth background and wave-line composition.
- Auth cards use shared `auth-card`, `auth-input`, and `auth-button` classes from `src/app/globals.css`.
- Login, admin login, verify-email, and invite acceptance now share the same auth shell.

Affected areas:

- `src/components/auth/auth-page-shell.tsx`
- `src/components/auth/portal-login-card.tsx`
- `src/app/(auth)/verify-email/page.tsx`
- `src/app/(auth)/invite/[token]/page.tsx`
- `src/app/globals.css`
- `test/auth-page-style.test.cjs`

Risk:

- This is presentation-only. If a future auth page is added, it should use `AuthPageShell` instead of creating another local background/card system.

Validation:

- Auth style contract test passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.
- Local production render checked `/` and `/admin`; Playwright screenshots checked desktop and mobile login layouts.

## 2026-05-29 13:05 IST - Bolna AI Calling Contract Uses Provider-Native Tool Names

Decision status:

- Implemented and validated locally.

Decision:

- Keep the app-owned AI calling state machine and shared tool endpoints.
- Configure Bolna with provider-native snake_case custom-function names because Bolna documentation recommends snake_case function identifiers and Python-style parameter format specifiers.
- Keep Vapi camelCase tool names because the existing Vapi assistant/tool path and tests are already built around those names.
- Keep Vapi compatibility routes and `START_VAPI_CALL` job compatibility because Vapi is still a supported provider, not obsolete code.

Previous state:

- Bolna custom-function templates used camelCase function names.
- The prompt contract injected into Bolna calls also referenced camelCase tools.
- Bolna webhook ID parsing accepted string IDs only.

New state:

- Bolna generated tools use `lookup_interaction_memory`, `lookup_knowledge_base`, `book_customer_appointment`, `request_human_handoff`, `update_lead_status`, and `finalize_ai_call_outcome`.
- Bolna prompt injection uses the same snake_case names.
- Bolna tool config includes `key: custom_task`, `api_token`, JSON headers, and integer/float format placeholders where required.
- Bolna webhook/event parsing accepts numeric and string execution IDs.

Affected areas:

- `src/lib/ai-calling.ts`
- `src/lib/services/vapi-calls.ts`
- `src/lib/bolna-events.ts`
- `src/app/api/webhooks/bolna/route.ts`
- `src/components/settings/ai-calling-settings-panel.tsx`
- AI calling contract and webhook dispatch tests.

Risk:

- Existing Bolna agents manually configured with old camelCase function names should be updated in Bolna to the new snake_case names shown in Settings. The endpoint URLs did not change.

Validation:

- Focused contract/routing/webhook tests passed.
- TypeScript passed.
- Lint passed.
- Full test suite passed.
- Production build passed.
- Diff whitespace check passed.

## 2026-05-29 11:25 IST - Role Dashboard Split And Monochrome Operating Theme

Decision status:

- Implemented and validated locally.

Decision:

- Separate dashboards by real operator role instead of keeping mixed admin, consultant, and test surfaces under the workspace dashboard.
- Keep platform/super-admin operations under `/admin`.
- Keep workspace owner/admin operations under `/dashboard`.
- Move linked consultant operations to `/consultant`.
- Remove the old workspace dashboard pages `/dashboard/admin`, `/dashboard/test`, and `/dashboard/consultant` from active source.
- Use a black/white dashboard shell: black navigation, white work surface, monochrome status/handoff treatment.

Previous state:

- `/dashboard` mixed workspace admin work, consultant workbench access, super-admin/test links, and simulator access in the same shell.
- `/dashboard/consultant` contained the consultant workbench code.
- `/dashboard/admin` and `/dashboard/test` existed as old mixed-role dashboard pages.

New state:

- `/admin` owns super-admin surfaces.
- `/dashboard` owns workspace owner/admin surfaces.
- `/consultant` owns consultant workbench and consultant lead detail.
- Workspace members are redirected from `/dashboard` to `/consultant`.
- Consultant lead detail scopes records by workspace plus linked consultant, allowing assigned leads and unassigned human handoffs only.

Affected areas:

- `src/app/(admin)/admin/AdminShell.tsx`
- `src/app/(dashboard)/layout.tsx`
- `src/components/dashboard/dashboard-shell.tsx`
- `src/app/(consultant)/consultant/*`
- `src/components/consultant/*`
- `src/app/globals.css`
- Cleanup, consultant, and booking contract tests.

Risk:

- Bookmarks to removed old workspace pages now 404 instead of redirecting. This is intentional because the user's rule is to cut obsolete dashboards rather than keep old routes beside the new structure.
- Consultant login access still depends on real users being linked to consultant profiles; seeded hypothetical consultants are routing records only.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- Focused dashboard/consultant/booking tests passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-29 10:45 IST - Thinkbig Hypothetical Consultant Profiles

Decision status:

- Production data load completed and verified.

Decision:

- Add active hypothetical consultant profiles directly to the existing `Consultant` table for workspace `Thinkbig`.
- Use the existing consultant routing model instead of creating a separate demo-consultant system.
- Mark all rows with metadata source `hypothetical_seed` so they can be found, reviewed, or replaced later.

Previous state:

- Workspace `Thinkbig` had zero consultants.
- Automatic consultant routing had no active consultant target for new eligible leads.

New state:

- Five active consultant profiles exist: Aisha Rao, Rohan Mehta, Priyanka Nair, Arjun Varma, and Sana Khan.
- Each profile has title, phone, email, bio, sort order, capacity metadata, working-hour note, languages, and specialization metadata.
- The profiles are not linked to `User` accounts.

Affected areas:

- Production database table: `Consultant`.
- Production database table: `AuditLog`.
- Dashboard Consultants page, Lead Detail consultant assignment dropdown, booking owner selection, routing fairness, and least-loaded automatic assignment can now see these consultants.
- No source code, WhatsApp messages, jobs, leads, bookings, prompts, or provider configuration changed.

Risk:

- Because the profiles are active, automatic routing can assign real leads to hypothetical consultants.
- Since the profiles are not linked to `User` accounts, they do not create real consultant login access or personal Consultant Desk ownership yet.

Validation:

- Verified zero consultants existed before the load.
- Verified five active consultants after the load.
- Verified every seeded consultant had zero assigned leads and zero bookings at insert time.

## 2026-05-29 09:15 IST - ThinkBig Website Knowledge And Asset Data Load

Decision status:

- Production data load completed and verified.

Decision:

- Load ThinkBig's public website project data into the existing workspace-owned knowledge and asset systems instead of adding a new scraper/runtime path.
- Store project details as raw text knowledge documents so existing Priya `lookupKnowledge` can retrieve them.
- Store project images as normal `BusinessAsset` rows with external public URLs so existing Priya `requestImageSend` can validate and send them.
- Tag imported assets with `source:thinkbigpropmgmt.in` so the load can be reversed or refreshed cleanly later.

Previous state:

- Workspace `Thinkbig` had no business assets and no knowledge bases.
- Priya could not safely answer detailed project questions or send project images from validated workspace assets.

New state:

- Knowledge base `ThinkBig Website Projects` exists in production.
- 22 project documents are ready.
- 147 document chunks are searchable.
- 294 distinct image assets are active and tagged `source:thinkbigpropmgmt.in`.

Affected areas:

- Production database tables: `KnowledgeBase`, `KnowledgeDocument`, `DocumentChunk`, and `BusinessAsset`.
- No source code, lead state, conversations, jobs, prompts, bookings, worker configuration, or WhatsApp runtime logic changed.

Risk:

- The imported prices, possession dates, and descriptions are only as current as the public website bundle.
- Exact availability, active offers, final price, and booking confirmation still require human/app verification.
- Assets are external public URLs hosted by the source website; if that website changes or removes an image, the asset can stop rendering.

Validation:

- Extracted 22 project records from `https://thinkbigpropmgmt.in/`.
- Verified 294 image URLs responded as images before load.
- Verified production database after duplicate cleanup: 22 documents, 147 chunks, 294 distinct imported assets.

## 2026-05-29 08:05 IST - WhatsApp Reply Latency And Image Tool Leak Cleanup

Decision status:

- Implemented locally; validation passed. Deployment follows push.

Evidence:

- Live WhatsApp replies now arrive, but production traces show the user-facing path is still too slow: recent replies reached Meta roughly 25 seconds after job creation, while full trace completion was around one minute because post-reply maintenance completed later.
- The queue/worker path is not the current blocker. Dispatch completed quickly and latest inbound jobs succeeded.
- Trace latency showed `whatsapp_reply_send` taking roughly 10-14 seconds. Source inspection showed outbound completion refreshed lead memory in the critical path even though `PROCESS_WHATSAPP_POST_REPLY` refreshes memory after the reply.
- A live "show me images" turn replied with `[requestImageSend(...)]` text instead of using the real image tool because plural visual terms were not detected.

Decision:

- Keep post-reply memory refresh owned by `PROCESS_WHATSAPP_POST_REPLY`; chatbot outbound send/completion must not also refresh memory on the reply-critical path.
- Treat leaked Priya/app tool syntax as unsafe lead-facing text and replace it before Meta send.
- Route plural visual terms such as images, photos, brochures, floor plans, and layouts into the existing `requestImageSend` live-tool path.

Affected path:

- `src/lib/services/whatsapp-agent.ts`
- `src/lib/business-assets.ts`
- `test/whatsapp-agent-production-contract.test.cjs`

Risk:

- Conversation message persistence still happens after Meta send inside the reply function. If it remains slow in the next live trace, split that persistence from the provider-send span next.
- Real image delivery still depends on workspace asset configuration and the app's validated asset catalog.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

## 2026-05-28 21:30 IST - WhatsApp Critical Path Slimming

Decision status:

- Implemented, locally validated, pushed to `main`, deployed to Vercel production, and deployed to the Linux backend.

Update:

- 2026-05-28 22:00 IST: live WhatsApp evidence showed a plain `Hello` turn reached the Linux worker, but NVIDIA timed out on a forced finalizer-only tool call. The fix is to remove the finalizer-only tool call from normal no-tool turns. Priya now uses JSON-only chat completion for no-tool turns, while memory, knowledge, image, and handoff turns still expose a compact n8n-style tool menu for Priya to decide whether to call.
- 2026-05-28 22:10 IST: cleanup removed the leftover no-tool finalizer catalog from trace/prompt preparation. No-tool turns now present as JSON-only mode end to end; live-tool mode exists only when an operational tool is actually available.

Decision:

- Keep one normal WhatsApp model path: direct Priya live tools plus finalizer.
- Stop loading rich interaction memory and knowledge search before Priya on every inbound WhatsApp reply.
- Load only the recent conversation window needed for the turn, then let Priya call a bounded tool only when the latest message actually needs it.
- Always expose the finalizer, but expose lead memory lookup, knowledge lookup, image request, and human handoff tools only for matching turn intent and workspace permissions.
- When only the finalizer is available, force the model to finalize directly with a smaller tool-round budget.
- Revised after live evidence: when no operational tool is needed, do not call the tool-agent runtime at all. Ask Priya for the same app-bound JSON through normal chat completion. Use live tools only when there is at least one operational tool available.

Affected path:

- `src/lib/ai/context.ts` now accepts a bounded recent-message limit.
- `src/lib/ai/priya-live-tool-prompt.ts` now describes only the tools available for the current turn.
- `src/lib/services/priya-whatsapp-tools.ts` filters the live tool catalog at creation time and keeps finalization always available.
- `src/lib/services/whatsapp-agent.ts` no longer prefetches knowledge or rich interaction memory in the normal reply context. It selects the Priya tool catalog per turn.
- `test/whatsapp-agent-production-contract.test.cjs` locks the fast context and dynamic tool-catalog contract.

Risk:

- A vague business question that lacks business terms may not get the knowledge tool on that exact turn; Priya must answer from the loaded lead/conversation context and ask a clarifying question.
- The Meta send stage can still be slow independently of Priya; this decision reduces pre-model and model-tool latency, but does not yet split the WhatsApp send span into claim, provider send, and persistence timings.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/app-worker-automation-functions.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Vercel production deployment `wa-followup-saas-bmbj-3mpd3c6z2-mohit2777s-projects.vercel.app` is `Ready`.
- Linux backend rebuilt and restarted `wa-followup-saas-web` and `wa-followup-saas-worker`; n8n containers stayed running.
- Linux worker logs show clean idle automation cycles with `leased: 0` and `processed: 0`.

## 2026-05-28 20:15 IST - Linux Automation Backend

Decision status:

- Implemented and deployed on the Linux server.

Decision:

- Keep n8n untouched on the existing Linux server.
- Add the WhatsApp automation backend as an isolated Docker Compose project with its own network, containers, and localhost-only web bind.
- Run one local Next server container and one automation worker container. The worker calls the local server, not Vercel, so queue processing is not limited by Vercel's serverless timeout.
- Add `AUTOMATION_EXTERNAL_WORKER_ENABLED=true` so Vercel webhook/API code stores jobs but does not race the Linux worker by self-dispatching to `/api/automation/worker`.

Affected path:

- `src/lib/automation/queue-kick.ts` skips self-HTTP worker kicks when external worker mode is active.
- `src/lib/automation/whatsapp-queue-policy.ts` owns the external-worker flag.
- `scripts/automation-worker.mjs` polls the local Linux app server.
- `docker-compose.linux-worker.yml` runs the local app server plus worker without binding public ports.
- `Dockerfile.linux-worker` installs OpenSSL in both build and runtime stages for Prisma.
- Server `139.59.21.44` uses `/swapfile-wa-followup` for build headroom while n8n stays running.

Risk:

- If the Linux worker is down while Vercel external-worker mode is enabled, jobs will wait for GitHub cron or manual recovery instead of immediate Vercel worker dispatch.
- The Linux worker depends on production env parity, especially database, Supabase, WhatsApp, AI, and cron secrets.
- Idle queue checks currently take about two seconds because the cron path still performs database recovery and lease scans on each poll.

Validation:

- Docker Compose config resolves with Vercel runtime markers disabled for Linux containers.
- `node --test test/whatsapp-queue-policy.test.cjs test/worker-dispatch-cutover.test.cjs test/app-worker-automation-functions.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Linux Docker build completed on server `139.59.21.44`.
- `wa-followup-saas-web` is healthy on `127.0.0.1:3200`.
- `wa-followup-saas-worker` starts with `requestTimeoutMs: 180000`.
- Linux web logs show `cron.automation.post.success` idle cycles from `source: "automation_worker"`.
- n8n containers remained running throughout deployment.

## 2026-05-28 19:10 IST - Serverless Worker Chain Budget

Decision status:

- Implemented and locally validated; production deploy follows this entry.

Decision:

- A deferred Vercel worker invocation must not drain additional same-lead jobs after finishing the exact job it was asked to process.
- A deferred due-batch worker invocation must cap its lease count to the configured concurrency and avoid same-lead drain chaining.
- WhatsApp post-reply maintenance gets its own exact deferred worker kick after the reply job enqueues it, instead of being silently pulled into the same invocation by lead drain.

Evidence:

- Production logs after the deferred worker fix showed lead-facing replies and post-reply maintenance completed, but the `/api/automation/worker` invocation still hit Vercel's 60-second timeout because it processed one post-reply maintenance job and then drained another same-lead maintenance job in the same request.
- Database state showed the lead-facing inbound jobs had succeeded and traces had completed, but the second drained post-reply job could remain leased until the next recovery sweep even though its business logic had logged success.

Previous state:

- `/api/automation/worker` used `drainLeadQueue: true` for exact job processing.
- `processDueAutomationJobsBatch` always used the runner default, which also drained same-lead jobs.
- Post-reply maintenance relied on drain or cron recovery instead of explicitly requesting its own worker invocation.

New state:

- Deferred `/api/automation/worker` runs pass `drainLeadQueue: false`.
- Deferred due-batch runs cap the request limit to worker concurrency.
- `processDueAutomationJobsBatch` accepts an explicit `drainLeadQueue` option.
- `enqueueWhatsAppPostReplyMaintenanceJob` requests a separate exact deferred worker kick for the maintenance job.
- `src/middleware.ts` returns `410` for the removed `/api/inngest` endpoint before auth/root routing so stale external traffic cannot create misleading app activity.

Risk:

- Post-reply maintenance may wait for cron recovery if the exact kick fails, but it no longer risks blocking or timing out the lead-facing worker chain.
- Non-deferred worker calls retain the existing drain behavior for local/standalone worker use.

Validation:

- `node --test test/app-worker-automation-functions.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs` passed.
- `node --test test/final-cleanup-review.test.cjs` passed after the `/api/inngest` tombstone.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-28 18:38 IST - WhatsApp Worker Budget Repair

Decision status:

- Implemented and locally validated; production deploy follows this entry.

Decision:

- Keep the deferred app-worker dispatch, but stop spending the worker's reply budget on a second rich interaction-memory rebuild for short WhatsApp turns.
- Keep compact durable Priya memory in the prompt for short turns; load heavier interaction memory only when the inbound message needs richer context.
- Disable OpenAI-compatible SDK retries for tool-agent calls so NVIDIA, OpenAI, Groq, OpenRouter, and GitHub Models obey the app's explicit provider timeout instead of multiplying it through SDK retries.
- Guard lead-facing booking-confirmation wording before Meta send: Priya cannot tell the lead a call/site visit is booked unless the app has a future confirmed booking record.

Evidence:

- Production logs after the deferred worker deploy showed the webhook was no longer the blocker, but `/api/automation/worker` still timed out.
- The worker spent roughly 36 seconds on database/context preparation before the NVIDIA model call.
- The OpenAI-compatible SDK started the NVIDIA request with an 8-second app timeout, but SDK retries could stretch the provider wait close to the remaining serverless budget.
- The recovered production reply showed Priya could claim a call was booked from conversation context even when the app had not confirmed a booking.

Previous state:

- Short messages could first load light context and then rebuild rich interaction memory before Priya if no deterministic reply was chosen.
- OpenAI-compatible tool-agent clients used the SDK retry default, so a single provider round could consume multiple timeout windows.

New state:

- `src/lib/services/whatsapp-agent.ts` no longer runs `build_context.rich_rebuild` for short WhatsApp turns.
- `src/lib/ai/chat-agent.ts` creates OpenAI-compatible clients with `maxRetries: 0`.
- `src/lib/services/whatsapp-agent.ts` blocks unsupported booking-confirmation wording unless `Booking.status = CONFIRMED` and the booking is in the future.
- `test/whatsapp-agent-production-contract.test.cjs` asserts the short-turn rich rebuild and unsupported booking claim do not return.

Risk:

- Very short ambiguous messages rely on durable lead memory, recent chat history, and compact Priya memory rather than the heavier interaction-memory read. Explicit memory questions and richer/actionable messages still load interaction memory.
- A provider can still fail or timeout, but that failure now returns to the durable job path faster instead of waiting until Vercel kills the function.
- The booking-claim guard is deterministic lead-facing text, but it is a narrow safety correction for false finality rather than a broad chatbot reply shortcut.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs test/app-worker-automation-functions.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-28 18:35 IST - WhatsApp Deferred Worker Timeout Repair

Decision status:

- Implemented and locally validated; production deploy/recovery verification follows the push.

Decision:

- Do not run Priya directly inside the WhatsApp webhook's `after()` callback.
- Use the webhook `after()` callback only to request a separate `/api/automation/worker` invocation.
- Let `/api/automation/worker` accept quickly with `deferProcessing: true`, then run the exact job IDs in that worker invocation's own after-response callback.
- Restore read receipts after durable inbound acceptance, not before storage and not after reply-only.
- Keep typing disabled until a deliberate typing policy is designed.
- Change sequence cron recovery so it requests deferred app-worker processing instead of synchronously processing due automation jobs inside the cron route.

Evidence:

- Production logs showed Meta webhook stored and queued the message, then leased the job in `whatsapp_after_response_worker`.
- The same `/api/webhooks/whatsapp` function then timed out at 60 seconds before Priya sent an outbound reply.
- Database showed the affected inbound job still `LEASED`, trace still `RUNNING`, and no outbound reply record.
- GitHub scheduled cron was failing with HTTP `504`, so expired leases were not being recovered quickly.

Previous state:

- `src/lib/automation/after-response-dispatch.ts` called `processAutomationJobsByIds` directly from the webhook after-response callback.
- The lead-facing Priya turn still shared the webhook function's elapsed time.
- The sequence cron GET route did sequence work and then processed due automation jobs inline.

New state:

- `src/app/api/webhooks/whatsapp/route.ts` marks accepted inbound messages read after storage, queues the job, then schedules a deferred app-worker request.
- `src/app/api/automation/worker/route.ts` supports `deferProcessing` and starts exact job processing after its own fast `202` response.
- `src/lib/automation/queue-kick.ts` can request deferred worker processing.
- `src/lib/automation/dispatch.ts` records after-response dispatch while updating metadata if the deferred worker request fails.
- `src/app/api/cron/sequences/route.ts` requests deferred worker recovery rather than running automation inline.
- The obsolete direct after-response runner file is removed.

Risk:

- A single Priya job can still time out if context loading plus provider/tool execution exceeds the worker function budget. The current fix gives it a fresh budget and keeps recovery paths active.
- A real external queue/worker remains the stronger long-term architecture for high sustained WhatsApp volume, but this change removes the proven webhook-timeout failure without introducing a second messaging stack.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs test/app-worker-automation-functions.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-28 16:32 IST - WhatsApp After-Response Worker Dispatch And Hardcoded Reply Removal

Decision status:

- Superseded by the 18:35 deferred-worker repair. The hardcoded reply removal remains; direct Priya execution inside the webhook after-response callback was replaced.

Decision:

- Remove the app-owned deterministic provider recovery reply that was introduced in the previous WhatsApp repair.
- Remove broad hardcoded fast replies for repeated greetings, identity questions, broad availability questions, and short property-intent messages.
- Keep Priya as the owner of normal lead-facing wording.
- Historical decision: replace WhatsApp webhook self-HTTP worker kick with Next after-response scheduling for exact queued WhatsApp AI jobs. Superseded at 18:35 because direct execution inside the webhook after-response callback still shared the webhook timeout budget.
- Keep `/api/automation/worker` and `queue-kick.ts` for secured cron/recovery/admin dispatch and non-WhatsApp webhook dispatch paths.

Previous state:

- The previous slice correctly removed premature read/typing and separated post-reply maintenance, but it also added app-written fallback replies without explicit user approval.
- WhatsApp webhook dispatch still depended on a short HTTP request back into the same app worker endpoint. If that request timed out or was aborted, the queued job could wait for cron/recovery, causing multi-minute latency.

New state:

- `src/lib/services/whatsapp-agent.ts` throws on Priya live-tool/provider failure after recording trace progress; it does not synthesize a WhatsApp reply.
- `src/lib/services/whatsapp-agent.ts` no longer contains broad identity/availability/repeated-greeting/property-intent hardcoded fast replies.
- Superseded at 18:35: `src/app/api/webhooks/whatsapp/route.ts` now uses `after()` only to request a separate deferred worker invocation.
- Superseded at 18:35: `src/lib/automation/after-response-dispatch.ts` has been removed.
- `src/lib/automation/dispatch.ts` now supports two dispatch transports: `http_worker` and `after_response`.

Affected areas:

- WhatsApp Meta webhook intake.
- Automation dispatch metadata and dashboard worker-status timestamps.
- WhatsApp Priya live-tool failure behavior.
- WhatsApp post-reply maintenance payload/trace diagnostics.
- WhatsApp production queue and contract tests.
- Repo memory files and agent operating rules.

Risk:

- After-response work still runs within the hosting platform's function budget. If Priya/provider exceeds that budget, the durable job still retries or dead-letters; it no longer silently sends a generic reply.
- High sustained WhatsApp volume may still need a dedicated external worker/queue, but this correction removes the immediate self-HTTP timeout failure mode without adding a new dependency.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check` passed.

## 2026-05-28 15:49 IST - WhatsApp No-Reply And Premature Typing Repair

Decision status:

- Partially superseded by the 16:32 correction. The no-read/no-typing, durable queue success boundary, provider timeout, and post-reply isolation remain. The broad deterministic reply shortcuts and provider recovery reply were removed.

Decision:

- Remove webhook-owned read receipts and typing indicators from inbound WhatsApp intake.
- Keep read marking in the reply worker after the app has sent the outbound WhatsApp response.
- Treat durable job creation as the webhook success boundary. If the immediate app-worker kick times out or fails to confirm, record diagnostics but still return `200` to Meta so provider retries do not duplicate the inbound event.
- Shorten worker-kick waiting so webhook routes do not sit behind long worker execution.
- Superseded at 16:32: deterministic fast replies for repeated greetings, simple identity questions, broad availability questions, short property-intent messages, and app-owned provider recovery replies are no longer active.

Previous state:

- The webhook called Meta with `status: read` and `typing_indicator` before the message was stored and before Priya produced a reply.
- A worker kick timeout after durable queueing could make the webhook return `503`, causing Meta retry pressure even though a job already existed.
- Simple repeated greetings and short property requests could still rebuild richer context and enter the model path.
- Priya provider/tool failure left the job retrying or dead-lettering without a lead-facing reply.

New state:

- `src/app/api/webhooks/whatsapp/route.ts` stores the inbound event, creates the durable job, and does not show read/typing from the webhook.
- `src/app/api/webhooks/whatsapp/route.ts` records queue-kick diagnostics on failure but returns success after durable queueing.
- Historical first version: `src/lib/automation/queue-kick.ts` used a shorter default kick wait and allowed webhook callers to pass a 2-second budget.
- `src/lib/ai/chat-agent.ts` supports per-call provider timeouts.
- Superseded at 16:32: WhatsApp webhook dispatch no longer waits on the queue-kick path; `src/lib/services/whatsapp-agent.ts` no longer contains broad deterministic short-message fast paths or app-owned provider recovery replies; `src/lib/services/whatsapp-post-reply-maintenance.ts` no longer carries the removed recovery flag.

Files changed:

- `src/app/api/webhooks/whatsapp/route.ts`
- `src/lib/automation/queue-kick.ts`
- `src/lib/ai/chat-agent-types.ts`
- `src/lib/ai/chat-agent.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/whatsapp-post-reply-maintenance.ts`
- `test/whatsapp-production-queue-pipeline.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- Memory docs

Runtime impact:

- WhatsApp leads should no longer see blue ticks/typing before the app is ready to send a reply.
- Meta should not retry an already queued inbound message just because the worker kick did not confirm quickly.
- Broad short-message content shortcuts are no longer active.
- Provider slowness is now visible to the queue/trace retry path instead of producing an app-written reply.

Risk:

- The first-version recovery reply is removed. Priya/provider failure now fails the job visibly for retry/dead-letter instead of sending an app-written generic answer.
- A queued job still depends on the app worker or recovery sweep to run. The Control Room remains the recovery surface if dispatch does not confirm.

Validation:

- `node --test test/whatsapp-production-queue-pipeline.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-fast-path.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`
- `npm test`
- `npm run build`
- `git diff --check`

## 2026-05-28 14:31 IST - WhatsApp Post-Reply Maintenance Queue

Decision status:

- Implemented and production migration applied.

Decision:

- Cut post-reply lead maintenance out of `PROCESS_INBOUND_MESSAGE`.
- Add `PROCESS_WHATSAPP_POST_REPLY` as the durable owner for lead state, automation state, deterministic routing, routing recovery, memory refresh, and final trace success after a WhatsApp reply is sent.
- Keep the inbound reply job responsible only for stale-guard, Priya, outbound dedupe, Meta send, local reply persistence, and queueing the maintenance job.
- Do not restore Inngest or create a second reply-sending path.

Previous state:

- `handleIncomingMessage` sent the WhatsApp reply, then still awaited app post-turn decision, automation state, routing, fallback timeline notes, memory refresh scheduling, and trace success.
- When maintenance exceeded the function window, the lead could receive the reply while the original inbound automation job stayed leased/running and later retried.
- Old false fallback flags and fallback timeline helpers remained in the active WhatsApp service even though the old fallback paths had been removed.

New state:

- `src/lib/services/whatsapp-agent.ts` sends and persists the reply, then enqueues `PROCESS_WHATSAPP_POST_REPLY`.
- `src/lib/services/whatsapp-post-reply-maintenance.ts` owns post-turn lead decision, automation state, deterministic routing, routing recovery job creation, light memory refresh, and final trace success.
- `src/lib/automation/process.ts` processes the new job type and records a failed trace breadcrumb if maintenance fails.
- `src/lib/automation/jobs.ts` classifies post-reply dead letters as WhatsApp AI queue failures that do not imply another reply should be sent.
- Dashboard activity labels now distinguish WhatsApp reply work from WhatsApp post-reply maintenance.

Files changed:

- `prisma/schema.prisma`
- `prisma/migrations/20260528193000_add_whatsapp_post_reply_job/migration.sql`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/whatsapp-post-reply-maintenance.ts`
- `src/lib/automation/process.ts`
- `src/lib/automation/jobs.ts`
- `src/app/api/dashboard/activity/route.ts`
- `test/whatsapp-agent-production-contract.test.cjs`
- `test/whatsapp-production-queue-pipeline.test.cjs`

Runtime impact:

- High WhatsApp reliability impact.
- The lead-facing reply path is shorter and no longer owns post-reply business maintenance.
- A maintenance failure retries maintenance only; it does not retry the already-sent WhatsApp reply.
- The app worker may still drain due follow-up jobs for the same lead after the inbound reply job completes, but the inbound reply job can now be marked succeeded before post-reply maintenance runs.

Risk:

- A crash after Meta send but before the post-reply job is enqueued can still require operator recovery. The remaining mitigation is the outbound dedupe guard preventing duplicate reply sends.
- The new enum migration must exist before deployed code can enqueue the new job type.

Validation:

- `npx prisma generate`
- `npx tsc --noEmit --pretty false`
- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs`
- `npm run lint`
- `npm test`
- `npm run build`
- `git diff --check`
- Production Prisma migration `20260528193000_add_whatsapp_post_reply_job` applied successfully.
- Production deployed to `wa-followup-saas-bmbj-7v1bpp7fc-mohit2777s-projects.vercel.app` and promoted to `wa-followup-saas-bmbj.vercel.app`.
- `AUTOMATION_WORKER_SECRET` rotated and authenticated worker probe returned `mode: app_worker`.

## 2026-05-28 10:23 IST - App-Owned Worker Cutover And WhatsApp Reply Idempotency

Decision:

- Remove Inngest from the active runtime instead of keeping it as a parallel dispatch path.
- Use the existing database automation job queue as the workflow execution record and add `/api/automation/worker` as the normal low-latency worker trigger.
- Keep cron for scheduled sequence work and recovery sweep only.
- Claim outbound chatbot replies before calling Meta, using a unique `OutboundMessage.dedupeKey` based on workspace ID plus inbound WhatsApp message ID.

Previous state:

- Immediate automation dispatch selected Inngest first and could fall back to cron.
- Cron POST and Inngest could both process the same queued job after lease expiry or provider retry.
- WhatsApp chatbot sends had no outbound idempotency key. A retried job could call Meta again and send the same Priya reply twice.

New state:

- `dispatch.ts` filters due jobs and kicks `/api/automation/worker` with exact job IDs.
- `queue-kick.ts` calls the app-owned worker endpoint with `AUTOMATION_WORKER_SECRET` or `CRON_SECRET`.
- `runtime-status.ts`, dashboard health, readiness, and tests now report app-worker mode.
- The Inngest route, Inngest library, Inngest tests, and dependency were removed.
- WhatsApp reply send claims the outbound dedupe record before media/text send and skips duplicate dispatches.
- `detectStaleInboundTurn` also skips retried inbound jobs that already have an assistant reply or outbound dedupe claim.

Files changed:

- `src/app/api/automation/worker/route.ts`
- `src/lib/automation/dispatch.ts`
- `src/lib/automation/queue-kick.ts`
- `src/lib/automation/outbound.ts`
- `src/lib/automation/runtime-status.ts`
- `src/lib/automation/whatsapp-queue-policy.ts`
- `src/lib/services/whatsapp-agent.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20260528164500_add_outbound_message_dedupe_key/migration.sql`
- `src/app/api/inngest/route.ts` deleted
- `src/lib/inngest/*` deleted

Risk:

- Production needs the new Prisma migration applied before live WhatsApp testing, otherwise the dedupe column will not exist.
- `AUTOMATION_WORKER_SECRET` should be configured in production. The code can fall back to `CRON_SECRET`, but a dedicated worker secret is cleaner.
- A process crash after claiming an outbound reply but before calling Meta can leave a queued outbound claim. That failure mode blocks duplicate sends; operator recovery can inspect the outbound/job state.

Validation:

- `npx prisma generate`
- `npx tsc --noEmit`
- `npm run lint`
- `npm test`
- `npm run build`
- `git diff --check`

## 2026-05-28 09:12 IST - WhatsApp Agent Trace Progress Before Worker Replacement

Decision:

- Add durable, dashboard-visible WhatsApp agent progress breadcrumbs before removing or replacing Inngest.
- Keep Inngest in place for this slice because deleting the worker dispatch engine before an app-owned FlowRun/FlowStep replacement would reduce reliability.
- Use `AgentTurnTrace.diagnostics.progress` as the immediate diagnostic surface instead of creating a second logging table.

Previous state:

- The app had JSON server logs and final AI trace status, but a live operator could not always see the last completed WhatsApp-agent stage from the dashboard.
- Final trace writes could overwrite earlier diagnostics.
- A stuck turn could require checking Vercel/server logs instead of AI Trace Detail.

New state:

- `recordAgentTurnTraceProgress` appends bounded progress entries to trace diagnostics and stores `lastProgress`.
- Prepared, succeeded, and failed trace writes merge diagnostics so progress is preserved.
- WhatsApp worker processing records queue/worker boundaries.
- WhatsApp Priya runtime records context, runtime, model/tool, reply-send, post-turn, maintenance, and failure boundaries.
- AI Trace Detail shows an Execution Progress section.

Files changed:

- `src/lib/ai/turn-trace.ts`
- `src/lib/automation/process.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/components/ai-traces/trace-detail-client.tsx`
- `test/whatsapp-agent-production-contract.test.cjs`
- `test/whatsapp-production-queue-pipeline.test.cjs`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- Low to medium. WhatsApp AI turns now perform additional best-effort trace updates at key boundaries.
- The trace writes are bounded to one JSON field and fail open: if progress recording fails, the WhatsApp turn continues and logs a warning.

Risk:

- Extra trace writes add database overhead during high-volume messaging.
- The next worker-runtime replacement should either keep these breadcrumbs or promote them into first-class FlowStep records.

Validation:

- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs`
- `npx tsc --noEmit --pretty false`
- `npm run lint`

## 2026-05-28 08:19 IST - Production Migration Apply And Environment Audit

Decision:

- Apply pending production database migrations before the user's manual live testing.
- Use Vercel production environment as the source for production database connection strings.
- Harden the pending Supabase email queue migration before applying it because a public-schema table without RLS is not production-grade.
- Keep Vercel environment changes read-only in this pass; report non-blocking cleanup findings instead of mutating production config values without a separate decision.

Previous state:

- Prisma production database had one pending migration: `20260527223000_knowledge_asset_operations`.
- Supabase CLI migration history had one pending migration: `001_email_queue.sql`.
- `001_email_queue.sql` created `public.email_queue` without RLS and left function execution exposed through PostgreSQL's default `PUBLIC` grant.
- Vercel production env had not been checked in this session.

New state:

- Prisma production database is up to date.
- Supabase migration `001` is applied after hardening.
- Supabase migration `20260528024650_restrict_email_queue_function_execution` is created and applied to revoke the default public function execute grant.
- Vercel production project `wa-followup-saas-bmbj` is Ready, uses Node.js 24.x, contains all `.env.example` keys, and has no secret-looking `NEXT_PUBLIC_*` keys.
- GitHub push was initially blocked until Git and GitHub CLI authentication were restored in this shell.

Files changed:

- `supabase/migrations/001_email_queue.sql`
- `supabase/migrations/20260528024650_restrict_email_queue_function_execution.sql`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- Medium production database impact.
- Knowledge and asset operation columns/indexes are now present in production.
- `public.email_queue` now exists in production but is protected by RLS and privilege revocation for public client roles.
- No app runtime code path was changed in this release operation.

Risk:

- The Supabase CLI is older than the currently advertised version, but `db push`, `migration list`, and the applied migrations succeeded.
- Vercel production still has two non-blocking config cleanup items: empty `AUTOMATION_DISPATCH_PROVIDER` and a true inline fallback flag that production code ignores because inline fallback is disabled under `NODE_ENV=production`.
- GitHub source is not pushed yet because local GitHub/Git tooling is not ready.

Validation:

- `npx prisma migrate deploy` applied `20260527223000_knowledge_asset_operations`.
- `npx prisma migrate status` reports database schema is up to date.
- `supabase db push --db-url <production DIRECT_URL>` applied `001_email_queue.sql`.
- `supabase db push --db-url <production DIRECT_URL>` applied `20260528024650_restrict_email_queue_function_execution.sql`.
- `supabase migration list --db-url <production DIRECT_URL>` shows local and remote histories aligned.
- Production catalog checks confirmed `email_queue` RLS, no public client table privileges, and no public client function execute privileges.
- `npx vercel env ls production`, `npx vercel inspect wa-followup-saas-bmbj.vercel.app`, and `npx vercel project inspect wa-followup-saas-bmbj` passed.

## 2026-05-28 07:53 IST - Safe Dead Code Cleanup

Decision:

- Execute only the dead-code audit's green safe cleanup candidates.
- Do not consolidate duplicate-code findings in this pass because the audit marks them as review-required and canonical ownership is not proven by static scan alone.
- Do not remove review-required calendar and WhatsApp client methods because method usage can be object-shaped, adapter-based, or future provider-facing.

Previous state:

- `docs/dead-code-audit/06-final-removal-report.md` reported 4 unused import findings, 3 unreferenced private symbol findings, and 25 duplicate-code review candidates.
- The cleanup had not yet been executed.

New state:

- The green safe unused imports and private stale symbols are removed.
- The audit report is regenerated and now reports 0 unused imports and 0 green safe deletion candidates.
- Remaining dead-symbol and duplicate-code findings stay in the report as review-required follow-up work.

Files changed:

- `src/app/api/settings/route.ts`
- `src/lib/ai/chat-agent.ts`
- `src/lib/services/sequences.ts`
- `src/lib/test-simulator/full-customer-journey.ts`
- `src/lib/consultants.ts`
- `src/lib/services/whatsapp-agent.ts`
- `docs/dead-code-audit/*`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- Low. Removed unused imports and unreachable private helper code only.
- No WhatsApp runtime contract, consultant routing policy, booking flow, worker dispatch, AI calling state machine, database schema, or dashboard behavior was intentionally changed.

Risk:

- Low for the removed items because targeted source searches found no references.
- Duplicate consolidation remains higher-risk and needs a separate affected-area map before any shared helper extraction or route cleanup.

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

## 2026-05-28 00:00 IST - Read-Only Dead Code Audit Removal Plan

Decision:

- Create a source-derived dead-code/static-analysis removal plan before any cleanup execution.
- Keep every finding as a candidate with risk classification and evidence.
- Do not delete code until the user reviews and approves a cleanup pass.

Previous state:

- The repo had many recent refactors and cleanup phases, but no single current dead-code removal plan for the whole codebase.

New state:

- `docs/dead-code-audit/00-phase-0-repo-index.md` through `docs/dead-code-audit/06-final-removal-report.md` now contain the phase reports.
- `docs/dead-code-audit/artifacts/` contains JSON evidence for file index, dependency graph, symbols, duplicates, conditionals, imports, risk classification, and final report data.
- `.tmp/dead-code-audit.mjs` is the local scanner used to generate the reports.

Files changed:

- `.tmp/dead-code-audit.mjs`
- `docs/dead-code-audit/*`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- None. Documentation and audit artifacts only.

Risk:

- Static analysis can miss dynamic/framework usage, so yellow and red items must not be removed without manual review.
- The audit excludes generated/vendor/runtime output directories and files recorded in the Phase 0 scope note.

Validation:

- `node .tmp/dead-code-audit.mjs` passed.
- `git diff --check -- .tmp/dead-code-audit.mjs docs/dead-code-audit` passed.

## 2026-05-27 22:47 IST - Phases 10-12 Knowledge, Assets, Readiness, And Cleanup

Decision:

- Make `src/lib/services/knowledge.ts` the owner for knowledge operations overview, test search, document update, reprocess, and delete.
- Make `src/lib/business-assets.ts` the owner for business asset list, operations search, update, replace, disable, delete, usage tracking, storage cleanup, and send timeline effects.
- Make `src/lib/settings-readiness.ts` the single read model for workspace production readiness.
- Delete the obsolete `src/lib/services/pipeline.ts` catch-all facade after updating active callers to import real service owners directly.

Previous state:

- Knowledge and asset pages were mostly upload/list surfaces.
- Knowledge search returned snippets but did not expose enough source IDs/no-match visibility for operators.
- Asset sends were recorded as outbound/conversation messages but did not update asset usage or timeline consistently.
- Settings readiness was split across local page cards and did not have one production gate report.
- `src/lib/services/pipeline.ts` re-exported unrelated service owners and kept old architecture hidden behind one import path.

New state:

- Knowledge Base dashboard supports search test, source matches, edit, enable/disable, reprocess, delete, and last matched visibility.
- Priya and voice knowledge tools receive `answerable`, `noMatchPolicy`, `documentId`, `chunkId`, and chunk/source details.
- Assets dashboard supports search test, edit, replacement upload, enable/disable, delete, send count, and last used time.
- Asset sends update `BusinessAsset.lastUsedAt` and write `BUSINESS_ASSET` lead timeline records.
- Settings opens with a Readiness tab backed by one service and API.
- Active source imports `whatsapp-agent`, `booking`, `sequences`, `crm-sync`, and `vapi-calls` directly instead of going through `pipeline.ts`.

Files changed:

- `prisma/schema.prisma`
- `prisma/migrations/20260527223000_knowledge_asset_operations/migration.sql`
- `src/lib/services/knowledge.ts`
- `src/lib/ai/rag.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/app/api/vapi/tools/rag/route.ts`
- `src/app/api/knowledge-base/route.ts`
- `src/app/api/knowledge-base/upload/route.ts`
- `src/app/api/knowledge-base/documents/[documentId]/route.ts`
- `src/app/api/knowledge-base/test/route.ts`
- `src/app/(dashboard)/dashboard/knowledge-base/page.tsx`
- `src/lib/business-assets.ts`
- `src/lib/business-asset-storage.ts`
- `src/app/api/assets/route.ts`
- `src/app/api/assets/[id]/route.ts`
- `src/app/api/assets/test/route.ts`
- `src/app/(dashboard)/dashboard/assets/page.tsx`
- `src/lib/settings-readiness.ts`
- `src/app/api/settings/readiness/route.ts`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/lib/automation/process.ts`
- `src/app/api/cron/sequences/route.ts`
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/vapi/tools/book/route.ts`
- `src/lib/services/ai-calling-call-route.ts`
- `src/lib/test-simulator/whatsapp.ts`
- `src/lib/test-simulator/sequence-smoke.ts`
- `src/lib/test-simulator/full-customer-journey.ts`
- `src/lib/test-simulator/demo-conversation.ts`
- `src/lib/services/pipeline.ts`
- `src/lib/audit.ts`
- `src/lib/prisma-errors.ts`
- `test/knowledge-assets-operations.test.cjs`
- `test/settings-readiness-gate.test.cjs`
- `test/final-cleanup-review.test.cjs`
- `test/whatsapp-production-queue-pipeline.test.cjs`

Runtime impact:

- Medium.
- Knowledge and asset dashboard operations now write production data, not only display it.
- WhatsApp/voice knowledge answers have clearer no-source behavior.
- Asset sends have usage/timeline side effects.
- Settings readiness adds a read-only gate without blocking traffic.
- Removing `pipeline.ts` changes imports but not behavior because callers now use the same underlying service owners directly.

Risk:

- New knowledge/asset columns require the migration before the full usage/readiness fields exist in production.
- Knowledge is still lexical keyword search.
- Settings readiness is advisory until a deliberate enforcement phase.

Validation:

- `node --test test/knowledge-assets-operations.test.cjs test/settings-readiness-gate.test.cjs test/final-cleanup-review.test.cjs test/whatsapp-production-queue-pipeline.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npx next build` passed.
- `git diff --check` passed with CRLF warnings only.
- `npm run build` passed after stopping the local Next dev server processes that were holding Prisma's Windows query-engine DLL.

## 2026-05-27 21:53 IST - Phase 9 Consultant Routing And Performance

Decision:

- Make `src/lib/consultants.ts` the owner for consultant routing visibility, capacity metadata, handoff claim/accept/resolve, assignment explainability, performance metrics, and fairness reporting.
- Keep the current least-loaded active consultant assignment rule unchanged for automatic routing.
- Store capacity in consultant metadata for this slice instead of adding a schema migration.
- Represent handoff claim/accept/resolve in lead automation state metadata plus durable timeline events instead of adding a first-class handoff table in this slice.

Previous state:

- Consultants page was mostly create/list.
- Consultant Desk showed assigned leads and unassigned handoff alerts, but alerts had no claim/accept/resolve action.
- Assignment timeline existed, but routing policy and candidate-load details were not surfaced.
- Consultant performance metrics and fairness were not visible.
- Capacity and working-hour fields were not exposed.

New state:

- `GET /api/consultants` returns routing policy, fairness, consultant load, capacity, and performance.
- `POST /api/consultants/handoffs/[leadId]` lets linked consultants claim, accept, or resolve handoffs through the consultant service.
- Consultant Desk shows handoff SLA, open handoff actions, overdue workload, active leads, bookings, and conversion.
- Consultants page shows policy, fairness, capacity fields, workload, no-shows, and conversion rate.
- Lead Detail shows consultant assignment/handoff routing history from timeline records.
- Manual assignment/unassignment and consultant updates write audit actions.

Files changed:

- `src/lib/consultants.ts`
- `src/app/api/consultants/route.ts`
- `src/app/api/consultants/[id]/route.ts`
- `src/app/api/consultants/me/route.ts`
- `src/app/api/consultants/handoffs/[leadId]/route.ts`
- `src/app/api/leads/[id]/route.ts`
- `src/app/(dashboard)/dashboard/consultants/page.tsx`
- `src/app/(dashboard)/dashboard/consultant/page.tsx`
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
- `src/lib/audit.ts`
- `test/consultant-routing-performance.test.cjs`
- `ARCHITECTURE.md`
- `DECISIONS.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/v3-production-architecture/09-consultant-routing-and-performance.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`

Runtime impact:

- Medium.
- Automatic assignment behavior is intentionally unchanged.
- Handoff state can now be operated by linked consultants from the dashboard.
- Performance/fairness numbers are read models from durable leads, bookings, automation state, and consultant handoff timeline records.

Risk:

- Capacity is visible but not enforced yet.
- Handoff still uses lead automation state metadata and timeline events, not a dedicated handoff table.
- Working hours, escalation, and date-range analytics remain outside this slice.

Validation:

- `node --test test/consultant-routing-performance.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npx next build` passed.
- `git diff --check` passed with CRLF warnings only.
- `npm run build` remains blocked locally by the known Windows Prisma query-engine DLL rename lock during `prisma generate`.

## 2026-05-27 20:44 IST - Phase 8 Booking And Calendar Operations

Decision:

- Make `src/lib/services/booking.ts` the single owner for booking operations: creation, status change, reschedule, calendar sync visibility, lead-status correction, timeline records, memory refresh, routing effects, and booked CRM sync.
- Keep the existing booking schema for this slice and use metadata to expose calendar sync state instead of starting with a migration.
- Keep external calendar reschedule honest: create a replacement event when possible, cancel the old event best-effort, and show a calendar review/failure state if provider sync is incomplete.

Previous state:

- `GET /api/bookings` listed bookings, but there were no production dashboard actions for manual create, cancel, complete, no-show, confirm, or reschedule.
- Lead Detail showed booking records without an operation path or local-only/calendar-backed state.
- Consultant Desk showed a generic next booking string without local/calendar state.
- Booking routes had no operational write surface, so operators could not correct booking state from the dashboard.

New state:

- `POST /api/bookings` creates manual bookings through `bookLeadUsingCalendar` with source `MANUAL`.
- `PATCH /api/bookings/[id]` delegates status and reschedule actions to booking service functions.
- The Bookings page supports manual booking creation, status actions, reschedule actions, owner/source/event visibility, local-only labels, calendar-backed labels, and calendar sync failure/review labels.
- Lead Detail links into `/dashboard/bookings?leadId=...` and labels each booking's calendar state.
- Consultant Desk next-booking display filters for active confirmed future bookings and includes local/calendar mode.
- Booking audit actions were added.

Files changed:

- `src/lib/services/booking.ts`
- `src/app/api/bookings/route.ts`
- `src/app/api/bookings/[id]/route.ts`
- `src/app/(dashboard)/dashboard/bookings/page.tsx`
- `src/app/api/leads/[id]/route.ts`
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
- `src/app/(dashboard)/dashboard/consultant/page.tsx`
- `src/lib/audit.ts`
- `test/booking-operations.test.cjs`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- Medium.
- Booking records now have operator-driven lifecycle changes from the dashboard.
- Confirmed booking effects remain app-owned: lead status `BOOKED`, sequence completion, routing cancellation, CRM sync on booked, and memory refresh.
- Cancelled, completed, and no-show bookings can clear stale lead `BOOKED` status when no other future confirmed booking exists.

Risk:

- Native provider calendar update is not implemented. Reschedule creates a new provider event when possible and cancels the old event best-effort. Dashboard metadata marks any old-event cancellation failure as a calendar review state.
- Settings calendar readiness and calendar reconnect/retry are not part of this slice.

Validation:

- `node --test test/booking-operations.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- Focused booking/WhatsApp/dashboard tests passed.
- `npm run lint` passed.
- `npm test` passed.
- `npx next build` passed.
- `git diff --check` passed with CRLF warnings only.
- `npm run build` is still blocked before Next build by the known Windows Prisma query-engine DLL rename lock during `prisma generate`.

Follow-up:

- Add Settings calendar readiness and reconnect/retry in the settings readiness phase.
- Add consultant booking performance metrics in the consultant routing/performance phase.

## 2026-05-27 19:03 IST - Phase 7 Provider-Neutral AI Calling State Machine

Decision:

- Make `src/lib/services/ai-call-outcome-policy.ts` the single owner for applying final voice call outcomes from Vapi, Bolna, and live voice tools.
- Treat voice provider status tools as observations, not durable lead-status writers.
- Require a real confirmed booking record before durable `BOOKED`.
- Require a concrete `preferredDate` before voice tools or provider final analysis can create a new booking through the booking service.
- Proceed through the high-risk affected area, but keep the scope tight and remove duplicate provider-specific writers rather than leaving old and new paths beside each other.

Previous state:

- `finalizeAiCallOutcome`, Vapi final analysis, and Bolna final analysis each contained their own final call side effects.
- Provider event processors could update lead status, automation state, timeline, memory, routing, and booking behavior directly.
- `updateLeadStatus` could act like a durable voice-provider status writer.
- Provider booking claims could reach the booking service with too little schedule detail, allowing a fallback booking slot to be created without a clear date.

New state:

- Vapi and Bolna final processors normalize provider payloads into a shared `VoiceOutcomeObservation` and call `applyVoiceCallOutcome`.
- `finalizeAiCallOutcome` uses the same shared policy as provider webhooks.
- `recordVoiceLeadStatusObservation` stores voice status proposals in call metadata/timeline without directly writing durable lead status.
- The shared policy writes call log outcome metadata, lead timeline events, durable lead status, automation state, handoff state, memory refresh, and routing from one place.
- `BOOKED` requires a future confirmed booking.
- Voice booking creation requires `preferredDate`; otherwise booking intent is recorded but the lead stays interested/active unless an existing confirmed booking is found.
- Vapi and Bolna provider files no longer import or call booking, timeline, memory, routing, or lead-status writers for final outcome application.

Files changed:

- `src/lib/services/ai-call-outcome-policy.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`
- `src/lib/ai-calling.ts`
- `src/lib/vapi.ts`
- `test/ai-calling-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `ARCHITECTURE.md`
- `DECISIONS.md`
- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `docs/v3-production-architecture/07-ai-calling.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`
- `AGENTS.md`

Runtime impact:

- High.
- Voice call finalization now changes business state through one app-owned policy instead of separate provider/tool paths.
- Provider-specific adapters still parse Vapi and Bolna payloads, but they no longer own final lead workflow state.
- Voice booking is stricter: a provider must either create/fetch a confirmed booking with the booking tool using a concrete date or the app keeps the lead interested/active.

Risk:

- Some provider agents may need prompt/config updates if they previously called the booking tool without `preferredDate`.
- The dashboard call timeline is still not a full normalized state-machine view.
- Exact duplicate finalization from a live tool and later provider webhook can append separate observations, but both now pass through the same policy.

Validation:

- `node --test test/ai-calling-contract.test.cjs test/ai-call-webhook-dispatch.test.cjs test/lead-routing-simulation.test.cjs` passed.
- `npm test` passed.
- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npx next build` passed.
- `git diff --check` passed with CRLF warnings only.
- `npm run build` is still blocked before Next build by the known Windows Prisma query-engine DLL rename lock during `prisma generate`.

Follow-up:

- Later dashboard work should expose normalized call outcome observations and booking-needed reasons on Lead Detail or AI calling trace surfaces.

## 2026-05-27 16:55 IST - Phase 6 Cleanup Cut Duplicate Recovery And Retired WhatsApp Tool Leftovers

Decision:

- Treat the Reliability Control Room recovery read model as the single automation health source for queue totals, dead letters, worker status, provider issues, and reply latency.
- Remove active dashboard/diagnostic references to retired WhatsApp tool names when they are in the Priya WhatsApp path.
- Keep `lookupKnowledgeBase`, `lookupInteractionMemory`, and `bookCustomerAppointment` where they belong to the Vapi/Bolna voice tool system.

Previous state:

- `GET /api/automation/health` still used a separate `getDeadLetterSummary` helper that overlapped with the new recovery read model.
- Dashboard activity still labeled old WhatsApp tools such as `replyToLead`, `finalizeConversationTurn`, `lookupKnowledgeBase`, and `enrollDefaultFollowUpSequence`.
- `buildAgentDecision` inferred WhatsApp decisions from old tool-agent names.
- The generic mock tool-agent path still had a duplicate stale fallback branch that referenced `replyToLead` and `finalizeConversationTurn`.

New state:

- Automation health reads from `getReliabilityControlRoom`.
- `getDeadLetterSummary` is removed.
- Dashboard activity labels active Priya tools: `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, `requestHumanHandoff`, and `finalizePriyaWhatsAppTurn`.
- WhatsApp decision diagnostics use active Priya tools and app-owned booking intent policy.
- The mock tool-agent has one fallback path.

Files changed:

- `src/app/api/automation/health/route.ts`
- `src/app/api/dashboard/activity/route.ts`
- `src/lib/automation/jobs.ts`
- `src/lib/ai/chat-agent.ts`
- `src/lib/ai/agent-decision.ts`
- `src/lib/ai/trace-attribution.ts`
- `src/lib/services/whatsapp-agent.ts`
- `test/reliability-control-room.test.cjs`
- `test/dashboard-truth-cleanup.test.cjs`
- `test/ai-runtime-test-button.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `test/worker-dispatch-cutover.test.cjs`

Risk:

- The WhatsApp runtime still uses `QualificationResult` as a compatibility adapter. That is intentionally left for a separate cut because reply cleanup, send logic, fast paths, and routing still depend on it.

Validation:

- Focused cleanup tests passed: `node --test test/reliability-control-room.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/worker-dispatch-cutover.test.cjs`.
- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm test` passed.
- `npx next build` passed.
- `git diff --check` passed with CRLF warnings only.
- `npm run build` is still blocked before Next build by the known Windows Prisma query-engine DLL rename lock during `prisma generate`.

## 2026-05-26 00:00 IST - Created Local Memory And Decision Files

Decision:

- Add repo-local memory files requested by the user: `discussion.md`, `agents.md`, and `architectural_decisions.md`.

Previous state:

- Current worktree had several historical uppercase project docs deleted, including `AGENTS.md`, `CHANGELOG.md`, `CONTEXT.md`, and `DECISIONS.md`.
- There was no lowercase `discussion.md`, `agents.md`, or `architectural_decisions.md` in the repo root.

New state:

- `discussion.md` stores conversation summary, current chatbot simplification direction, open decisions, and worktree warnings.
- `agents.md` defines how future agents should read memory files, reason about this app, use tools, and avoid stale context.
- `architectural_decisions.md` stores timestamped architecture decisions and change records.

Files changed:

- `discussion.md`
- `agents.md`
- `architectural_decisions.md`

Runtime impact:

- None. Documentation/memory only.

Risk:

- On Windows, lowercase `agents.md` may be confused with the previously tracked uppercase `AGENTS.md`. The user explicitly requested lowercase `agents.md`, so this file was created as requested.
- Historical deleted docs were not restored.

Validation:

- `git diff --check -- discussion.md agents.md architectural_decisions.md` passed.
- ASCII check passed for `discussion.md`, `agents.md`, and `architectural_decisions.md`.

Follow-up:

- Decide whether this repo should standardize on lowercase `agents.md`, uppercase `AGENTS.md`, or both.

## 2026-05-26 00:05 IST - Working Direction For WhatsApp Chatbot Ownership

Decision status:

- Discussion direction, not implemented yet.

User proposal:

- The WhatsApp chatbot agent should only provide:
  - what reply to send
  - data/preferences collected
  - score
  - status
  - lead summary
  - human handoff
- AI calling and other downstream behavior should be handled by app logic later.
- The chatbot should be a single smart lightweight WhatsApp agent.
- The chatbot prompt should be split into:
  - workspace-editable tone/identity/fields/guidance layer
  - app-bound instruction/tool/output JSON layer

Assessment:

- This direction is correct in principle.
- Recommended refinement: the agent should output score/status as signals, while the app computes durable score and durable lead status.
- The app should own AI call scheduling, follow-up timing, consultant assignment, booking finality, CRM sync, and sequence/routing behavior.

Previous state in source:

- WhatsApp can run deterministic paths, direct JSON advisor, full tool-agent, repair fallback, direct fallback, and post-reply routing.
- AI calling has separate Vapi/Bolna prompt/tool/callback flows.
- Multiple layers can influence status, score, booking, handoff, and call decisions.

Target state:

- One WhatsApp agent contract.
- Priya owns natural reply and fact extraction.
- App owns business decisions and durable state.
- Tools are narrow and verified.

Files changed:

- No runtime files changed in this decision.
- This decision was recorded in `discussion.md` and `architectural_decisions.md`.

Risk:

- Existing code currently expects richer `QualificationResult` fields. Migration must be staged and tested.

Follow-up:

- Define final WhatsApp agent JSON schema.
- Decide which fields remain model-produced and which are app-normalized.
- Design migration away from normal WhatsApp tool-agent path.

## 2026-05-26 00:20 IST - Accepted WhatsApp Agent Ownership Model In Audit

Decision:

- Update `docs/12-source-code-ai-agent-calling-tool-audit.md` to reflect the accepted simplified WhatsApp agent ownership model.

Previous state:

- The audit recommended that Priya should not own workflow control, but it used an even stricter example where Priya did not output score/status at all.
- `discussion.md` still described score/status ownership as a refinement/open point.

New state:

- Priya may output `scoreSignal` and `statusSignal`, but these are advisory signals only.
- The app owns durable score, durable lead status, AI call scheduling, no-reply follow-up, booking finality, consultant assignment, sequence routing, and CRM sync.
- The accepted WhatsApp agent output is: exact reply, collected data/preferences, lead summary, score signal, status signal, handoff request, confidence, and narrow tool request.
- The accepted narrow WhatsApp tool surface is: lead context lookup, knowledge lookup, image send request, and human handoff request.
- The audit now records the two prompt layers: workspace-editable tone/identity/field collection layer and app-bound JSON/tool/output instruction layer.

Files changed:

- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- None. Documentation/architecture decision only.

Risk:

- Existing source still has the old richer `QualificationResult`, direct advisor JSON, tool-agent, fallback, and routing paths. This decision is not implemented yet.

Validation:

- `git diff --check -- docs/12-source-code-ai-agent-calling-tool-audit.md discussion.md architectural_decisions.md` passed.
- ASCII check passed for all three changed files.

Follow-up:

- Define the final JSON schema precisely.
- Design the migration from current WhatsApp agent flow to the simplified contract.

## 2026-05-26 00:45 IST - Adopted n8n-Style Tool And Memory Pattern For Priya

Decision status:

- Architecture direction, not implemented yet.

User proposal:

- Priya should use tools like an n8n AI Agent uses tools.
- Priya should have simple memory scoped by workspace ID plus phone number.

Decision:

- Accept the n8n-style agent pattern as the target mental model for Priya.
- Do not move core business ownership into n8n or into the chatbot agent.
- Priya should behave like one agent node inside an app-owned workflow.
- Tools should remain narrow: lead context lookup, knowledge lookup, image send request, and human handoff request.
- Memory should be logically scoped by workspace plus normalized phone.
- For production, prefer a privacy-safe session key such as `wa:{workspaceId}:{hmac(normalizedPhone)}`.
- Durable business memory remains in the app database through `LeadMemory`, messages, timeline, calls, bookings, and outbound records.

Previous state:

- The audit allowed a narrow tool request model, but did not deeply compare it to n8n's agent/tool/memory architecture.
- Missing root memory files were absent in the worktree.

New state:

- Added a dedicated n8n-style deep dive.
- Recreated short root memory files required by the current root instruction.
- Updated `AGENTS.md` and `discussion.md` so future sessions load the n8n-style direction.

Files changed:

- `CLAUDE.md`
- `ARCHITECTURE.md`
- `DECISIONS.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `AGENTS.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- None. Documentation/architecture only.

Risk:

- If n8n is later placed directly in the real-time WhatsApp path, it can add latency and another failure point unless the app still owns webhook verification, idempotency, retries, validation, outbound send, and state.

Validation:

- `git diff --check -- AGENTS.md CLAUDE.md ARCHITECTURE.md DECISIONS.md CHANGELOG.md CONTEXT.md discussion.md architectural_decisions.md docs/13-n8n-style-agent-tools-memory-deep-dive.md` passed.
- ASCII check passed for all changed memory and n8n deep-dive docs.

Follow-up:

- Decide whether n8n is only an architecture reference or an external runtime in some flows.
- Define the exact session key builder.
- Define the final Priya JSON schema and tool request contract.

## 2026-05-26 01:20 IST - Started Priya Contract And Memory Implementation

Decision status:

- Implemented first runtime-compatible slice, not full tool-agent removal.

Decision:

- Move first on chatbot/tool/app connection foundations before AI calling changes.
- Add a simplified Priya WhatsApp output contract in code.
- Add a privacy-safe Priya memory session key and compact memory shape.
- Wire the new memory session summary into agent trace diagnostics.
- Update direct Priya to request the simplified JSON contract.
- Adapt simplified Priya output back into the existing `QualificationResult` pipeline.
- Do not yet remove/demote the normal WhatsApp tool-agent fallback path.

Previous state:

- The simplified Priya contract existed only in docs.
- The memory key idea existed only in docs.
- WhatsApp traces showed unified context/tool catalog but not the new Priya memory session boundary.
- Direct Priya still requested the old large JSON contract with operational fields such as `nextAction` and `shouldTriggerCall`.

New state:

- `src/lib/ai/priya-contract.ts` defines and normalizes Priya output: reply, collected data, lead summary, score/status signals, handoff signal, confidence, and narrow tool requests.
- `src/lib/ai/priya-contract.ts` includes an adapter into the existing `QualificationResult` shape so migration can be staged.
- `src/lib/ai/priya-memory.ts` creates `wa:{workspaceId}:{digest}` session keys without exposing raw phone numbers.
- `src/lib/ai/priya-memory.ts` builds compact app-owned memory from `UnifiedContext`.
- `src/lib/ai/qualify.ts` now appends the simplified Priya JSON contract for direct qualification and adapts the result back to `QualificationResult`.
- `src/lib/ai/whatsapp-direct-advisor.ts` now tells direct Priya not to output `shouldTriggerCall`, booking finality, CRM actions, sequence enrollment, consultant assignment, or durable lead status.
- `src/lib/services/whatsapp-agent.ts` records a compact Priya memory summary in trace diagnostics during prompt preparation.
- `test/priya-contract-memory.test.cjs` covers contract normalization, adapter behavior, privacy-safe session keys, and compact memory summary.

Files changed:

- `src/lib/ai/priya-contract.ts`
- `src/lib/ai/priya-memory.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `src/lib/services/whatsapp-agent.ts`
- `test/priya-contract-memory.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium.
- Direct Priya is now instructed to return the simplified Priya JSON contract.
- The adapter converts that contract into the existing `QualificationResult` shape before lead update, WhatsApp send, automation state, and routing.
- WhatsApp agent trace diagnostics now include the compact Priya memory session summary.
- Tool-agent/direct-advisor routing selection behavior is unchanged.
- Tool-agent fallback still exists.

Risk:

- The adapter is now used by the direct Priya qualification path, but not by the WhatsApp tool-agent fallback path.
- Tool requests are parsed and represented, but app-owned execution for those requests is not fully wired yet.
- The next cutover step will be high risk because it changes side-effect execution timing and demotes the tool-agent path.

Validation:

- `node --test test/priya-contract-memory.test.cjs` passed.
- `node --test test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

Follow-up:

- Add app-owned tool request executor for image/handoff/memory/knowledge requests.
- Only after tests, demote normal WhatsApp `runToolAgent` fallback.

## 2026-05-26 15:25 IST - Added App-Owned Priya Tool Request Execution

Decision status:

- Implemented second runtime-compatible slice.

Decision:

- Execute Priya's simplified `toolRequests` through app-owned services after direct Priya returns JSON.
- Keep the app as the validator and side-effect owner.
- Demote human handoff requests from the old full WhatsApp tool-agent route into direct Priya plus app-owned handoff execution.
- Keep deterministic memory/asset paths and remaining tool-agent fallback in place for now.

Previous state:

- Direct Priya could output `toolRequests`, but the app did not execute them.
- Human handoff phrases were classified away from direct Priya into the old tool-agent path.
- Image asset validation existed in deterministic/tool-agent paths, not as a direct Priya contract executor.

New state:

- `src/lib/services/priya-whatsapp-tools.ts` executes:
  - `LOOKUP_LEAD_CONTEXT` as a read-only compact memory/context trace result.
  - `LOOKUP_KNOWLEDGE` as a read-only TXT/CSV knowledge search result.
  - `SEND_IMAGE` as a workspace-validated asset request that stages `qualification.assetId` and `assetCaption` for the existing WhatsApp send path.
  - `HUMAN_HANDOFF` as an app-owned handoff state transition that disables AI on the conversation, touches automation state, cancels pending routing jobs, records timeline, and refreshes memory.
- `src/lib/services/whatsapp-agent.ts` runs this executor after agent execution and before lead update/reply send.
- `src/lib/ai/priya-contract.ts` preserves Priya tool requests, handoff signal, and confidence on the adapted `QualificationResult`.
- `src/lib/ai/whatsapp-direct-advisor.ts` routes human handoff wording through direct Priya so the new executor owns the side effect.
- `src/lib/business-assets.ts` exposes a workspace-scoped image asset lookup helper for direct asset ID validation.

Files changed:

- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/ai/priya-contract.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `src/lib/business-assets.ts`
- `test/priya-contract-memory.test.cjs`
- `test/whatsapp-direct-advisor.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium.
- Direct Priya tool requests can now create real app-owned side effects for image staging and human handoff.
- Read tools are executed and traced, but they do not trigger a second Priya answer in this slice.
- The existing reply sender still sends the validated image asset and confirmation text.

Risk:

- `LOOKUP_LEAD_CONTEXT` and `LOOKUP_KNOWLEDGE` currently run after Priya has already written the reply, so they are trace/support tools in this slice, not second-pass answer tools.
- Normal visual requests often still hit deterministic asset handling before Priya.
- The old tool-agent path remains for memory/visual fallback and recovery; it is not fully removed yet.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.

Follow-up:

- Decide whether factual knowledge requests should use deterministic prefetch only or a controlled second Priya pass when the first reply asked for `LOOKUP_KNOWLEDGE`.
- Demote remaining visual/memory tool-agent fallback only after equivalent deterministic/app-owned coverage is tested.

## 2026-05-26 15:36 IST - Injected n8n-Style Session Memory Into Direct Priya

Decision status:

- Implemented.

Decision:

- Give direct Priya an attached memory block before she writes the WhatsApp reply.
- Scope memory by workspace plus normalized lead phone using the existing privacy-safe session key.
- Keep durable business memory in the app database; the prompt memory is a compact read model, not the source of truth.

Previous state:

- `src/lib/ai/priya-memory.ts` could build compact memory and a privacy-safe session key.
- WhatsApp traces recorded a summary of that memory.
- Direct Priya still received the broad app context, but not a distinct n8n-style attached memory block.

New state:

- `src/lib/ai/priya-memory.ts` exports `formatPriyaMemoryForPrompt`.
- `src/lib/services/whatsapp-agent.ts` builds the `wa:{workspaceId}:{digest}` memory session for the lead phone and injects a `PRIYA SESSION MEMORY` block before direct Priya replies.
- `src/lib/ai/qualify.ts` now labels the LLM context as app-preloaded context instead of only knowledge-base context.
- The memory block includes lead status/score, assigned consultant label, durable summary, known preferences, open questions, recent messages, and last assistant action.
- The memory block omits raw phone and internal asset IDs in the prompt-facing format.

Files changed:

- `src/lib/ai/priya-memory.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/ai/qualify.ts`
- `test/priya-contract-memory.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `ARCHITECTURE.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium.
- Direct Priya now has session memory before responding, so normal turns should be less forgetful and should avoid asking for details already present in memory.
- No schema change.
- No new external runtime or n8n dependency.

Risk:

- Prompt size increases because memory is now explicit. The memory block is compact and recent-message content is already truncated.
- Durable memory refresh remains post-reply; this change does not create a separate writable chat-memory table.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-agent-production-contract.test.cjs test/whatsapp-direct-advisor.test.cjs` passed.

Follow-up:

- Consider a controlled second-pass answer only for rare cases where Priya asks for `LOOKUP_LEAD_CONTEXT` because preloaded memory was insufficient.

## 2026-05-26 15:58 IST - Replaced Post-Output Priya Tool Requests With Live Priya Tools

Decision status:

- Implemented.

Decision:

- User overrode the prior post-output tool request direction and explicitly wanted Priya to execute tools herself during the WhatsApp turn.
- Accept live tool execution for direct Priya, but keep the tool set bounded and app-owned.
- Remove the old post-output Priya tool-request executor from the WhatsApp runtime so direct Priya does not have two competing tool paths.
- Route memory and visual requests through direct Priya live tools instead of diverting them to the old WhatsApp tool-agent path.

Previous state:

- Direct Priya returned JSON first.
- The app then inspected `toolRequests` and executed a second app-owned request executor after Priya had already written the reply.
- Memory continuity and visual requests were classified away from direct Priya into the older WhatsApp tool-agent route.

New state:

- Direct Priya runs through `runToolAgent<QualificationResult>` with `toolChoice: "auto"` and `parallelToolCalls: false`.
- Direct Priya can call only `lookupLeadContext`, `lookupKnowledge`, `requestImageSend`, and `requestHumanHandoff`.
- Direct Priya must finish by calling `finalizePriyaWhatsAppTurn`, which returns the simplified Priya JSON shape adapted into `QualificationResult`.
- The runtime no longer calls `executePriyaWhatsAppToolRequests` after direct Priya output.
- Memory and image requests now stay on direct Priya with live tools.
- `AGENTS.md` now records the user's implementation preference: replace scoped old flows by completely cutting obsolete paths, not by layering or isolating stale fallbacks.

Files changed:

- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/ai/whatsapp-direct-advisor.ts`
- `test/whatsapp-direct-advisor.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `agents.md`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Runtime impact:

- Medium to high.
- Direct WhatsApp Priya can now execute narrow tools before finalizing her reply.
- Tool calls may add model/tool round trips compared with the older one-shot JSON path.
- The old direct post-output tool execution path no longer runs, reducing duplicate ownership.

Risk:

- Live tool mode depends more on provider tool-call reliability.
- Tool calls can increase latency on turns that need memory, knowledge, image, or handoff tools.
- The old broad WhatsApp tool-agent still exists for fallback/recovery surfaces and must be demoted carefully in later work.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.

Follow-up:

- Watch real WhatsApp traces for tool-call latency and finalizer compliance.
- Decide later whether the remaining old WhatsApp tool-agent path should be removed entirely or kept only for explicit recovery.

## 2026-05-26 16:11 IST - Replaced Placeholder LLM Tool Test With Production Dry Run

Decision status:

- Implemented.

Decision:

- The Settings > AI "Test LLM + Tools" action must not pass by using placeholder memory/knowledge data or a fake old tool contract.
- Replace the old simulated validator with a production-style dry run using real workspace-owned database context and Priya live tools.
- Keep the dry run non-destructive for real customer data: create a temporary diagnostic lead/conversation/messages/memory, run the provider/tool action, then delete that diagnostic lead.

Previous state:

- The test made a basic direct "OK" chat call.
- It exposed fake in-memory tools named `lookupInteractionMemory`, `lookupKnowledgeBase`, `replyToLead`, and `finalizeConversationTurn`.
- The fake knowledge tool returned a hard-coded property option, so a provider could pass without proving it works against real app context.

New state:

- `src/lib/ai/runtime-validation.ts` creates a real temporary workspace-owned dry-run lead.
- The dry run loads context through `buildUnifiedContext`.
- The dry run executes the configured provider through `createPriyaWhatsAppLiveTools`.
- The required production dry-run tools are `lookupLeadContext`, `lookupKnowledge`, and `finalizePriyaWhatsAppTurn`.
- The settings page now labels the result as an LLM production dry run and shows a dry-run WhatsApp reply.
- Saving AI settings now validates with the same workspace-aware production dry-run function.

Files changed:

- `src/lib/ai/runtime-validation.ts`
- `src/app/api/integrations/ai/test/route.ts`
- `src/app/api/settings/route.ts`
- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `test/ai-runtime-test-button.test.cjs`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- Medium.
- Admin AI diagnostics now perform real database setup, context loading, provider tool calling, and cleanup.
- The test remains a dry run: it does not send WhatsApp messages and should not mutate real customer leads.

Risk:

- The test is more realistic and therefore can be slower.
- If cleanup fails, a lead tagged `runtime-diagnostic` may remain and should be safe to delete.
- Models that cannot reliably call tools will now fail instead of passing a placeholder test.

Validation:

- `npx tsc --noEmit --pretty false` passed.
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.

Follow-up:

- After deployment, run the button against the configured NVIDIA model and inspect the shown executed tool names and dry-run reply.

## 2026-05-26 16:25 IST - Defined Production Chat Agent Plan For Today's Work

Decision status:

- Planning decision.

Decision:

- Today's work should be governed by a single production chat-agent plan before more runtime changes are made.
- The plan defines the target WhatsApp event flow, ownership model, live Priya tool contract, current gaps, and today's todo order.
- The main technical direction is to cut conflicting old WhatsApp agent paths instead of layering more fallbacks.

Previous state:

- The repo had audits and n8n memory/tool notes, but no single work plan for the production-grade chat-agent cutover.
- Current code already has Priya live tools and production dry-run validation, but the old WhatsApp tool-agent path still exists.

New state:

- Added `docs/14-production-chat-agent-plan.md`.
- Updated `CONTEXT.md` and `discussion.md` so future work starts from this plan.

Files changed:

- `docs/14-production-chat-agent-plan.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`

Runtime impact:

- None. Planning/documentation only.

Risk:

- The plan calls for cutting old runtime paths later. Those future cuts will be high-impact and must be done with caller tracing and tests.

Validation:

- Documentation only; no runtime validation needed.

Follow-up:

- Start with Phase 1 and Phase 2 from `docs/14-production-chat-agent-plan.md`.

## 2026-05-26 16:55 IST - Cut Normal WhatsApp Runtime To Direct Priya Live Tools

Decision status:

- Implemented.

Decision:

- Remove the old WhatsApp tool-agent branch from normal inbound WhatsApp model execution.
- Make direct Priya live tools the only model-backed chat-agent runtime path.
- Fail visibly when Priya live mode does not execute `finalizePriyaWhatsAppTurn`.

Previous state:

- `executeWhatsAppAgentTurn` could use deterministic paths, direct Priya live tools, old `agent_execution.tool_agent`, old direct AI fallback, a technical fallback reply, and deterministic tool-context fallback.
- Prompt preparation still built the old `createWhatsAppChatAgentTools` tool catalog and old tool-agent prompt even when direct Priya was the target runtime.
- Deterministic memory/image paths still wrote old synthetic tool names such as `replyToLead`, `finalizeConversationTurn`, and `lookupInteractionMemory`.

New state:

- `src/lib/services/whatsapp-agent.ts` prepares only direct Priya live-tool prompt metadata and direct Priya live-tool catalog for normal WhatsApp traces.
- `executeWhatsAppAgentTurn` has one model-backed path: `agent_execution.direct_priya_live_tools`.
- Old WhatsApp tool-agent runtime branch, old direct fallback, technical fallback reply, and deterministic tool-context fallback were removed from the normal inbound runtime.
- Priya live mode asserts that `finalizePriyaWhatsAppTurn` was executed. If not, the turn fails and the queue can retry instead of sending a fake success reply.
- Deterministic memory and image pre-agent paths remain, but their trace records use `lookupLeadContext` and `requestImageSend`.

Files changed:

- `src/lib/services/whatsapp-agent.ts`
- `test/whatsapp-agent-production-contract.test.cjs`
- `CONTEXT.md`
- `discussion.md`
- `CHANGELOG.md`
- `docs/14-production-chat-agent-plan.md`
- `architectural_decisions.md`

Runtime impact:

- High.
- Normal inbound WhatsApp model execution no longer falls back to the old broad WhatsApp tool-agent contract.
- Provider/tool-call failure can now fail the automation job instead of sending a generic fallback WhatsApp reply.

Risk:

- Workspaces using a provider/model that does not reliably execute tool calls will now fail visibly until provider configuration is fixed.
- Legacy WhatsApp tool-agent source and dashboard descriptions still exist outside the normal runtime and need a later cleanup decision.

Validation:

- `npx tsc --noEmit --pretty false`
- `node --test test/whatsapp-agent-production-contract.test.cjs`
- `node --test test/ai-runtime-test-button.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-agent-production-contract.test.cjs`
- `npm test` still has the pre-existing unrelated failures:
  - `test/agent-identity-prompt.test.cjs`: missing `data/demo/thinkbigpropmgmt/setup/prompts/whatsapp-chat-prompt.txt`.
  - `test/lead-routing-simulation.test.cjs`: scheduled forced call booking guard expectation remains `false` but current result is `true`.

Follow-up:

- Update remaining non-runtime legacy dashboard/descriptive surfaces that still describe `replyToLead` / `finalizeConversationTurn` as the WhatsApp production path.
- Run the broader focused Priya/AI dry-run suite before pushing.

## 2026-05-26 18:39 IST - Started Docs-First Production Architecture Inventory

Decision status:

- Documentation baseline created.

Decision:

- Pause further runtime changes and create a source-derived current app inventory before writing target architecture docs.
- Treat the next architecture work as docs-first, not code-first.
- Use actual current code and dashboard surfaces as the baseline.

Previous state:

- The repo had prior walkthroughs and chatbot/calling audits, but the user wanted a clearer docs-first baseline covering dashboard screens, settings, leads, inbox, human handoff, AI calling, unified memory, tools, bookings, consultant routing/performance, knowledge, and assets.
- Some existing docs focused on WhatsApp/Priya runtime rather than the whole product operating surface.

New state:

- Added `docs/v3-production-architecture/00-current-app-inventory.md`.
- The new inventory documents current dashboard surfaces, configuration areas, data ownership, WhatsApp event flow, Priya runtime, memory, AI calling, bookings, consultant routing, knowledge, assets, reliability, what is working, what is partial, and what is stale or broken.
- The new inventory defines the next docs sequence for the production architecture reset.

Files changed:

- `docs/v3-production-architecture/00-current-app-inventory.md`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- None. Documentation/memory only.

Risk:

- This inventory can become stale if runtime changes resume without updating the v3 docs.
- The inventory intentionally flags stale dashboard surfaces but does not fix them.

Validation:

- `git diff --check -- docs/v3-production-architecture/00-current-app-inventory.md discussion.md architectural_decisions.md CHANGELOG.md CONTEXT.md` passed.
- File presence confirmed for `docs/v3-production-architecture/00-current-app-inventory.md`.

Follow-up:

- Write `docs/v3-production-architecture/01-product-operating-model.md` after user confirms this inventory direction.
- Then write dashboard/roles, settings, lead lifecycle, WhatsApp agent contract, and unified memory docs before more runtime refactoring.

## 2026-05-26 19:01 IST - Defined Product Operating Model

Decision status:

- Documentation target created.

Decision:

- Add a target product operating model before more runtime rebuild work.
- Define the business ownership boundaries for WhatsApp, Priya, memory, routing, handoff, AI calling, bookings, consultant routing, knowledge, assets, dashboard visibility, settings, reliability, and provider ownership.
- Treat this document as the product-level foundation for the next v3 architecture docs.

Previous state:

- `00-current-app-inventory.md` recorded the real current app from source code.
- The target business operating model was still spread across discussion, audit docs, and implementation notes.

New state:

- Added `docs/v3-production-architecture/01-product-operating-model.md`.
- The new doc defines the desired end-to-end operating model from provider event to lead conversion.
- It states that Priya owns lead-facing reply and extraction, while the app owns workflow, durable state, routing, calls, bookings, consultant assignment, CRM, reliability, and dashboard recovery.

Files changed:

- `docs/v3-production-architecture/01-product-operating-model.md`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- None. Documentation/memory only.

Risk:

- This target doc will become stale if code changes resume without updating the v3 docs.
- Some current dashboard/settings surfaces still disagree with this operating model and need later cleanup.

Validation:

- `git diff --check -- docs/v3-production-architecture/01-product-operating-model.md discussion.md architectural_decisions.md CHANGELOG.md CONTEXT.md` passed with line-ending warnings only.

Follow-up:

- Write `docs/v3-production-architecture/02-dashboard-and-roles.md`.
- Then write settings/configuration and lead conversation/handoff docs before more runtime refactoring.

## 2026-05-26 20:13 IST - Defined Dashboard And Role Contract

Decision status:

- Documentation target created.

Decision:

- Add the dashboard and role contract as the next v3 production architecture document.
- Treat the dashboard as an operating console where each page must show current state, owner, next action, and recovery path.
- Define the difference between workspace roles and the consultant business role before rebuilding dashboard behavior.

Previous state:

- The current inventory listed the pages that exist today.
- The product operating model defined the app-owned workflow boundary.
- There was not yet a page-by-page contract for what each dashboard surface should show and who should operate it.

New state:

- Added `docs/v3-production-architecture/02-dashboard-and-roles.md`.
- The new document defines target behavior for Control Room, Inbox, Conversation Detail, Leads, Lead Detail, My Leads, Consultants, Bookings, Analytics, Sequences, Knowledge, Assets, Agents, AI Traces, Prompt Preview, API Keys, Notifications, Settings, Admin, and Test Simulator.
- The document records that consultant must become a first-class production role, while the current app mostly treats consultant as a business profile connected to workspace membership.
- The document records the main current gaps: recovery actions, stale agent language, Priya decision visibility, handoff queues, booking lifecycle actions, consultant routing, performance analytics, and notification ownership.

Files changed:

- `docs/v3-production-architecture/02-dashboard-and-roles.md`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- None. Documentation/memory only.

Risk:

- This contract will become stale if dashboard/runtime changes continue without updating the v3 docs.
- Some target permissions are stricter than the current dashboard navigation and will need careful rollout later.

Validation:

- `git diff --check -- docs/v3-production-architecture/02-dashboard-and-roles.md discussion.md architectural_decisions.md CHANGELOG.md CONTEXT.md` passed with line-ending warnings only.
- ASCII check passed for `docs/v3-production-architecture/02-dashboard-and-roles.md`.

Follow-up:

- Write `docs/v3-production-architecture/03-settings-and-configuration.md`.
- Then write lead conversation/handoff and WhatsApp agent contract docs before more runtime refactoring.

## 2026-05-26 20:25 IST - Defined Settings And Configuration Contract

Decision status:

- Documentation target created.

Decision:

- Add the settings and configuration contract as the next v3 production architecture document.
- Treat Settings as the workspace production-readiness gate, not only a form page.
- Separate workspace-editable business guidance from app-locked runtime contracts and provider secrets.

Previous state:

- The dashboard and role contract defined that Settings must show production readiness by area.
- The current Settings page had many real controls, but the target readiness rules were not yet written as a system contract.

New state:

- Added `docs/v3-production-architecture/03-settings-and-configuration.md`.
- The new document defines current and target behavior for workspace profile, WhatsApp, AI prompts, architecture toggles, AI calling, CRM, API keys, notifications, knowledge/assets readiness, routing readiness, calendar readiness, environment-level configuration, secret handling, audit, and production traffic gates.
- The document records that Settings should eventually produce one workspace readiness report and should block or warn on production traffic based on actual dependency health.
- The document records that current architecture toggle language must be cleaned up where it implies Priya owns app workflow actions such as auto-booking, sequence enrollment, or CRM sync.

Files changed:

- `docs/v3-production-architecture/03-settings-and-configuration.md`
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- None. Documentation/memory only.

Risk:

- This contract will become stale if Settings code changes resume without updating the v3 docs.
- Some target readiness gates are stricter than current behavior and must be introduced gradually.

Validation:

- `git diff --check -- docs/v3-production-architecture/03-settings-and-configuration.md discussion.md architectural_decisions.md CHANGELOG.md CONTEXT.md` passed with line-ending warnings only.
- ASCII check passed for `docs/v3-production-architecture/03-settings-and-configuration.md`.

Follow-up:

- Write `docs/v3-production-architecture/04-lead-conversation-and-handoff.md`.
- Then write WhatsApp agent contract and unified memory docs before more runtime refactoring.

## 2026-05-26 22:05 IST - Completed V3 Production Architecture Doc Sequence

Decision status:

- Documentation architecture sequence completed through cutover planning.

Decision:

- Continue the docs-first reset from source code instead of restarting the app blindly.
- Create the remaining v3 production architecture docs one by one.
- Use docs 00 through 12 as the working architecture contract before the next implementation slice.

Previous state:

- The v3 reset had current inventory, product operating model, dashboard/roles contract, and settings/configuration contract.
- The lead lifecycle, Priya contract, memory, AI calling, bookings, consultant routing/performance, knowledge/assets, reliability, and build order were not yet written as one source-derived architecture sequence.

New state:

- Added `docs/v3-production-architecture/04-lead-conversation-and-handoff.md`.
- Added `docs/v3-production-architecture/05-whatsapp-agent-contract.md`.
- Added `docs/v3-production-architecture/06-unified-memory.md`.
- Added `docs/v3-production-architecture/07-ai-calling.md`.
- Added `docs/v3-production-architecture/08-bookings-and-calendar.md`.
- Added `docs/v3-production-architecture/09-consultant-routing-and-performance.md`.
- Added `docs/v3-production-architecture/10-knowledge-and-assets.md`.
- Added `docs/v3-production-architecture/11-reliability-and-observability.md`.
- Added `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Updated memory files so the current working direction points at docs 00 through 12.

Files changed:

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
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- None. Documentation and project memory only.

Risk:

- These docs are now the source of architectural intent. If runtime work resumes without updating them, they will become stale.
- The cutover plan intentionally recommends cleaning dashboard truth first and delaying high-risk runtime refactors until accepted.

Validation:

- `git diff --check -- docs/v3-production-architecture/04-lead-conversation-and-handoff.md docs/v3-production-architecture/05-whatsapp-agent-contract.md docs/v3-production-architecture/06-unified-memory.md docs/v3-production-architecture/07-ai-calling.md docs/v3-production-architecture/08-bookings-and-calendar.md docs/v3-production-architecture/09-consultant-routing-and-performance.md docs/v3-production-architecture/10-knowledge-and-assets.md docs/v3-production-architecture/11-reliability-and-observability.md docs/v3-production-architecture/12-build-cutover-plan.md discussion.md architectural_decisions.md CHANGELOG.md CONTEXT.md` passed with line-ending warnings only.
- ASCII check passed for docs 04 through 12 and updated memory files.

Follow-up:

- Start Phase 1 from `docs/v3-production-architecture/12-build-cutover-plan.md`: dashboard truth cleanup for Priya-facing dashboard surfaces.

## 2026-05-27 07:29 IST - Implemented Phase 1 Dashboard Truth Cleanup

Decision status:

- Implemented.

Decision:

- Complete Phase 1 from `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Clean the dashboard and settings truth layer before doing more high-risk runtime refactors.
- Make Priya-facing dashboard surfaces describe the current direct Priya live-tool runtime and app-owned workflow boundary.
- Keep runtime behavior stable except for moving the existing Priya live-tool prompt text into a shared helper used by both runtime and Prompt Preview.

Previous state:

- Normal inbound WhatsApp runtime had already been cut to direct Priya live tools.
- Several dashboard surfaces still described the older broad WhatsApp tool-agent model or showed old tool names such as `replyToLead` and `finalizeConversationTurn`.
- Prompt Preview did not clearly show the two-layer Priya prompt contract.
- Settings AI language still framed the action as a generic LLM tool test instead of a Priya production dry run.
- Settings architecture wording still implied some workflow actions belonged to the chatbot instead of app-owned policy.

New state:

- Agent transparency now presents WhatsApp as a direct Priya live-tool turn.
- Prompt Preview now shows the workspace-editable Priya layer, app-bound Priya instruction layer, finalizer contract, live Priya tools, app-owned workflow ownership, runtime context, and follow-up writer instructions.
- Settings AI now presents Priya provider configuration, workspace-editable Priya guidance, the read-only app-bound Priya layer, and the Priya dry-run action.
- Settings architecture wording now separates Priya-visible tools from app-owned booking, follow-up, CRM, and workflow policy.
- Dashboard activity labels now use the current Priya tool names and mark old WhatsApp tool labels as legacy.
- Runtime and dashboard prompt preview now share `src/lib/ai/priya-live-tool-prompt.ts` for the app-bound direct Priya live-tool prompt text.
- Focused dashboard truth tests were added.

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
- `discussion.md`
- `architectural_decisions.md`
- `CHANGELOG.md`
- `CONTEXT.md`

Runtime impact:

- Low.
- The main change is dashboard/API presentation and prompt-preview alignment.
- `src/lib/services/whatsapp-agent.ts` now imports the same app-bound Priya prompt builder from a shared helper instead of keeping duplicate local prompt-builder code.
- No WhatsApp webhook intake, outbound send, database queue, lead update, routing, booking, or provider callback behavior was intentionally changed.

Risk:

- Browser layout has not yet been visually checked after the copy and section changes.
- Some legacy WhatsApp tool-agent source still exists outside the normal inbound runtime and needs a later cleanup decision.
- Voice-agent tool wording remains separate because voice still has its own tool names and was not part of this Phase 1 WhatsApp dashboard cleanup.

Validation:

- `node --test test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `git diff --check` passed for the Phase 1 changed code files with line-ending warnings only.

Follow-up:

- Visually review Agents, Prompt Preview, Settings AI, and Settings Architecture in the dashboard.
- Then start Phase 2 from `docs/v3-production-architecture/12-build-cutover-plan.md`: remove or explicitly quarantine remaining legacy WhatsApp agent surfaces outside the normal runtime.

## 2026-05-27 08:01 IST - Implemented Phase 2 Priya Contract Cleanup

Decision status:

- Implemented.

Decision:

- Complete Phase 2 from `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Remove retired broad WhatsApp tool-agent files instead of keeping them as hidden fallback code.
- Make `finalizePriyaWhatsAppTurn` return the simplified Priya WhatsApp agent output contract directly.
- Keep the existing `QualificationResult` shape only as a downstream compatibility adapter until Phase 3 creates one app-owned post-turn decision layer.

Previous state:

- Normal inbound WhatsApp runtime already used direct Priya live tools, but the old tool-agent files still existed.
- `finalizePriyaWhatsAppTurn` returned an adapted `QualificationResult`, so the live tool itself still looked like the old contract.
- The generic tool runner could silently simulate old `replyToLead` and `finalizeConversationTurn` calls when a model did not use tools.
- The production dry run still typed the final payload as `QualificationResult`.

New state:

- `src/lib/ai/chat-agent-tools.ts` is deleted.
- `src/lib/ai/compose-agent-prompt.ts` is deleted.
- `src/lib/services/priya-whatsapp-tools.ts` now finalizes `PriyaWhatsAppAgentOutput`.
- `src/lib/services/whatsapp-agent.ts` runs `runToolAgent<PriyaWhatsAppAgentOutput>` and adapts to `QualificationResult` only after the live Priya turn completes.
- `src/lib/ai/runtime-validation.ts` runs the production dry run against `PriyaWhatsAppAgentOutput`.
- `src/lib/ai/chat-agent.ts` no longer contains the old tool-backed fallback path for `replyToLead` and `finalizeConversationTurn`.
- `src/lib/ai/prompting.ts` and `src/lib/ai/qualify.ts` no longer describe old WhatsApp `replyToLead` / `finalizeConversationTurn` tools as the active path.
- Focused tests now protect the direct Priya contract and the absence of the old WhatsApp tool fallback.

Files changed:

- `src/lib/ai/chat-agent-tools.ts`
- `src/lib/ai/compose-agent-prompt.ts`
- `src/lib/ai/chat-agent.ts`
- `src/lib/ai/prompting.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/ai/runtime-validation.ts`
- `src/lib/ai/priya-live-tool-prompt.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/whatsapp-agent.ts`
- `test/agent-identity-prompt.test.cjs`
- `test/whatsapp-agent-production-contract.test.cjs`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/v3-production-architecture/05-whatsapp-agent-contract.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`

Runtime impact:

- Medium.
- The active model-backed WhatsApp path still runs through direct Priya live tools and the existing outbound send path.
- The finalizer payload type is now the simplified Priya contract, with adaptation happening after the Priya turn.
- Provider/tool-call failure remains visible because the WhatsApp runtime still requires `finalizePriyaWhatsAppTurn`.

Risk:

- Existing downstream lead update, routing, send, and fast-path helpers still use `QualificationResult`.
- WhatsApp auto-booking repair still exists outside this phase and should be handled in Phase 3.
- Workspaces using models with poor tool-call compliance will still fail visibly instead of getting fake fallback success.

Validation:

- `node --test test/agent-identity-prompt.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-fast-path.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.
- `git diff --check` passed with line-ending warnings only.

Follow-up:

- Phase 3 should create one app-owned post-turn decision layer after Priya.
- Phase 3 should remove or rewrite the WhatsApp auto-booking repair path that creates synthetic booking tool records after Priya.
- Do not change worker dispatch, AI calling state machine, consultant routing policy, booking UI, or database schema before their own phase.

## 2026-05-27 08:44 IST - Implemented Phase 3 App-Owned Post-Turn Decision Layer

Decision status:

- Implemented.

Decision:

- Complete Phase 3 from `docs/v3-production-architecture/12-build-cutover-plan.md`.
- Make one app-owned post-turn decision step responsible for durable WhatsApp lead state after Priya finalizes.
- Remove the hidden WhatsApp auto-booking repair path instead of keeping it as a fallback.

Previous state:

- After Priya finalized, `src/lib/services/whatsapp-agent.ts` still looked for old tool results such as `bookCustomerAppointment` and `enrollDefaultFollowUpSequence`.
- If Priya suggested `BOOK_CALL` but did not book, WhatsApp auto-repair could create a synthetic booking tool record and call the booking service.
- Lead update, automation state, CRM sync, booking state, routing reason, and trace diagnostics were scattered across helper functions in the WhatsApp agent file.

New state:

- Added `src/lib/services/whatsapp-post-turn-decision.ts`.
- The new decision layer loads current lead state and future confirmed booking state, applies real-estate lead scoring, normalizes durable status and score, decides handoff, decides booking-intent policy state, sets automation status, exposes routing/follow-up/AI-call consideration, triggers CRM sync when app policy accepts qualification, and records timeline events.
- `src/lib/services/whatsapp-agent.ts` now calls `applyWhatsAppPostTurnLeadDecision` before reply send and `applyWhatsAppPostReplyAutomationDecision` after reply send.
- `src/lib/services/whatsapp-agent.ts` no longer contains `booking_auto_repair`, `repairMissingWhatsAppBookingToolResult`, `createAutomaticBookingToolRecord`, `shouldAutoBookFromQualification`, `bookCustomerAppointment`, `enrollDefaultFollowUpSequence`, or `mapQualificationToAutomationStatus`.
- Successful WhatsApp turn traces now include `appPostTurnDecision`.
- Booking intent without an existing future confirmed booking becomes `BOOKING_POLICY_PENDING`; it does not create a final booking from Priya output alone.

Files changed:

- `src/lib/services/whatsapp-post-turn-decision.ts`
- `src/lib/services/whatsapp-agent.ts`
- `test/whatsapp-agent-production-contract.test.cjs`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/v3-production-architecture/05-whatsapp-agent-contract.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`
- `docs/12-source-code-ai-agent-calling-tool-audit.md`

Runtime impact:

- High.
- Priya no longer creates final booking state through a hidden WhatsApp repair branch.
- Durable post-turn workflow is now centralized in the app-owned decision layer, while outbound WhatsApp send, queue leasing, webhook intake, booking service internals, AI calling, consultant routing policy, and database schema were not intentionally changed.

Risk:

- Booking intent now needs the later booking policy/operations phase to decide slots and final booking creation.
- The downstream WhatsApp runtime still uses `QualificationResult` as a compatibility adapter around reply cleanup, fast paths, and existing routing inputs.
- Dashboard lead/conversation pages do not yet show the full app post-turn decision inline.

Validation:

- `node --test test/agent-identity-prompt.test.cjs test/dashboard-truth-cleanup.test.cjs test/ai-runtime-test-button.test.cjs test/whatsapp-agent-production-contract.test.cjs test/priya-contract-memory.test.cjs test/whatsapp-direct-advisor.test.cjs test/whatsapp-fast-path.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

Follow-up:

- Phase 4 should productize unified memory visibility before changing worker dispatch or AI calling.

## 2026-05-27 09:23 IST - Voice Booked Guard And Immediate Call-Result Dispatch

Decision status:

- Implemented.

Decision:

- Block voice-provider booked finality unless the app has a future confirmed booking record.
- Make Vapi and Bolna call-result webhooks dispatch queued automation jobs immediately after enqueue.

Previous state:

- `finalizeAiCallOutcome` mapped `bookingScheduled=true` or outcome `BOOKED` directly to lead status `BOOKED`.
- The Vapi-specific lead-status route had its own database writer separate from the shared AI-calling operation layer.
- Bolna could set the lead `BOOKED` before attempting booking creation.
- Vapi/Bolna webhooks queued result-processing jobs but did not request immediate worker execution.

New state:

- `src/lib/services/ai-call-outcome-policy.ts` owns the first shared voice outcome decision rule.
- `finalizeAiCallOutcome` records an app decision and keeps booking claims without a booking record as interested/active.
- `updateLeadStatus` can only accept `BOOKED` when a future confirmed booking exists; provider-facing status tool schemas no longer expose `BOOKED`.
- `src/app/api/vapi/tools/lead-status/route.ts` delegates to `executeAICallingToolRequestBody("lead-status", ...)`.
- Vapi and Bolna callback processors only complete booked state after booking creation succeeds; failures keep the lead interested/active and write timeline/metadata.
- `src/lib/automation/dispatch.ts` dispatches queued jobs through Inngest when configured, with cron kick fallback.
- Vapi and Bolna webhooks call the dispatch helper after enqueue.

Risk:

- Full provider-neutral call normalization is still not complete; Vapi and Bolna still derive outcomes in separate files.
- Worker health is still not fully visible in the dashboard.

Validation:

- `node --test test/ai-calling-contract.test.cjs test/ai-call-webhook-dispatch.test.cjs` passed.
- `npm test` passed.
- `npx tsc --noEmit --pretty false` passed.

## 2026-05-27 12:52 IST - Unified Memory Operator View

Decision status:

- Implemented.

Decision:

- Productize unified memory visibility before changing more runtime ownership.
- Build one dashboard memory read model from the existing interaction memory loader instead of creating another memory source.

Previous state:

- Priya received compact memory during a WhatsApp turn.
- Durable lead memory and interaction memory existed in the database.
- Lead Detail and Conversation Detail did not expose what Priya or a human operator should remember.
- AI Trace Detail stored compact memory diagnostics but only exposed them inside raw JSON diagnostics.

New state:

- Added `src/lib/lead-memory-dashboard-view.ts` as a bounded read model for dashboard memory visibility.
- `src/lib/lead-interaction-memory.ts` now returns durable memory refresh and last-interaction timestamps.
- `src/app/api/leads/[id]/route.ts` and `src/app/api/conversations/[id]/route.ts` return `memoryView`.
- `src/components/memory/lead-memory-panel.tsx` renders Priya memory, known preferences, open questions, handoff brief, recent context, refresh state, and hashed session key.
- Lead Detail and Conversation Detail render the memory panel.
- AI Trace Detail renders compact Priya memory as a first-class section.

Files changed:

- `src/lib/lead-memory-dashboard-view.ts`
- `src/lib/lead-interaction-memory.ts`
- `src/app/api/leads/[id]/route.ts`
- `src/app/api/conversations/[id]/route.ts`
- `src/components/memory/lead-memory-panel.tsx`
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
- `src/app/(dashboard)/dashboard/conversations/[id]/page.tsx`
- `src/components/ai-traces/trace-detail-client.tsx`
- `test/unified-memory-dashboard-view.test.cjs`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/v3-production-architecture/06-unified-memory.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`

Runtime impact:

- Medium dashboard/API impact.
- No change to WhatsApp reply runtime, Priya prompts, tool execution, memory refresh writer, database schema, queue dispatch, AI calling, bookings, provider webhooks, or consultant routing.

Risk:

- Lead and conversation detail pages now perform one additional bounded memory read.
- Memory rebuild and full-refresh scheduling are still not implemented.

Validation:

- `node --test test/unified-memory-dashboard-view.test.cjs` passed.
- `npm test` passed.
- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npx next build` passed.
- `git diff --check` passed with line-ending warnings only.
- `npm run build` reached `prisma generate` first and hit a Windows `EPERM` rename file-lock on the Prisma query engine while Node processes were running; the actual Next production build was verified separately with `npx next build`.

## 2026-05-27 13:14 IST - Completed Phase 4 Unified Memory Recovery

Decision status:

- Implemented.

Decision:

- Finish Phase 4 instead of leaving memory as a read-only dashboard panel.
- Add one workspace-scoped operator rebuild action for a lead.
- Surface memory refresh failures in lead memory panels and Control Room.
- Keep light refresh as the live-path default and expose full refresh only as an explicit operator action until worker dispatch is made authoritative.

Previous state:

- Lead Detail, Conversation Detail, and AI Trace Detail could show memory.
- Operators could not rebuild memory from the dashboard.
- Memory refresh failures were mostly logs, not dashboard recovery state.
- Control Room did not show memory missing/stale/failure counters.

New state:

- `POST /api/leads/[id]/memory/rebuild` rebuilds one lead's memory in light or full mode after workspace ownership verification.
- Successful rebuilds write lead timeline events and audit logs.
- Failed rebuilds write lead timeline failure events, audit logs, and return the latest memory view when possible.
- Background `refreshLeadMemory` failures write `MEMORY_REFRESH_FAILED` timeline events.
- `getLeadMemoryDashboardView` exposes `READY`, `MISSING`, `STALE`, or `FAILED`, supported rebuild modes, and latest failure details.
- `LeadMemoryPanel` exposes rebuild and full rebuild actions.
- Control Room shows missing memory, stale memory, and memory failures in the system panel.
- The user preference to complete touched production paths was added to the repo agent guide.

Files changed:

- `src/lib/lead-memory-health.ts`
- `src/lib/automation/memory.ts`
- `src/lib/lead-memory-dashboard-view.ts`
- `src/app/api/leads/[id]/memory/rebuild/route.ts`
- `src/lib/audit.ts`
- `src/components/memory/lead-memory-panel.tsx`
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
- `src/app/(dashboard)/dashboard/conversations/[id]/page.tsx`
- `src/app/api/dashboard/route.ts`
- `src/app/(dashboard)/dashboard/page.tsx`
- `test/unified-memory-dashboard-view.test.cjs`
- `AGENTS.md`
- `discussion.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `docs/v3-production-architecture/06-unified-memory.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`

Runtime impact:

- Medium dashboard/API impact.
- No database schema change.
- No change to WhatsApp webhook intake, Priya prompt contract, outbound send, queue leasing, provider callbacks, booking policy, or consultant routing policy.

Risk:

- Full memory rebuild can take longer because it may use the configured LLM when available.
- Dashboard memory health uses existing tables and degrades counters to zero/missing if memory health queries fail.
- Scheduled full refresh is intentionally deferred to the worker/reliability scope so it does not create another background execution path before dispatch ownership is cleaned up.

Validation:

- `node --test test/unified-memory-dashboard-view.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

## 2026-05-27 15:39 IST - Implemented Phase 5 Worker Dispatch Cutover

Decision status:

- Implemented for worker dispatch ownership.

Decision:

- Make Inngest the default primary automation dispatch path.
- Keep database automation jobs as the durable source of truth.
- Keep cron POST as explicit fallback/recovery, not the hidden default.
- Route WhatsApp, Vapi, Bolna, and due lead-routing jobs through one shared dispatch boundary.
- Record dispatch and worker-run metadata on jobs so dashboard health can show worker reality.
- Correct the visible risk that future routing jobs could be accidentally dispatched early by ensuring routing dispatch only happens for pending jobs whose `runAt` is due.

Previous state:

- WhatsApp webhook had route-local Inngest and cron dispatch logic.
- Vapi and Bolna used a shared dispatch helper.
- Lead-routing jobs could be queued without requesting immediate dispatch when they were due now.
- Cron queue kick lived in the worker runner module, which made shared dispatch harder to reuse without circular imports.
- Dashboard health did not expose active worker mode, last dispatch, last worker run, or recovery sweep visibility.

New state:

- `src/lib/automation/dispatch.ts` is the shared immediate dispatch boundary.
- `src/lib/automation/queue-kick.ts` owns the secured cron POST fallback request.
- `src/lib/automation/runner.ts` re-exports the queue kick for existing callers but no longer owns that code.
- `src/lib/automation/whatsapp-queue-policy.ts` defaults dispatch to Inngest unless `AUTOMATION_DISPATCH_PROVIDER=cron`.
- WhatsApp webhook dispatches queued AI jobs through `dispatchAutomationJobsImmediately`.
- Vapi and Bolna continue using `dispatchAutomationJobImmediately`.
- Deterministic lead-routing dispatches pending due jobs immediately and leaves future jobs for sweep.
- `src/lib/automation/jobs.ts` records worker-run metadata on automation job payloads.
- `src/lib/automation/runtime-status.ts` reads worker mode, readiness, last dispatch, last worker run, and last recovery sweep.
- Dashboard and automation health APIs return worker runtime status.
- Control Room shows worker mode, last dispatch, and last recovery sweep.
- `src/lib/automation/README.md` documents the worker ownership model.

Files changed:

- `src/lib/automation/dispatch.ts`
- `src/lib/automation/queue-kick.ts`
- `src/lib/automation/runtime-status.ts`
- `src/lib/automation/README.md`
- `src/lib/automation/jobs.ts`
- `src/lib/automation/runner.ts`
- `src/lib/automation/whatsapp-queue-policy.ts`
- `src/lib/services/lead-routing.ts`
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/automation/health/route.ts`
- `src/app/api/dashboard/route.ts`
- `src/app/(dashboard)/dashboard/page.tsx`
- `test/whatsapp-queue-policy.test.cjs`
- `test/whatsapp-production-queue-pipeline.test.cjs`
- `test/worker-dispatch-cutover.test.cjs`
- `AGENTS.md`
- `ARCHITECTURE.md`
- `DECISIONS.md`
- `CHANGELOG.md`
- `CONTEXT.md`
- `discussion.md`
- `docs/v3-production-architecture/11-reliability-and-observability.md`
- `docs/v3-production-architecture/12-build-cutover-plan.md`

Runtime impact:

- High reliability impact.
- Urgent webhook-created jobs and due routing jobs now use one primary dispatch boundary.
- Inngest is now the default path; cron-primary deployments must explicitly set `AUTOMATION_DISPATCH_PROVIDER=cron`.
- No database schema, retry count, dead-letter, Priya prompt, booking, or voice outcome state-machine change was made in this slice.

Risk:

- Deployments without Inngest keys will show fallback/not-ready worker status. If `CRON_SECRET` is present, cron fallback can still request processing.
- Empty sweep runs are not durably heartbeated because there is no existing worker heartbeat table; dashboard shows last recovery sweep only when a job was processed by a sweep/recovery source.
- Full dead-letter retry/cancel and provider-event replay remain for the reliability control-room scope.

Validation:

- `node --test test/whatsapp-queue-policy.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/ai-call-webhook-dispatch.test.cjs test/worker-dispatch-cutover.test.cjs` passed.
- `npm test` passed.
- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npx next build` passed.
- `git diff --check` passed with line-ending warnings only.
- `npm run build` is still blocked at `prisma generate` by the known Windows Prisma query-engine DLL file lock while another Node/Prisma process is active; the Next production build was verified separately.

## 2026-05-27 16:35 IST - Implemented Phase 6 Reliability Control Room

Decision status:

- Implemented for operator recovery actionability.

Decision:

- Build recovery controls beside the automation worker instead of changing core job execution.
- Keep the durable database job as the recovery unit.
- Require workspace admin access for recovery read/actions.
- Make retry idempotency-aware by resetting the existing deduped job to `PENDING` instead of creating a duplicate job.
- Make cancel safe by refusing active leases.
- Make provider replay respect provider event dedupe by first reusing a linked job; if no linked job exists, only Vapi/Bolna can create one static deduped replay job.
- Block unlinked WhatsApp provider replay because replaying the original Meta webhook without the linked automation job can duplicate or misapply side effects.

Previous state:

- Control Room showed basic queue/provider/memory/worker counts.
- Operators could see dead letters and provider failures but could not act from the dashboard.
- Provider event replay did not exist.
- Admin-only recovery audit events did not exist.

New state:

- Added `src/lib/automation/recovery.ts`.
- Added `GET /api/automation/recovery`.
- Added `POST /api/automation/jobs/[jobId]/retry`.
- Added `POST /api/automation/jobs/[jobId]/cancel`.
- Added `POST /api/automation/provider-events/[eventId]/replay`.
- Added `src/components/dashboard/reliability-control-room.tsx`.
- Dashboard Control Room now shows queue state by job type, oldest due pending job, dead-letter jobs, failed/pending provider events, affected lead links, trace links, worker timestamps, and reply P95.
- Retry resets linked provider events and traces back to pending/queued where present, records lead timeline, writes audit through the route, and dispatches through the shared dispatch boundary.
- Cancel marks safe jobs cancelled, refuses active leases, records linked provider/trace state, records lead timeline, and writes audit through the route.
- Provider replay writes audit, records lead timeline when a lead is known, and dispatches through the shared dispatch boundary.

Files changed:

- `src/lib/automation/recovery.ts`
- `src/app/api/automation/recovery/_utils.ts`
- `src/app/api/automation/recovery/route.ts`
- `src/app/api/automation/jobs/[jobId]/retry/route.ts`
- `src/app/api/automation/jobs/[jobId]/cancel/route.ts`
- `src/app/api/automation/provider-events/[eventId]/replay/route.ts`
- `src/components/dashboard/reliability-control-room.tsx`
- `src/app/(dashboard)/dashboard/page.tsx`
- `src/lib/audit.ts`
- `src/lib/automation/README.md`
- `test/reliability-control-room.test.cjs`

Runtime impact:

- Medium dashboard/API impact.
- No database schema change.
- No core worker lease/process/retry algorithm change.
- Recovery actions can dispatch jobs immediately through the existing dispatch boundary.

Risk:

- Provider replay remains intentionally limited. Unlinked WhatsApp provider events are not replayed because the safe replay unit is the linked automation job.
- Empty sweep heartbeat proof still needs a durable heartbeat mechanism.
- The Control Room is not yet a full per-lead incident timeline.

Validation:

- `node --test test/reliability-control-room.test.cjs` passed.
- `npx tsc --noEmit --pretty false` passed.

## 2026-05-28 13:35 IST - Production WhatsApp Reply Latency Repair

Decision status:

- Implemented and production configuration repaired.

Decision:

- Keep the app-owned worker as the normal WhatsApp automation path.
- Do not restore Inngest or a second worker owner.
- Keep outbound idempotency at the provider boundary with `OutboundMessage.dedupeKey`.
- Send and persist the lead-facing WhatsApp reply before post-reply maintenance work.
- Treat lead updates, automation state, routing, final trace success, and memory refresh as post-reply maintenance after Meta delivery is claimed.
- Keep trace progress useful but best-effort; trace writes must not block the lead-facing reply path for multiple seconds.
- Route simple calendar day/date questions through a deterministic app fast path instead of calling the LLM.

Previous state:

- Production was running code that expected `OutboundMessage.dedupeKey`, but the production database did not have the column yet.
- Vercel production did not have `AUTOMATION_WORKER_SECRET`, so webhook queue kicks could fail and cron/recovery became the fallback path.
- GitHub scheduled cron did not have `CRON_TARGET_URL` or `CRON_SECRET`, so recovery cron failed before calling the app.
- A real production trace showed the WhatsApp job spending most of the function window before Meta send: config/context loading, trace writes, Priya model/tool call, then app post-turn decision before the reply.

New state:

- Production Prisma migration `20260528164500_add_outbound_message_dedupe_key` is applied.
- Vercel production has a rotated `AUTOMATION_WORKER_SECRET`.
- Stale `INNGEST_*` and `AUTOMATION_DISPATCH_PROVIDER` production env keys were removed.
- GitHub Actions cron secrets were set.
- `src/lib/services/whatsapp-agent.ts` sends the WhatsApp reply before app post-turn maintenance.
- Trace prepared/progress writes use short best-effort blocking budgets.
- Simple day/date questions use a deterministic qualification reply and skip knowledge prefetch.

Files changed:

- `src/lib/services/whatsapp-agent.ts`
- `test/whatsapp-agent-production-contract.test.cjs`
- `CONTEXT.md`
- `CHANGELOG.md`
- `architectural_decisions.md`
- `discussion.md`

Runtime impact:

- High WhatsApp runtime impact, intentionally scoped to the critical reply path.
- New inbound webhook jobs should be kicked through the app worker immediately.
- If post-reply maintenance fails after Meta send, the user reply is not retried as a duplicate; the failure remains visible through logs/trace.
- Simple temporal questions now bypass the LLM, reducing latency and provider cost for that class of message.

Validation:

- Production migration status reports schema up to date.
- Production worker endpoint returned `mode: app_worker` for an exact nonexistent-job auth probe.
- `npx tsc --noEmit --pretty false` passed.
- `node --test test/whatsapp-agent-production-contract.test.cjs test/whatsapp-production-queue-pipeline.test.cjs test/worker-dispatch-cutover.test.cjs` passed.
- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
- `git diff --check -- src/lib/services/whatsapp-agent.ts test/whatsapp-agent-production-contract.test.cjs` passed.

## 2026-05-29 14:52 IST - Dashboard Role Surface Split

Decision status:

- Implemented locally.

Decision:

- Super admin can see every dashboard surface.
- Workspace admin should see business operations and consultant-facing value, not internal system machinery by default.
- Consultant work remains under `/consultant`.
- Internal workspace system pages under `/dashboard` are super-admin-only at the layout/navigation layer: agents, AI traces, prompt preview, API keys, notifications, and follow-up rules.
- Workspace admin settings keep readiness, workspace, WhatsApp, and Chat Assistant. Call Assistant, CRM Sync, and Architecture are super-admin-only tabs.

Previous state:

- Workspace admin dashboard mixed agency work with platform/system controls, making the app harder for a real estate agency operator to understand.
- The overview page presented worker/system health beside sales metrics for every admin.
- Settings exposed too many internal configuration tabs to workspace admins.

New state:

- `src/lib/dashboard-access.ts` centralizes dashboard access decisions.
- `src/lib/permissions.ts` exposes `requireSuperAdminApiAccess` for backing internal APIs.
- Dashboard shell sections are Sales, Content, Setup, and System. System entries are visible to super admin only.
- Admin overview focuses on leads, bookings, consultants, project readiness, and handoffs.
- Super admin overview keeps reliability control room, live activity, system health, and internal quick links.
- Internal dashboard APIs for agent internals, traces, prompt preview, API keys, follow-up rules, automation recovery/health, CRM setup/sync, and Vapi metadata reject non-super-admin users.
- `/api/dashboard` no longer builds or returns system health payloads for workspace admins.
- `/api/settings` no longer returns calling or architecture internals to workspace admins.

Runtime impact:

- Medium dashboard/navigation impact.
- No database schema change.
- No worker, WhatsApp, voice, or provider runtime change.

Risk:

- The role split is code-enforced, but visual browser verification of every affected dashboard surface is still pending.

Validation:

- `git diff --check` passed.
- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- `npm test` passed.
- `npm run build` passed.

## 2026-06-13 18:07 IST - Product Messaging and Vision Reframing

Decision status:

- Implemented locally.

Decision:

- Reframe the product vision and messaging as a 'passive income generator, riding the AI era'.
- Update explicit user-facing surfaces (README, app layout metadata) to align with this vision.
- Focus the value proposition on generating passive income automatically using AI-powered lead qualification, automated follow-ups, and meeting bookings.

Previous state:

- The app was framed strictly as an "Intelligent Lead Qualification & Follow-Up System".
- The metadata description focused on qualifying leads and booking meetings without mentioning income generation.

New state:

- `src/app/layout.tsx` title changed to "LeadFlow AI — Passive Income Generator, Riding the AI Era".
- `src/app/layout.tsx` description updated to emphasize automatic passive income generation.
- `README.md` title and introduction paragraph rewritten to center the passive income and AI era narrative.

Files changed:

- `src/app/layout.tsx`
- `README.md`
- `architectural_decisions.md`

Runtime impact:

- Low impact. This is a text/metadata change on the frontend and documentation only.
- No database schema or backend logic changes.

Risk:

- Minimal technical risk. Purely a messaging update.

Validation:

- Text reviewed against user request.
- `npm run build` will verify that metadata changes do not break the Next.js build.

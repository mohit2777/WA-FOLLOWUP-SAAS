# Architecture

Last updated: 2026-05-29

Canonical current walkthrough:

- `docs/11-current-system-plain-language-walkthrough.md`

Canonical AI/chatbot audit:

- `docs/12-source-code-ai-agent-calling-tool-audit.md`

Current target model:

1. WhatsApp webhook receives Meta event.
2. App verifies workspace ownership by phone number configuration and signature.
3. App stores provider event, lead, conversation, and message.
4. App creates/leases a durable automation job.
5. App loads only the context needed for the turn, including compact session memory keyed by workspace plus lead phone.
6. Priya receives the session memory before replying, can execute bounded live tools when needed, then finalizes a small structured result: reply, collected data, summary, score/status signal, confidence, and handoff signal.
7. App validates every live tool side effect: lead-context lookup, knowledge lookup, workspace image staging, or human handoff.
8. App claims an outbound reply idempotency record keyed by workspace plus inbound WhatsApp message ID, then sends WhatsApp reply or media through the configured outbound provider: Meta Cloud API or YCloud Direct API.
9. App queues `PROCESS_WHATSAPP_POST_REPLY` after the reply; that job computes durable lead status, score, routing, follow-up, AI call timing, booking progression, consultant assignment, CRM sync, memory refresh, and final trace success without sending another WhatsApp reply.
10. Important due jobs dispatch through the shared automation dispatch layer. WhatsApp webhook-created AI jobs use after-response scheduling only to request a separate deferred app-worker invocation; non-WhatsApp immediate/recovery paths can still use the same secured app-owned worker endpoint. Cron remains for scheduled sequence work and recovery sweep.
11. Dashboard exposes state, traces, failures, worker mode, dispatch timestamps, worker run timestamps, recovery sweep visibility, and recovery points.
12. Operators can inspect and rebuild one lead's memory; memory failures are surfaced through timeline records and Control Room health.
13. Admins can recover stuck automation work from Control Room by retrying deduped failed/dead-letter jobs, cancelling safe queued jobs, and replaying provider events through the durable job queue.
14. Vapi, Bolna, and live voice tool finalization feed one provider-neutral voice outcome policy. That policy owns final call outcome, durable lead status, booking finality, handoff, timeline, memory refresh, and routing.
15. Booking operations flow through `src/lib/services/booking.ts`. Dashboard/API routes may create, confirm, cancel, complete, no-show, or reschedule bookings only by delegating to that service so lead status, timeline, memory, routing, calendar visibility, and CRM sync stay consistent.
16. Consultant routing and handoff operations flow through `src/lib/consultants.ts`. The automatic policy remains least-loaded active consultant, while the dashboard now exposes routing policy, capacity metadata, handoff claim/accept/resolve actions, assignment history, fairness, and consultant performance.
17. Knowledge operations flow through `src/lib/services/knowledge.ts`. Dashboard/API routes may list, test-search, update, reprocess, disable, or delete documents only by delegating to that service.
18. Business asset operations flow through `src/lib/business-assets.ts`. Dashboard/API routes may list, test-search, update, replace, disable, delete, and send assets only through that service so workspace ownership, storage, usage tracking, timeline, outbound messages, and memory stay consistent.
19. Settings readiness flows through `src/lib/settings-readiness.ts`. Settings reads one workspace readiness report and does not duplicate readiness calculations across dashboard components.
20. Dashboard access is split by operator surface: `/admin` for platform/super-admin work, `/dashboard` for workspace owner/admin work, and `/consultant` for linked consultant work.
21. Inside `/dashboard`, workspace admins see sales/content/setup operations while super admins also see internal system pages such as agent internals, AI traces, prompt preview, API keys, notifications, and follow-up rules.
22. Backing APIs for internal dashboard surfaces must reject non-super-admin users, not only hide the page in navigation.

Current cleanup rule:

- The recovery read model is the single source for Control Room and automation health queue/dead-letter/latency visibility. Do not reintroduce parallel dead-letter summary helpers or retired WhatsApp tool labels.
- Voice provider adapters may parse provider payloads, but they must not own final lead workflow state. Do not reintroduce provider-specific lead-status, booking-finality, timeline, memory, or routing writers in `vapi-events.ts` or `bolna-events.ts`.
- Consultant routes and pages should not write handoff lifecycle state directly. Handoff claim, accept, resolve, routing metrics, and capacity interpretation belong in `src/lib/consultants.ts`.
- Do not reintroduce `src/lib/services/pipeline.ts` as a catch-all facade. Import the real owner service directly.
- Do not reintroduce Inngest dispatch or a second normal reply path. WhatsApp webhook-created jobs should go through `dispatch.ts` into an after-response deferred app-worker request, non-WhatsApp/recovery dispatch can use `/api/automation/worker`, and duplicate external sends must be blocked before calling providers.
- Do not put post-reply lead maintenance back inside `handleIncomingMessage`. The inbound job sends/queues only; `src/lib/services/whatsapp-post-reply-maintenance.ts` owns post-reply app workflow.
- Do not prefetch rich memory or knowledge on every WhatsApp reply turn. The app should preload compact context, select Priya's available live tools per turn, and require the finalizer.
- Do not reintroduce old mixed workspace dashboard pages for platform admin, simulator, or consultant work under `/dashboard`.
- Do not put internal app-bound system machinery back into the normal workspace admin sidebar unless it is converted into a safe business operation.
- Do not expose hidden super-admin surfaces through workspace-admin API responses.

Do not let the chatbot agent become the workflow owner.

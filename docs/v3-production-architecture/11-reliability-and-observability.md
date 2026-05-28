# 11 - Reliability And Observability

Date: 2026-05-26
Timezone: Asia/Kolkata
Status: Source-based architecture doc

Update 2026-05-28: The active implementation no longer uses Inngest. The database `AutomationJob` queue remains the source of truth, WhatsApp webhook-created AI jobs use after-response scheduling only to request a separate deferred `/api/automation/worker` invocation, `/api/automation/worker` remains the secured endpoint for recovery and non-WhatsApp immediate dispatch, cron remains for scheduled sequence work and recovery sweep, and WhatsApp chatbot replies claim `OutboundMessage.dedupeKey` before Meta sends.

This document explains how the current app receives external events, queues work, processes background jobs, retries failures, records traces, surfaces health, and where latency or reliability can break.

This doc directly answers the earlier question about Inngest and background workers:

Yes, this app needs reliable background processing. The current app already has a serious queue foundation. The problem is that the dispatch model is split across cron, Inngest, webhook kick requests, and scheduled sweeps. Production should keep one authoritative worker path and make every external event enter that path consistently.

## 1. Reliability Goal

This app is a lead-conversion system. The important events are:

- WhatsApp message received.
- WhatsApp delivery status received.
- AI reply generated.
- AI reply sent.
- Human handoff requested.
- AI call started.
- AI call result received.
- Booking created.
- Follow-up sequence advanced.
- CRM sync triggered.

These events cannot depend on one live request staying alive until everything finishes.

The production rule is:

Webhook receives the event quickly, stores it durably, creates or updates the lead state, queues the next work item, and returns fast. A worker processes the heavy work separately with retries, leases, idempotency, and trace visibility.

The current app mostly follows this for WhatsApp. It is less consistent for call-result dispatch.

## 2. Current Reliability Building Blocks

The app currently has these reliability pieces:

- Automation job table.
- Job status lifecycle.
- Job priority.
- Scheduled run time.
- Lease expiry.
- Retry count.
- Max attempts.
- Deduplication key.
- Dead-letter state.
- Provider event table.
- Provider event deduplication.
- Agent turn traces.
- Lead timeline events.
- Outbound message records.
- Automation health endpoint.
- Dashboard activity endpoint.
- AI traces pages.
- Admin system health endpoint.
- Cron processing route.
- Inngest processing route.

This is not a toy foundation. The app has many production-grade primitives already.

The issue is that the primitives are not yet organized into one clean operating model.

## 3. Current Automation Job Model

An automation job is a durable background work item.

The job can represent:

- Process inbound WhatsApp message.
- Apply lead routing.
- Advance sequence.
- Send WhatsApp message.
- Start Vapi call.
- Process Vapi result.
- Start AI call.
- Process AI call result.
- Attempt booking.
- Sync template status.
- Reconcile WhatsApp message.
- Reconcile Vapi call.
- Sync CRM.

Job statuses:

- Pending.
- Leased.
- Cancelled.
- Succeeded.
- Failed.
- Dead letter.

Important job fields:

- Workspace.
- Lead.
- Type.
- Priority.
- Run time.
- Lease expiration.
- Attempts.
- Max attempts.
- Deduplication key.
- Payload.
- Last error.

This gives the app a durable work queue in the database.

## 4. Current Queue Processing

The worker process does this:

1. Recover expired leases.
2. Compact older pending inbound WhatsApp jobs for the same lead.
3. Lease due jobs.
4. Process leased jobs.
5. Mark success.
6. On failure, schedule retry or dead-letter the job.

The leasing system tries to prevent two jobs for the same lead from running at the same time.

The worker also groups jobs by workspace and lead, then interleaves work across workspaces. This prevents one busy workspace from starving another workspace.

The worker can drain additional due jobs for the same lead after processing one job. This helps reduce latency when a lead has a small chain of due jobs.

This is a good base.

## 5. Current Retry And Dead-Letter Behavior

When a job fails:

1. The attempt count increases.
2. The error is saved.
3. If attempts remain, the job returns to pending.
4. Retry is delayed by a small increasing delay.
5. If no attempts remain, the job becomes dead letter.
6. If the job is attached to an AI trace, the trace is marked failed.
7. If the job is attached to a provider event, the provider event is marked failed.
8. If the job belongs to a lead, the app writes a timeline event explaining the failure.

This is good.

The production gap is dashboard actionability:

- Current implementation note, 2026-05-27: Control Room now has an admin-only reliability panel with queue state by job type, oldest due pending jobs, dead-letter jobs, provider events, affected lead links, trace links, last worker run, and reply P95.
- Admins can retry failed/dead-letter jobs, cancel safe queued/failed/dead-letter jobs, and replay provider events through the durable queue.
- Cleanup note, 2026-05-27: the automation health endpoint now uses the same recovery read model instead of a separate dead-letter summary helper. Keep recovery visibility in one place.
- Remaining gap: there is still no full per-lead incident timeline that joins every provider event, job, trace, outbound send, and state transition on one page.

## 6. Current WhatsApp Inbound Path

Current WhatsApp inbound flow:

1. Meta sends webhook.
2. App verifies the webhook.
3. App records the provider event.
4. App normalizes the inbound message.
5. App creates or updates the lead.
6. App creates or updates the conversation.
7. App saves the user message.
8. App marks the WhatsApp message as read and can request typing indicator.
9. App updates automation state.
10. If AI is enabled and the message is eligible, app creates an agent trace.
11. App queues a process-inbound-message job.
12. App attaches the job to the trace.
13. App supersedes older pending inbound jobs for the same lead.
14. App records a lead timeline event.
15. App dispatches the queue through either Inngest or cron kick.
16. Worker later runs Priya and sends the reply.

This is close to the right production design.

Important detail:

The webhook does not import or call the WhatsApp AI agent inline. Tests assert this. That is correct.

## 7. WhatsApp Queue Dispatch Reality

The WhatsApp webhook currently supports two dispatch modes:

- Cron kick mode.
- Inngest event mode.

Cron kick mode:

- Webhook creates jobs.
- Webhook sends a secured request to the cron automation endpoint.
- The cron endpoint leases and processes jobs.

Inngest event mode:

- Webhook creates jobs.
- Webhook sends Inngest events with job IDs.
- Inngest leases and processes those jobs.

If Inngest is configured but missing its event keys, the app falls back to cron kick if cron secret exists.

If neither dispatch path is configured, the webhook returns an error after recording queue failure diagnostics.

This is good because the app does not silently pretend processing will happen if no worker path is available.

## 8. Current AI Call Result Path

Vapi and Bolna webhooks both:

1. Verify the webhook.
2. Ignore irrelevant or partial events.
3. Build an external event ID.
4. Record provider event.
5. Ignore duplicate provider events.
6. Queue a call-result processing job.
7. Return queued.

This is durable.

Previous weak part:

Vapi and Bolna webhooks did not dispatch an immediate Inngest event or kick the cron queue after queuing the result job. That meant call result latency depended on the scheduled sweep or external cron.

Current implementation note, 2026-05-27:

`src/lib/automation/dispatch.ts` now provides the shared immediate dispatch boundary for webhook-created jobs and due routing jobs. Inngest is the default primary dispatch mode. Vapi, Bolna, WhatsApp, and due lead-routing jobs call the shared boundary after the job is stored. If Inngest is selected but unavailable, the result is recorded on the job payload and cron POST is used only as configured fallback/recovery when `CRON_SECRET` exists.

`src/lib/automation/runtime-status.ts` reads recent dispatch and worker-run metadata so dashboard health can show active worker mode, last dispatch, last worker run, and last recovery sweep.

Production target:

Every webhook that queues important work should also dispatch that job to the authoritative worker path immediately, with a scheduled sweep only as backup.

## 9. Current Inngest Setup

The app has an Inngest route and two automation functions:

- Process queued automation job.
- Sweep due automation jobs.

The queued-job function:

- Receives an automation job event.
- Uses job ID idempotency.
- Limits concurrency per lead to 1.
- Limits concurrency per workspace.
- Leases and processes exactly that job.

The sweep function:

- Runs on a cron schedule.
- Recovers expired leases.
- Processes due jobs.
- Has concurrency 1.

This is a good Inngest design.

The issue is not Inngest itself. The issue is consistency:

- WhatsApp can dispatch through Inngest.
- Vapi and Bolna currently queue jobs but rely on sweep/cron.
- Cron route can also process jobs.
- Inngest sweep can also process jobs.

Leases protect against double processing, but multiple dispatch models make the system harder to reason about.

## 10. Current Cron Setup

The cron route handles two responsibilities:

- Scheduled sequence processing.
- Automation job processing.

GET route:

- Processes due sequence enrollments.
- Sends scheduled WhatsApp messages.
- Handles template fallback logic.
- Generates follow-ups when needed.
- Processes automation jobs.
- Renews WhatsApp tokens.

POST route:

- Processes due automation jobs only.

Both require `CRON_SECRET`.

This works, but it mixes multiple operational concerns into one route.

Production target:

- Keep sequence schedule processing separate from automation worker processing.
- Keep token renewal separate from conversation job processing.
- Make each background domain visible in health.

## 11. Current Provider Event Dedupe

Provider events are stored with:

- Provider.
- External event ID.
- Event type.
- Raw payload.
- Received time.
- Processed time.
- Process status.
- Error.

The app enforces uniqueness by provider and external event ID.

This is correct. It protects against webhook retries from Meta, Vapi, or Bolna causing duplicate actions.

Current weakness:

- Current implementation note, 2026-05-27: failed and pending provider events are surfaced in the Reliability Control Room, with replay action where safe.
- Replay first reuses a linked automation job. If no linked job exists, Vapi/Bolna can create one static deduped replay job. Unlinked WhatsApp provider events are blocked because replaying them without the linked automation job can duplicate webhook side effects.
- Remaining gap: provider events are not yet shown inside a full per-lead incident timeline.

## 12. Current Agent Turn Traces

Agent turn traces record WhatsApp AI processing.

They can contain:

- Workspace.
- Lead.
- Conversation.
- Agent ID.
- Channel.
- Trigger source.
- Status.
- Provider.
- Model.
- Inbound external message ID.
- Message content.
- System prompt.
- Prompt layers.
- Conversation history.
- Runtime context.
- Knowledge matches.
- Available tools.
- Executed tools.
- Final payload.
- Final reply text.
- Diagnostics.
- Error stage.
- Error message.
- Whether direct AI fallback was used.
- Whether technical fallback was used.
- Start and completion timestamps.

This is a strong trace model.

The AI Traces page can list traces and open trace details.

Current weakness:

- Traces are focused mostly on WhatsApp AI turns.
- Voice call tools and provider callbacks are less visible through the same trace experience.
- There is no single per-lead incident timeline that joins provider event, job, trace, outbound message, and lead status change into one view.

## 13. Current Live Activity

The dashboard activity endpoint combines:

- Messages.
- Agent traces.
- Automation jobs.
- Outbound messages.
- Tool records from traces.

It returns a mixed activity feed with:

- Title.
- Severity.
- Description.
- Timestamp.
- Lead snapshot.
- Link.
- Source.

This is useful for a control-room view.

Current issue:

Some labels are misleading. For example, a process-inbound-message job can be displayed with a generic or wrong label because the activity formatter maps job types loosely.

Production target:

Activity should be business-readable:

- WhatsApp message received.
- Priya queued.
- Priya running.
- Priya replied.
- Knowledge lookup used.
- Image sent.
- Handoff requested.
- AI call scheduled.
- AI call result received.
- Booking created.
- Job failed and needs attention.

## 14. Current Automation Health

The automation health endpoint reports:

- Overall health.
- Worker active slots.
- Running agent turns.
- Configured worker slots.
- Batch size.
- Candidate scan limit.
- Lead drain limit.
- Poll interval.
- Reply SLA.
- Pending jobs.
- Leased jobs.
- Completed jobs in last hour.
- Dead letters.
- Oldest pending job age.
- P95 reply latency based on recent traces.
- Recent failures.

This is useful and practical.

Current weakness:

- It is now surfaced through Control Room counts and an admin recovery panel.
- It now shows whether cron or Inngest is currently the active dispatch path.
- It now records dispatch and worker-run timestamps on jobs, but a no-job sweep heartbeat still needs a later recovery-console phase if exact empty-sweep proof is required.
- It does not show webhook-to-reply latency end to end.

## 15. Current Admin System Health

The admin system health endpoint checks:

- Database URL.
- Direct URL.
- NextAuth secret.
- App origin consistency.
- Cron secret.
- Durable storage configuration.
- Supabase storage buckets.
- Local file records.
- WhatsApp verify token.
- WhatsApp webhook secret.
- Vapi server secret.
- Active workspace counts.

This is good deployment hygiene.

Missing:

- Inngest key status.
- Inngest route health.
- Last successful Inngest event.
- Last successful cron run.
- Failed provider event count.
- Dead-letter count by workspace.
- Queue age by job type.
- Meta Graph API reachability.
- LLM provider reachability.
- Vapi/Bolna provider reachability.

## 16. Current Worker Policy

Default worker settings:

- Worker concurrency: 20.
- Job batch size: 100.
- Lead drain limit: 5.
- Worker poll interval: 150 ms.
- WhatsApp reply SLA: 5000 ms.
- Candidate scan multiplier: 8.

These are bounded by environment variables.

This is a good sign: the app has tunable worker policy rather than hard-coded small limits.

However, the worker poll interval is only meaningful if there is a long-running worker process. On Vercel-style serverless hosting, the practical worker is cron or Inngest, not a constantly polling process.

Production target:

Choose the runtime model explicitly:

- Inngest as authoritative event worker plus sweep.
- Or external persistent worker.
- Or Vercel cron with a clear schedule and strict health checks.

Do not rely on a poll interval unless a real long-running worker process is running.

## 17. What Works Today

Realistically working:

- WhatsApp webhook stores inbound messages and queues AI processing.
- WhatsApp AI processing is not done inline in production path.
- Jobs have leases, retries, dedupe, and dead letters.
- Older pending WhatsApp inbound jobs for the same lead can be superseded.
- Provider events are deduped.
- AI traces exist for WhatsApp turns.
- Health endpoint can report dead letters and reply latency.
- Dashboard activity can show jobs, traces, messages, and outbound messages.
- Inngest functions exist for direct job processing and scheduled sweep.
- Cron endpoint can process due jobs.
- Failed jobs can write lead timeline events.

## 18. What Is Broken Or Incomplete

Broken or incomplete:

- Dispatch ownership has been cut to one shared boundary for WhatsApp, Vapi, Bolna, and due routing jobs; remaining background domains should continue to enter that boundary instead of adding route-local dispatch logic.
- Worker dispatch health and admin recovery actions are now surfaced in Control Room for queue and provider-event recovery.
- Sequence processing, automation processing, and token renewal share the same cron route.
- Dashboard retry/cancel exists for safe failed/dead-letter/queued jobs.
- Provider event replay exists where it can respect dedupe safely.
- No single lead-level incident view.
- Dashboard now shows recent worker run metadata when jobs have run, but it still does not record empty sweep heartbeats.
- No alerting when oldest pending job is too old.
- No alerting when dead letters increase.
- No alerting when P95 reply latency exceeds SLA.
- No end-to-end webhook-to-reply latency chart.
- No queue depth by job type in dashboard.
- No clear operator status for "Inngest active" versus "cron active".
- Some activity labels are too generic or misleading.

## 19. The Correct Production Worker Architecture

The production architecture should be:

1. Webhook receives event.
2. App verifies signature/secret.
3. App stores provider event.
4. App creates business records needed immediately.
5. App enqueues automation job with dedupe key.
6. App dispatches the job to the authoritative worker.
7. Worker leases the job.
8. Worker performs the work.
9. Worker records trace, timeline, outbound messages, state changes.
10. Worker marks provider event processed.
11. Sweep worker recovers missed or expired jobs.

There should be one primary dispatch path.

Recommended path:

- Use Inngest as primary event worker.
- Keep scheduled sweep as recovery.
- Keep cron route only as admin/manual fallback or for domains that are not event driven.

If not using Inngest:

- Use a real hosted worker or reliable cron every minute.
- Do not depend on webhook fire-and-forget fetch calls alone.

## 20. Should This App Use Inngest?

Yes, if the app is deployed on serverless infrastructure and needs low-latency reliable background execution.

Inngest is useful here because:

- It gives event-based job dispatch.
- It supports concurrency limits.
- It gives idempotency.
- It supports scheduled sweeps.
- It avoids relying only on webhook request lifetime.
- It fits WhatsApp reply latency better than slow cron-only processing.

But Inngest should not be half-used.

If Inngest is selected:

- WhatsApp inbound jobs should dispatch to Inngest.
- Vapi result jobs should dispatch through the shared immediate dispatch helper.
- Bolna result jobs should dispatch through the shared immediate dispatch helper.
- Important booking and routing jobs should dispatch to Inngest.
- Cron sweep should remain as backup.
- Dashboard should show Inngest dispatch health.

## 21. If Not Inngest, What Else Works?

Alternatives:

- Persistent worker process.
- Dedicated queue service.
- Vercel cron plus database queue.
- Supabase scheduled functions.

The current database queue is already usable. The missing decision is the execution engine.

For this app's current stack, the cleanest next move is:

- Make Inngest the primary worker.
- Keep database queue as source of truth.
- Keep cron sweep as recovery.
- Remove unclear inline and mixed dispatch assumptions.

## 22. Production Observability Contract

Every important event should be traceable through this chain:

Provider event received -> automation job queued -> worker leased job -> business action executed -> outbound/provider action completed -> lead state updated -> trace completed.

The dashboard should show:

- Current queue depth.
- Oldest pending job age.
- Dead-letter count.
- Failed provider event count.
- Last worker run.
- Last Inngest event.
- Last cron sweep.
- WhatsApp reply P95.
- AI provider latency.
- Tool latency.
- Provider webhook latency.
- Job retries by type.
- Leads stuck in handoff.
- Leads stuck waiting for call result.
- Leads with failed outbound delivery.

## 23. Recommended Build Order

1. Choose primary dispatch path: Inngest or cron worker.
2. Make all webhook-created jobs dispatch through that path.
3. Keep scheduled sweep as recovery only.
4. Split sequence cron and automation worker routes conceptually, even if routes stay temporarily shared.
5. Add queue control-room dashboard.
6. Add dead-letter retry and cancel actions.
7. Add provider event replay action.
8. Add end-to-end latency metrics.
9. Add alerts for queue age, dead letters, and failed provider events.
10. Add per-lead incident view.

Do not start by adding more AI logic. Reliability must first guarantee that the current jobs run quickly and visibly.

## 24. Production Rules

- Webhook should return quickly.
- Heavy AI work should never run inline inside production webhook.
- Every provider event must be idempotent.
- Every queued job must be idempotent or protected by dedupe keys.
- A job for one lead should not race another job for the same lead.
- Expired leases must recover automatically.
- Failed jobs must become visible.
- Dead letters must be actionable.
- The primary worker path must be explicit.
- Scheduled sweep is backup, not the only low-latency engine.
- Operators must be able to answer: "What is stuck and why?"

## 25. Acceptance Criteria For Production

This area is production-ready when:

- All webhook-created jobs dispatch immediately to the same worker path.
- Inngest or equivalent worker is configured and health-checked.
- Cron/sweep can recover missed jobs but is not the only processor for urgent work.
- WhatsApp reply P95 stays within configured SLA.
- Call-result processing is visible and low-latency.
- Dead-letter jobs can be retried or cancelled from dashboard. Current implementation note: admin retry/cancel exists.
- Provider events can be replayed or marked resolved. Current implementation note: safe admin replay exists; explicit mark-resolved is still not separate from cancel/retry.
- Dashboard shows queue state by job type. Current implementation note: implemented in Reliability Control Room.
- Dashboard shows last successful worker run.
- Dashboard shows failed provider events.
- Each lead shows the full chain from inbound event to reply/call/booking outcome.

## 26. Source Areas Checked

- `prisma/schema.prisma`
- `src/lib/automation/jobs.ts`
- `src/lib/automation/runner.ts`
- `src/lib/automation/process.ts`
- `src/lib/automation/worker-policy.ts`
- `src/lib/automation/whatsapp-queue-policy.ts`
- `src/lib/inngest/events.ts`
- `src/lib/inngest/functions/automation.ts`
- `src/lib/inngest/client.ts`
- `src/lib/ai/turn-trace.ts`
- `src/lib/latency-trace.ts`
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/webhooks/vapi/route.ts`
- `src/app/api/webhooks/bolna/route.ts`
- `src/app/api/cron/sequences/route.ts`
- `src/app/api/inngest/route.ts`
- `src/app/api/automation/health/route.ts`
- `src/app/api/admin/system-health/route.ts`
- `src/app/api/ai-traces/route.ts`
- `src/app/api/ai-traces/[traceId]/route.ts`
- `src/app/api/dashboard/activity/route.ts`
- `test/automation-worker-policy.test.cjs`
- `test/whatsapp-production-queue-pipeline.test.cjs`
- `test/inngest-automation-functions.test.cjs`
- `test/latency-trace.test.cjs`

## 27. Next Document

Next doc: build cutover plan.

That doc should define the implementation order for moving from the current mixed system to the cleaner production architecture without blindly restarting or deleting working parts.

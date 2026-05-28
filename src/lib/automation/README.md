# Automation Module

This module owns the database-backed worker system.

## Current Worker Ownership

- `jobs.ts` owns durable job creation, leasing, retry, dead-letter, provider-event status, lead timeline failure records, and worker-run metadata.
- `dispatch.ts` owns immediate dispatch after important jobs are queued.
- `queue-kick.ts` owns the secured cron POST fallback request only.
- `runner.ts` owns leasing and processing leased jobs.
- `process.ts` owns job-type routing into the business services.
- `runtime-status.ts` reads recent job metadata to expose worker mode, dispatch, and recovery sweep visibility to dashboard APIs.
- `recovery.ts` owns admin recovery read models and explicit operator actions: retry dead-letter jobs, cancel safe queued jobs, and replay provider events through existing job dedupe.

## Production Rule

The database job is the source of truth. Inngest is the default primary worker dispatch path. Cron POST remains a configured fallback or manual recovery path. Scheduled sweep remains recovery for missed, delayed, or expired work.

Do not add a new webhook-specific dispatch branch. Webhooks and due routing jobs should enter `dispatch.ts` after the job is durably stored.

Do not dispatch future `runAt` jobs immediately. They must wait for sweep or a due-time worker path so follow-ups and AI calls are not pulled forward.

Recovery actions must not bypass the queue. Retrying a job resets the existing deduped job to pending and dispatches it. Replaying a provider event first reuses any linked job; only Vapi/Bolna events without a linked job create one static deduped replay job. Active leases are not cancelled from the dashboard.

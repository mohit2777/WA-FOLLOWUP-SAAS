# V2 Runtime Architecture

## Target Shape

V2 runs on one lightweight Linux server.

Core pieces:

- web app
- database
- worker
- WhatsApp integration
- LLM provider
- local backups

The app and worker use the same database. The database is the source of truth. The worker is the automation engine. WhatsApp and voice providers are delivery channels, not the brain of the system.

## Main Flow

WhatsApp lead message:

1. Meta sends webhook to the app.
2. App verifies the request.
3. App finds the workspace from the WhatsApp phone number.
4. App stores the raw provider event.
5. App creates or updates the lead.
6. App stores the inbound message.
7. App creates a job for the worker.
8. App returns fast to Meta.
9. Worker leases the job.
10. Worker loads lead context.
11. Worker decides deterministic reply or Priya LLM reply.
12. Worker sends WhatsApp response.
13. Worker stores Priya's structured output.
14. Worker schedules follow-up or consultant handoff if needed.
15. Dashboard shows the current state.

## What The Webhook Does

The webhook only does intake.

It may:

- verify request
- resolve workspace
- save inbound event
- save inbound message
- enqueue job
- optionally mark the WhatsApp message as read
- return quickly

It must not:

- call Priya
- build deep context
- run follow-up logic
- trigger calls
- sync CRM
- run long tasks

## What The Worker Does

The worker owns execution.

It must:

- continuously pick due jobs
- recover stale leases
- prevent two jobs for the same lead from running at the same time
- retry temporary failures
- dead-letter permanent failures
- write heartbeat state
- update traces
- expose failure reasons to the dashboard

## Why This Shape

This avoids the failure pattern that caused blue tick but no reply.

The WhatsApp webhook can finish fast. The worker can take more time without being killed by serverless request limits. If the worker crashes, the database still has the job and another worker cycle can recover it.

## Deployment Boundary

The first self-hosted version should run as:

- one web process
- one worker process
- one database process
- one HTTPS reverse proxy
- nightly database backup

No external cron is required because delayed jobs live in the database and the worker continuously checks due jobs.

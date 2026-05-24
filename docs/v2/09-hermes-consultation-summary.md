# Hermes Consultation Summary

## Context

Hermes was asked for an honest senior cofounder-level review of the current situation.

The summary given to Hermes:

- Mohit needs a revenue-grade real estate lead-conversion SaaS.
- The current app has valuable concepts but too many patches and external-runtime compromises.
- The live failure pattern was WhatsApp read receipt without reliable reply.
- The desired target is a cheap self-hosted Linux runtime without Supabase, Inngest, Vercel cron, or n8n as core dependencies.

## Main Recommendation

Rebuild the runtime. Salvage the knowledge.

Hermes' position:

- Do not keep patching the current app as the production core.
- Do not delete blindly.
- Use the old app as a reference library until v2 proves the first revenue path.
- Build a smaller controlled machine.

## Recommended V1 Runtime

- one Linux server
- web app
- database
- always-on worker
- Postgres-backed job queue
- WhatsApp webhook as intake only
- Priya as one structured JSON reply call for normal turns
- dashboard with health and failure visibility
- no n8n/Inngest/Supabase/Vercel dependency for core runtime

## Recommended First Milestone

One agency, one WhatsApp number, one working Priya reply loop, visible in dashboard, with reliable worker processing.

Included:

- workspace setup
- WhatsApp inbound
- database job queue
- worker
- lead and message storage
- Priya JSON reply
- WhatsApp text send
- qualification storage
- lead detail
- control room
- failed job retry

Excluded:

- n8n
- Inngest
- Supabase
- Vercel serverless runtime
- sequence builder
- embeddings
- PDF upload
- full voice orchestration
- ads integrations
- billing
- advanced analytics

## Execution Order

1. Freeze current state.
2. Create v2 docs.
3. Get v1 boundary approved.
4. Build clean v2 workspace.
5. Scaffold boring runtime.
6. Implement database.
7. Implement worker before UI polish.
8. Implement WhatsApp intake.
9. Implement Priya job.
10. Implement minimum dashboard.
11. Run acceptance tests.
12. Add no-reply follow-up.
13. Add voice call trigger.
14. Deploy to one Linux server.
15. Sell with one narrow reliable demo.

## Bottom Line

The current app has useful lessons but too much accumulated scar tissue. V2 should be built around Postgres, an always-on worker, deterministic routing, and strict Priya JSON. The first goal is not a platform. The first goal is one reliable WhatsApp lead conversion loop.

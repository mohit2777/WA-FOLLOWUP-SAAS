# Project Conventions

Last updated: 2026-05-28

This repo is `WA-FOLLOWUP-SAAS`, a production lead-conversion SaaS centered on WhatsApp, Priya, automation jobs, AI calling, booking, and consultant handoff.

Read first:

- `AGENTS.md`
- `discussion.md`
- `architectural_decisions.md`
- `docs/12-source-code-ai-agent-calling-tool-audit.md`
- `docs/11-current-system-plain-language-walkthrough.md`

Current architecture direction:

- App owns durable workflow, routing, lead status, score, follow-up, AI call timing, booking finality, consultant assignment, and CRM sync.
- Priya owns lead-facing reply, extraction, summary, confidence, handoff signal, and narrow tool requests.
- Database owns durable lead memory and audit trail.
- Tools should be narrow, verified, and observable.
- Memory should be app-owned, workspace-scoped, inspectable, and recoverable from dashboard operator actions.
- Automation dispatch is app-worker-primary: database jobs are source of truth, WhatsApp webhook-created AI jobs use after-response exact-job processing, `/api/automation/worker` remains the secured worker endpoint for recovery/non-WhatsApp dispatch, and cron remains for scheduled sequence work plus recovery sweep.
- WhatsApp chatbot replies must be idempotent per workspace plus inbound WhatsApp message ID before calling Meta.
- WhatsApp post-reply lead maintenance runs as `PROCESS_WHATSAPP_POST_REPLY`; do not put durable lead/routing/memory/trace success work back into the inbound reply job.
- Automation recovery should stay admin-only and queue-owned: retry existing jobs, cancel only safe jobs, and replay provider events through deduped jobs.
- AI calling final state should stay app-owned: Vapi callbacks, Bolna callbacks, and live voice finalization feed one shared outcome policy; provider status tools are observations only.
- Knowledge operations should stay service-owned in `src/lib/services/knowledge.ts`.
- Business asset operations should stay service-owned in `src/lib/business-assets.ts`.
- Settings readiness should stay read-model-owned in `src/lib/settings-readiness.ts`.
- Avoid catch-all facades such as the removed `src/lib/services/pipeline.ts`; import the real owner service directly.

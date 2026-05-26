# Project Conventions

Last updated: 2026-05-26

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

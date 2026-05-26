# Architecture

Last updated: 2026-05-26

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
6. Priya receives the session memory before replying, then returns a small structured result: reply, collected data, summary, score/status signal, confidence, handoff signal, and narrow tool request.
7. App validates any requested side effect through the Priya tool executor: lead-context lookup, knowledge lookup, workspace image staging, or human handoff.
8. App sends WhatsApp reply or media through Meta.
9. App computes durable lead status, score, routing, follow-up, AI call timing, booking progression, consultant assignment, and CRM sync.
10. Dashboard exposes state, traces, failures, and recovery points.

Do not let the chatbot agent become the workflow owner.

# Decisions

Last updated: 2026-05-26

The active detailed decision log is `architectural_decisions.md`.

Current accepted decisions:

- Priya is one smart lightweight WhatsApp agent.
- Priya outputs lead-facing reply and understanding, not durable business decisions.
- `scoreSignal` and `statusSignal` are advisory only.
- App owns durable score/status, routing, calls, follow-ups, booking finality, consultant assignment, CRM sync, and sequence state.
- Prompt should be split into workspace-editable tone/collection guidance and app-bound output/tool contract.
- Tool surface should stay narrow: lead context lookup, knowledge lookup, image send request, human handoff request.
- Direct Priya may execute those narrow tools herself during the turn, but the app validates side effects and owns durable workflow decisions.

Record new decisions in `architectural_decisions.md`.

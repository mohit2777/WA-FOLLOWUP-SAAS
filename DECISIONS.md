# Decisions

Last updated: 2026-05-29

The active detailed decision log is `architectural_decisions.md`.

Current accepted decisions:

- Priya is one smart lightweight WhatsApp agent.
- Priya outputs lead-facing reply and understanding, not durable business decisions.
- `scoreSignal` and `statusSignal` are advisory only.
- App owns durable score/status, routing, calls, follow-ups, booking finality, consultant assignment, CRM sync, and sequence state.
- Prompt should be split into workspace-editable tone/collection guidance and app-bound output/tool contract.
- Tool surface should stay narrow: lead context lookup, knowledge lookup, image send request, human handoff request.
- Direct Priya may execute those narrow tools herself during the turn, but the app validates side effects and owns durable workflow decisions.
- Unified memory is app-owned, inspectable, and recoverable: operators can rebuild one lead's memory in light or full mode, while failures are surfaced through timeline records and Control Room health.
- Worker dispatch is app-worker-primary. Database automation jobs remain the source of truth; WhatsApp webhook-created AI jobs use after-response scheduling only to request a separate deferred `/api/automation/worker` invocation; cron is reserved for scheduled sequence work and recovery sweep.
- WhatsApp chatbot replies must claim an outbound dedupe record before calling Meta, using workspace ID plus inbound WhatsApp message ID.
- WhatsApp outbound sends use one provider-aware client boundary. Meta Cloud API remains the default provider; YCloud Direct API is supported for outbound direct sends through `sendDirectly`.
- YCloud support currently covers outbound send only. Inbound WhatsApp webhook intake remains Meta-shaped until a YCloud webhook adapter is added.
- WhatsApp post-reply lead maintenance must run through `PROCESS_WHATSAPP_POST_REPLY`, not inside the inbound reply job. Maintenance can retry; the WhatsApp reply must not be sent again.
- Reliability recovery must reuse the durable queue. Admin retry resets the existing deduped job to pending, cancel refuses active leases, and provider replay reuses a linked job or creates one static deduped Vapi/Bolna replay job.
- Control Room recovery is the canonical automation health read model. Avoid parallel dead-letter summary paths and avoid retired WhatsApp tool names in active dashboard/diagnostic code.
- AI calling final state is app-owned. Vapi callbacks, Bolna callbacks, and live voice finalization must feed `applyVoiceCallOutcome`; provider adapters must not directly own final lead status, booking finality, timeline, memory refresh, or routing.
- Voice `updateLeadStatus` is an observation tool only. Durable lead status is decided by the shared voice outcome policy.
- Voice booking creation requires `preferredDate`; provider text alone must not create an arbitrary fallback booking.
- High-risk approved work should proceed with a tight affected-area map, no duplicate replacement paths, cleanup of obsolete code in the touched scope, and records in repo memory files.
- Booking API and dashboard actions must delegate to the booking service. Do not add route-level booking status writers or duplicate booking lifecycle logic.
- Consultant routing remains least-loaded active consultant until a new policy is tested. Phase 9 adds explainability, capacity visibility, handoff claim/resolve, and performance metrics around the existing policy instead of silently changing assignment behavior.
- Consultant handoff lifecycle operations should go through `src/lib/consultants.ts`; routes can authenticate and audit, but should not become separate handoff state owners.
- Knowledge lifecycle operations should go through `src/lib/services/knowledge.ts`; routes can authenticate and audit, but should not own document processing or search behavior.
- Business asset lifecycle operations should go through `src/lib/business-assets.ts`; routes can authenticate and audit, but should not own asset search, storage replacement, send tracking, or file cleanup.
- Settings production readiness should be read from `src/lib/settings-readiness.ts`; do not scatter readiness calculations across dashboard components.
- The old `src/lib/services/pipeline.ts` catch-all facade is removed. New callers must import the service owner directly.
- Dashboard roles are split: `/admin` is platform/super-admin, `/dashboard` is workspace owner/admin, and `/consultant` is linked consultant work. Do not reintroduce old `/dashboard/admin`, `/dashboard/test`, or `/dashboard/consultant` pages.
- Workspace admins should see agency operations and consultant-facing value in `/dashboard`; internal system pages, app-bound machinery, and their backing APIs should be visible only to super admins unless deliberately promoted into a safe admin workflow.
- Bolna voice tools should be configured with provider-native snake_case custom-function names while Vapi keeps its existing camelCase tool names. The app-owned `/api/ai-calling/tools/*` endpoints stay provider-neutral.

Record new decisions in `architectural_decisions.md`.

# Current Context

## 2026-05-22 - Priya Agent Identity

- The chatbot and voice agent should present as Priya, the workspace lead-conversion advisor.
- Priya identity is enforced in the shared channel prompt overlay, so it applies even when a workspace has custom base prompt text.
- WhatsApp tool-agent contract also names Priya to keep identity present in the strict tool-calling prompt.
- Voice default prompt now names Priya; externally configured native Vapi/Bolna prompts still need to be updated manually on those provider platforms if the app is not provisioning the prompt.
- Risk note: GitNexus reports critical impact for the shared prompt layer because it feeds WhatsApp runtime, sequence follow-ups, prompt preview, voice prompts, and transparency views. No route, schema, tool, or API contract changes were made.

## 2026-05-22 - Embeddings Removed From Knowledge Runtime

- User explicitly chose to remove embeddings because target real estate workspaces will use small TXT/CSV knowledge sets where deterministic text search is lower latency and easier to operate.
- Code changes are complete locally:
  - Knowledge uploads accept TXT, CSV, and raw text only.
  - PDF knowledge upload and browser PDF extraction are disabled.
  - WhatsApp and voice tools use keyword/text search through `searchKnowledgeBaseDetailed`.
  - AI settings no longer expose or persist embedding provider/model/API key fields.
  - Prisma schema no longer contains `DocumentChunk.embedding` or AIConfig embedding fields.
- Validation passed before deployment: `npx prisma generate`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, `git diff --check`, and `npx gitnexus analyze`.
- GitNexus `detect_changes` reports critical aggregate risk because the change touches 42 files, 107 symbols, and 68 execution processes across WhatsApp, voice tools, settings, and schema.
- Code was committed as `e7777ae`, pushed to GitHub `main`, and deployed to Vercel production deployment `dpl_9fAzbDLJxpsu24EExn6FL7JNMcqe`.
- Production migration `20260522183000_remove_embeddings_from_knowledge` was applied after deployment.
- Production verification passed:
  - `AIConfig.embeddingProvider`, `AIConfig.embeddingApiKey`, `AIConfig.embeddingModel`, and `DocumentChunk.embedding` are absent.
  - Postgres `vector` extension is absent.
  - Prisma migration status reports database schema is up to date.
  - Public production root returns 200 and `/api/dashboard` redirects to login instead of raising a schema error.
- Keep `DocumentSource.PDF` enum value for legacy row compatibility. New uploads and processing reject PDF; removing the enum value safely would require a separate data cleanup.

## 2026-05-22 - Production Database Schema Repair

- Production dashboard failure was traced to Prisma error `P2022`: `Booking.consultantId` did not exist in the live Supabase/Postgres database.
- Live database already had application tables but no `_prisma_migrations` history; running `prisma migrate deploy` directly would have tried to recreate existing tables.
- Applied an idempotent repair SQL built from the consultant assignment, cancelled automation job status, and workspace ingestion hardening migrations.
- Verification passed:
  - `Consultant` table exists.
  - `Lead.assignedConsultantId`, `Lead.assignedConsultantAt`, and `Booking.consultantId` exist.
  - 19 target foreign keys and 13 workspace-consistency triggers exist.
  - Dashboard booking Prisma query and lead assigned-consultant relation query execute successfully.
  - `prisma migrate diff --from-url $DIRECT_URL --to-schema-datamodel prisma/schema.prisma --script` returns an empty migration.
  - `prisma migrate status` reports `Database schema is up to date!`.
- `DocumentChunk_embedding_hnsw_idx` was not created because `DocumentChunk.embedding` is a dimensionless vector column; this needs a separate embedding-dimension decision before adding an ANN index.
- `.env.production.local` was pulled from Vercel for the repair and must remain untracked/removed after verification.

## 2026-05-22 - Batch 1 Safe Cleanup

- Restore point before cleanup: `eb307bf Checkpoint production hardening before cleanup`.
- Scope: safe cleanup only. No structural extraction, route behavior changes, or UI behavior changes were made.
- GitNexus was refreshed before editing and used to check the `TemplateDetails` cleanup and representative API route impact.
- Batch 2 is not started. It requires explicit user approval and pre-change signatures before any structural extraction.

## 2026-05-22 - Batch 2 Structural Extraction

- Base commit before Batch 2: `6ce1ce6 chore: Batch 1 cleanup - remove dead imports, unused vars, unused params`.
- User approved Batch 2 with architecture settings skipped, no over-unification of Vapi contexts, simulator fixture dependencies flowing one way, and SettingsPage shared state kept in the parent.
- GitNexus was refreshed before editing and used to inspect impact around AI-calling routes, Vapi handlers, and prompt composition.
- Structural changes completed: shared Vapi tool handler, shared AI-calling call route, AI-calling tool route factory, provider-neutral AI-calling operations, admin customer config section handlers, shared memory prompt formatter, simulator helper split, and parent-owned SettingsPage tab render split.
- Validation: `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, and `git diff --check` passed.
- GitNexus was re-analyzed after extraction and `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS` reported critical aggregate risk from 21 tracked files, 68 changed symbols, and 92 affected processes.
- SettingsPage browser smoke reached the expected unauthenticated redirect from `/dashboard/settings` to `/`; full authenticated tab/save smoke was blocked because this checkout has no local `DATABASE_URL`, `NEXTAUTH_SECRET`/`AUTH_SECRET`, or test credentials configured.

## 2026-05-22 - Batch 3 High-Risk Refactor

- Pre-change test baseline was saved at `C:\tmp\wa-followup-batch3-pretest.txt` and passed 41/41 tests.
- GitNexus impact before editing:
  - `executeSequenceNode`: high risk; direct callers are cron sequence route, automation job processor, `startSequence`, and recursive self-call.
  - `handleIncomingMessage`: direct callers are automation job processor and WhatsApp/test simulator flows.
- Completed:
  - `src/lib/services/sequences.ts`: `executeSequenceNode` is now the orchestrator; node-type bodies live in local handlers.
  - `src/lib/services/whatsapp-agent.ts`: deterministic selection, reply send/persist, automation-state update, and trace update logic are extracted into local helpers.
  - `src/lib/ai/chat-agent.ts`: unused GitHub Copilot Responses tool-agent implementation and orphan helpers were removed.
- Validation checkpoints after each major change passed `npx tsc --noEmit` and `npm test`.
- Final validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, and `git diff --check`.
- Final test output saved at `C:\tmp\wa-followup-batch3-final-test.txt` and passed 41/41 tests.
- GitNexus was re-analyzed; `npx gitnexus detect_changes --repo WA-FOLLOWUP-SAAS` output saved at `C:\tmp\wa-followup-batch3-gitnexus-detect.txt` and reports high risk from 3 files, 35 symbols, and 7 affected flows.
- Supabase Auth helper deletion remains blocked until explicit user confirmation. `@supabase/supabase-js` is still required for storage/media paths.

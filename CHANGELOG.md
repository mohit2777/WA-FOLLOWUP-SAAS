# Changelog

## 2026-05-22 - Priya Agent Identity Prompt

- Added "Priya" as the shared WhatsApp, follow-up, and voice agent identity in the channel prompt overlay.
- Strengthened WhatsApp tool-agent and voice-agent instructions so Priya sounds natural, human, concise, and context-aware without repeatedly introducing herself.
- Updated default qualification, demo WhatsApp, demo voice, real-estate prompt template, and operator docs to use Priya.
- Added a regression test that checks the shared prompt and default templates retain the Priya identity.
- GitNexus marks the shared prompt layer as critical impact because it feeds WhatsApp runtime, sequence follow-ups, prompt preview, voice prompts, and agent transparency; this was limited to prompt text only.

## 2026-05-22 - Remove Knowledge Embeddings and PDF Uploads

- Removed runtime embedding generation, vector storage, embedding provider settings, and embedding reindexing from the knowledge pipeline.
- Changed WhatsApp and voice knowledge lookup to deterministic text/keyword search over stored document chunks.
- Restricted knowledge uploads to TXT and CSV files; PDF knowledge uploads now fail validation before processing.
- Removed PDF parsing dependencies and browser PDF extraction code from the app bundle.
- Removed obsolete tracked Prisma backup schema that still described vector/embedding columns.
- Added Prisma migration `20260522183000_remove_embeddings_from_knowledge` to drop embedding columns, embedding provider fields, vector index, and the `vector` extension from production after code deployment.
- Historical migrations still contain older embedding/vector setup because those migrations have already been baselined in production; editing applied migration history would create Prisma checksum risk.
- Deployed commit `e7777ae` to Vercel production and then applied the production database migration. Verification confirmed no embedding columns, no `vector` extension, migration recorded, and Prisma status up to date.

## 2026-05-22 - Production Database Schema Repair

- Repaired the production Supabase/Postgres schema to match `prisma/schema.prisma` after `/api/dashboard` failed on missing `Booking.consultantId`.
- Added the missing `Consultant` table, lead consultant assignment columns, booking consultant column, `AutomationJobStatus.CANCELLED`, modeled foreign keys, indexes, and workspace-consistency triggers.
- Preflight cleanup impact was zero rows deleted or nulled; existing production data was preserved.
- Baselined all 22 checked-in Prisma migrations in `_prisma_migrations` after `prisma migrate diff` returned an empty migration.
- Skipped `DocumentChunk_embedding_hnsw_idx` in production because `DocumentChunk.embedding` is intentionally dimensionless (`Unsupported("vector")?`) for provider-specific embedding dimensions; Postgres rejects HNSW indexes on unconstrained vector columns.

## 2026-05-22 - Batch 1 Safe Cleanup

- Removed approved unused imports, unused local variables, unused request parameters, and redundant route/banner comments.
- Added `@eslint/eslintrc` as an explicit dev dependency because `eslint.config.mjs` imports `FlatCompat` directly.
- Preserved API route paths, response shapes, UI behavior, and runtime logic.

## 2026-05-22 - Batch 2 Structural Extraction

- Extracted shared Vapi tool-route handling for auth, rate limiting, context lookup, direct-body calls, tool-call loops, and disabled-tool responses.
- Extracted shared AI-calling call POST handling, AI-calling tool wrapper route factory, and provider-neutral AI-calling tool operations.
- Split admin customer config PUT section handling into WhatsApp, AI, and calling handlers; architecture handling was intentionally skipped for this batch.
- Extracted shared lead-memory prompt formatting used by WhatsApp continuity and the main agent prompt composer.
- Split the test simulator route into focused helper modules while keeping the route dispatch and response contracts unchanged.
- Split the dashboard settings tab rendering into parent-owned local render sections so form state and tab behavior remain unchanged.

## 2026-05-22 - Batch 3 High-Risk Refactor

- Extracted `executeSequenceNode` node-type handling into local handlers while keeping the exported orchestrator, route callers, recursion, and return shapes unchanged.
- Extracted `handleIncomingMessage` deterministic turn selection, WhatsApp reply send/persist, post-reply automation-state update, and trace update helpers while preserving side-effect order.
- Removed proven dead code: obsolete WhatsApp tool-agent instruction wrapper, unused WhatsApp imports/constants, unused GitHub Copilot Responses tool-agent path, and orphan helpers left by that removal.
- Did not remove Supabase auth helper files or `@supabase/ssr`; that deletion requires explicit confirmation that the app has no Supabase Auth path. `@supabase/supabase-js` remains required by storage/media code.
- Validation passed: `npx tsc --noEmit`, `npx eslint .`, `npm run build`, `npm test`, and `git diff --check`.
- GitNexus was re-analyzed after the refactor; `detect_changes` reports high risk from 3 files, 35 symbols, and 7 affected execution flows, expected because the touched functions are core runtime orchestrators.

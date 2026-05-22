# Decisions

## 2026-05-22 - Remove Embeddings From Knowledge

- Knowledge retrieval now uses deterministic text/keyword ranking instead of embeddings/vector similarity.
- Reason: target workspace knowledge is expected to be small real estate TXT/CSV data, so embeddings add latency, provider configuration risk, schema complexity, and operational failure modes without enough value.
- PDF knowledge uploads are disabled because the product should ingest clean business data, not opaque documents that require parsing and extraction.
- `DocumentSource.PDF` remains in the Prisma enum for backward compatibility with historical rows; live upload and processing paths reject PDF.
- Applied migrations are not rewritten. A forward migration drops embedding columns and the `vector` extension to avoid Prisma checksum drift in production.

## 2026-05-22 - Production Migration Baseline

- Production had schema drift but no Prisma migration history, so `prisma migrate deploy` was intentionally not used.
- The live schema was first repaired with idempotent SQL and verified with `prisma migrate diff`; only after the diff was empty were the 22 checked-in migrations marked as applied with `prisma migrate resolve --applied`.
- The HNSW vector index from the hardening migration was skipped in production because `DocumentChunk.embedding` is dimensionless to support provider-specific embedding dimensions. A fixed-dimension vector strategy is required before adding an ANN index safely.

## 2026-05-22 - Batch 2 Scope

- Architecture settings extraction was intentionally skipped to keep Batch 2 inside the approved structural scope.
- SettingsPage split kept shared state in the parent to avoid behavior drift between tabs.
- Vapi/Bolna calling work remains provider-neutral at the app boundary; provider-native configuration is expected to stay on the provider platforms unless explicitly changed.

## 2026-05-22 - Batch 3 Guardrails

- Batch 3 requires pre-change test output, GitNexus caller maps for high-risk functions, and validation after each major extraction.
- Supabase helper deletion is blocked until the user explicitly confirms the app is 100% NextAuth + Prisma only.
- Unused dependency removals must happen one package at a time with reference search and build verification after each package.

## 2026-05-22 - Supabase Auth Cleanup Deferred

- `src/utils/supabase/*` and `@supabase/ssr` appear isolated to Supabase Auth helper code, but deletion requires explicit user confirmation.
- `@supabase/supabase-js` is not removable because storage/media code uses it through `src/lib/supabase-storage.ts`.

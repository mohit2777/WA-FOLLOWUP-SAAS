# Changelog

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

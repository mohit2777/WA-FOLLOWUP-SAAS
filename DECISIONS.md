# Decisions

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

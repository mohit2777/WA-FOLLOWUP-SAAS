# Security Audit Report
**App:** wa-followup-saas  
**Date:** 2026-05-19  
**Auditor:** Codex Agent

## Executive Summary
Overall risk is **Medium after this session, High before patches**. No live hardcoded production secrets or high/critical npm CVEs were found, and the most exposed application-layer issues were patched: public endpoint rate limits, voice/AI tool tenant binding, security headers, and shorter JWT session lifetime. Remaining risk stays elevated until live Supabase RLS is verified or implemented, browser CSRF protection is standardized, and JWT logout revocation is moved to a server-side model.

## Critical Findings (Fix Immediately)
| # | Title | Location | Impact | Status |
|---|-------|----------|--------|--------|
| 1 | Voice and AI tool endpoints trusted caller-supplied tenant identifiers | `src/lib/ai-calling-tools.ts`, `src/app/api/vapi/tools/*`, `src/lib/services/booking.ts` | A compromised or malformed provider/tool call with a valid shared secret could attempt cross-workspace lead, memory, booking, RAG, handoff, or status operations by mixing `workspaceId` and `leadId`. | PATCHED |

## High Findings
| # | Title | Location | Impact | Status |
|---|-------|----------|--------|--------|
| 1 | Public webhook/tool endpoints were not consistently rate-limited | `src/app/api/webhooks/*`, `src/app/api/vapi/tools/*`, `src/lib/ai-calling-tools.ts`, `src/app/api/auth/verify-email/route.ts` | Brute force, webhook abuse, and AI/voice cost amplification were possible on public surfaces. | PATCHED |
| 2 | Local Supabase schema does not define RLS policies and live RLS could not be verified | `prisma/schema.prisma`, `supabase/reset-schema.sql`, `supabase/migrations` | If Supabase client/PostgREST access is enabled without RLS, tenant data can be exposed outside application-level guards. | OPEN |
| 3 | JWT sessions cannot be revoked server-side on logout | `src/lib/auth.config.ts` | A stolen JWT session can remain usable until expiry because JWT strategy has no server-side invalidation point. | PARTIALLY PATCHED |

## Medium Findings
| # | Title | Location | Impact | Status |
|---|-------|----------|--------|--------|
| 1 | No standard CSRF token/origin guard for authenticated write APIs | `src/middleware.ts`, authenticated API route handlers | SameSite cookies reduce risk, but state-changing browser endpoints should enforce a CSRF token or strict origin check. | OPEN |
| 2 | API input validation is inconsistent across route handlers | `src/app/api/**/route.ts` | Many routes use manual checks rather than a shared schema validator, increasing the chance of validation drift. | OPEN |
| 3 | Conversation media URLs are public if the path leaks | `src/app/api/conversations/media/[...path]/route.ts`, `src/lib/conversation-media.ts` | Media path normalization reduces traversal risk, but leaked URLs can expose retained conversation media. | OPEN |

## Low / Informational
| # | Title | Location | Impact | Status |
|---|-------|----------|--------|--------|
| 1 | HTTP security headers are now configured in both Next config and middleware | `next.config.js`, `src/middleware.ts` | Adds CSP, frame denial, nosniff, referrer policy, permissions policy, and two-year HSTS in production. | PATCHED |
| 2 | No dangerous frontend HTML execution primitives found | Frontend source scan | No `dangerouslySetInnerHTML`, `eval`, `new Function`, `document.write`, or direct `innerHTML` sinks were found in app code. | VERIFIED |
| 3 | No real hardcoded production secrets found in current code or `.env*` history scan | Git working tree and history | Scans found placeholders, mock seed values, and UI field names only. | VERIFIED |
| 4 | npm audit found no known vulnerabilities | `package-lock.json` | `npm audit --json` reported zero vulnerabilities. | VERIFIED |
| 5 | WhatsApp and voice webhooks already use shared-secret/signature checks | `src/app/api/webhooks/whatsapp/route.ts`, `src/app/api/webhooks/vapi/route.ts`, `src/app/api/webhooks/bolna/route.ts` | WhatsApp verifies `X-Hub-Signature-256`; Vapi/Bolna use configured secrets. Rate limiting was added on top. | VERIFIED |

## What Was Patched in This Session
- Added reusable request IP and rate-limit enforcement in `src/lib/request-security.ts`.
- Exported the shared rate-limit config type in `src/lib/rate-limit.ts`.
- Added lead/workspace ownership verification helpers in `src/lib/voice-tool-security.ts`.
- Enforced per-route rate limits on WhatsApp, Vapi, Bolna, AI calling tool, legacy Vapi tool, and email verification endpoints.
- Required all AI calling tools to verify that `leadId` belongs to `workspaceId` before memory, RAG, booking, handoff, status, or finalization operations.
- Hardened legacy Vapi tool routes so RAG, booking, handoff, lead status, interaction memory, and finalize-call flows verify lead/workspace binding.
- Scoped booking lookups to both lead and workspace in `src/lib/services/booking.ts`.
- Added required security headers in `next.config.js` and extended production HSTS in `src/middleware.ts`.
- Shortened NextAuth JWT/session max age to 8 hours with a 15-minute update interval in `src/lib/auth.config.ts`.
- Allowed `/api/ai-calling/tools` through middleware as a public prefix because the handler itself enforces provider authentication and rate limiting.

## What Requires Manual Action
- Verify and implement live Supabase RLS. The local schema scan found no `ENABLE ROW LEVEL SECURITY` or `CREATE POLICY` statements, and live inspection was blocked because the Supabase CLI had no access token and the repo was not linked to a project.
- Run:
  ```bash
  supabase login
  supabase link --project-ref <project-ref>
  supabase db dump --schema public | rg "ENABLE ROW LEVEL SECURITY|CREATE POLICY|USING \\(true\\)"
  ```
- If Supabase client/PostgREST table access is available, add RLS policies for every tenant/customer table using workspace ownership or user membership checks.
- Replace JWT-only sessions with database sessions, token versioning, or a server-side revocation list if immediate logout invalidation is required.
- Add a shared CSRF token or strict origin guard for authenticated browser POST/PATCH/PUT/DELETE endpoints.
- Move conversation media delivery to expiring signed URLs or short-retention object storage if media can contain PII.
- Standardize request body validation with Zod or an equivalent schema helper across all API route handlers.

## Verification
- `npm audit --json`: PASS, zero vulnerabilities.
- `npx tsc --noEmit`: PASS.
- `npm run lint`: PASS.
- `npm test`: PASS, 31 tests passed.
- `git diff --check`: PASS with CRLF normalization warnings only.
- `supabase projects list`: BLOCKED, access token not provided.
- `supabase db dump --schema public`: BLOCKED, project not linked.
- `npm run build`: attempted, but timed out after about 184 seconds without diagnostic output from the build process; lingering build worker processes were cleaned up.

## Recommended Next Steps
1. Treat live Supabase RLS verification as the top follow-up before enabling any direct Supabase client access to customer tables.
2. Add CSRF/origin enforcement to authenticated browser write endpoints.
3. Replace JWT-only sessions with a revocable server-side session model.
4. Convert high-traffic request bodies to shared Zod schemas, starting with lead, workspace, booking, and admin routes.
5. Introduce signed, expiring media URLs and retention controls for conversation files.

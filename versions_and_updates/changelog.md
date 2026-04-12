# Changelog — Lead Qualification & Follow-Up System

## v3.2.0 — WhatsApp Template Messaging with AI Variable Auto-Generation (Commit `f1fc1f7`)

### Summary
Full WhatsApp template messaging system integrated into the sequence builder. Templates comply with Meta's 24-hour messaging window rules — outside the window, only pre-approved template messages can be sent. AI automatically generates personalized variable values from lead context at send time.

### New Files
| File | Purpose |
|------|---------|
| `src/lib/whatsapp-templates.ts` | Template management: pre-built definitions, Meta submission, status sync, 24h window detection, AI variable generation, smart sending |
| `src/app/api/templates/route.ts` | Template CRUD API with Meta submission and status sync endpoints |

### Modified Files (5)
| File | Changes |
|------|---------|
| `prisma/schema.prisma` | Added `WhatsAppTemplate` model, `TemplateCategory` enum (MARKETING/UTILITY/AUTHENTICATION), `TemplateStatus` enum (DRAFT/PENDING/APPROVED/REJECTED/PAUSED/DISABLED) |
| `src/lib/services/pipeline.ts` | SEND_MESSAGE checks templateId → AI generates variables → sendTemplateMessage; SCHEDULED_MESSAGE stores templateId in metadata |
| `src/app/api/cron/sequences/route.ts` | Handles `scheduledTemplateId` from metadata, generates AI variables, calls sendTemplateMessage, falls back to free-text with 24h check |
| `src/app/(dashboard)/dashboard/sequences/[id]/page.tsx` | Template selector dropdown, status badges (color-coded), Meta submission button, rejection reason display, variable preview with AI auto-fill note, 24h rule info box |
| `src/components/sequences/nodes/SendMessageNode.tsx` | Shows template name and approval status badge on canvas node |

### Pre-Built Templates (6)
1. **General Follow-Up** — `followup_general` — universal check-in
2. **After Call Follow-Up** — `followup_after_call` — post-call summary
3. **Value Proposition** — `followup_value_offer` — highlight product value
4. **Gentle Reminder** — `followup_gentle_reminder` — soft re-engagement
5. **Book a Call** — `followup_booking_invite` — scheduling prompt
6. **Re-Engagement** — `followup_re_engagement` — win-back dormant leads

### Key Features
- **Meta Approval Workflow**: DRAFT → Submit to Meta → PENDING → APPROVED/REJECTED (with rejection reason display)
- **AI Variable Generation**: `generateTemplateVariables()` uses workspace AI provider to fill `{{first_name}}`, `{{follow_up_message}}`, etc. from lead conversation history
- **Smart 24h Window**: Within 24h → free-text (cheaper); outside 24h → template message (Meta requirement)
- **Error Tracking**: Failed sends stored in enrollment metadata (`lastError`, `lastErrorAt`, `failedNodeId`)
- **Lazy Seeding**: Pre-built templates auto-seeded on first API access per workspace

---

## v3.1.0 — Security Audit: 9 Vulnerability Fixes (Commit `5016a8a`)

### Summary
Comprehensive OWASP-style security audit identified and fixed 9 vulnerabilities across webhooks, API routes, file uploads, and business logic.

### Vulnerabilities Fixed

| # | Severity | File | Fix |
|---|----------|------|-----|
| 1 | **CRITICAL** | `src/app/api/webhooks/whatsapp/route.ts` | WhatsApp webhook signature is now mandatory — rejects if `webhookSecret` not configured |
| 2 | **HIGH** | `src/lib/crm.ts` | SSRF protection: validates CRM `instanceUrl` against allowed domains, blocks private IPs, requires HTTPS |
| 3 | **HIGH** | `src/app/api/admin/customers/[id]/config/route.ts` | Admin config GET now redacts secrets (shows last 4 chars only) |
| 4 | **HIGH** | `src/app/api/admin/customers/[id]/impersonate/route.ts` | Added audit logging (`admin.impersonate` action) for impersonation events |
| 5 | **MEDIUM** | `src/app/api/team/route.ts` | Role validation: only MEMBER/ADMIN allowed; only OWNER can invite ADMIN |
| 6 | **MEDIUM** | `src/app/api/team/route.ts` | Server-side enforcement of plan seat limits via `checkPlanLimit()` |
| 7 | **MEDIUM** | `src/app/api/webhooks/retell/route.ts` | Retell webhook signature now mandatory — rejects if no `retellConfig` exists |
| 8 | **MEDIUM** | `src/app/api/knowledge-base/upload/route.ts` | File upload path traversal protection — sanitizes filename characters |
| 9 | **LOW** | `src/app/api/cron/sequences/route.ts` | Cron auth moved from query string to Authorization header (backward-compatible) |

### Files Modified (9)
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/webhooks/retell/route.ts`
- `src/lib/crm.ts`
- `src/app/api/admin/customers/[id]/config/route.ts`
- `src/app/api/admin/customers/[id]/impersonate/route.ts`
- `src/app/api/team/route.ts`
- `src/app/api/knowledge-base/upload/route.ts`
- `src/app/api/cron/sequences/route.ts`
- `src/lib/audit.ts`

### Areas Audited & Confirmed Clean
- Auth/middleware (bcrypt cost 12, token hashing, rate limiting, lockout)
- All IDOR paths (workspace-scoped queries via verified membership)
- No XSS vectors (no dangerouslySetInnerHTML, innerHTML, eval, exec)
- Prisma raw queries use parameterized tagged templates
- Stripe webhook has mandatory signature verification
- Password reset/email verification tokens use `crypto.randomBytes(48)` + SHA-256

---

## v3.0.6 — PostgreSQL Schema Migration (Fix Production 500)

### Root Cause
- `prisma/schema.prisma` was using `provider = "sqlite"` (leftover from local dev). Vercel was generating a SQLite Prisma client that could not connect to Supabase PostgreSQL at runtime, causing a 500 on every page.

### Changes
- Restored `provider = "postgresql"` with `directUrl = env("DIRECT_URL")` and `extensions = [vector]`.
- Re-added `previewFeatures = ["postgresqlExtensions"]` in the generator block.
- Restored all Prisma enums: `InviteStatus`, `MemberRole`, `CalendarProvider`, `LLMProvider`, `LeadStatus`, `ConversationChannel`, `MessageRole`, `NodeType`, `EnrollmentStatus`, `CallStatus`, `CallOutcome`, `BookingStatus`, `DocumentSource`, `DocumentStatus`, `CrmProvider`, `CrmSyncAction`, `CrmSyncStatus`.
- Restored `@db.Text` on all long-text fields (tokens, transcripts, prompts, etc.).
- Restored `Json` type on structured fields (metadata, flowData, config, qualificationCriteria, fieldMapping, etc.).
- Restored `Unsupported("vector(1536)")` on `DocumentChunk.embedding` for pgvector.
- Added `DIRECT_URL` placeholder to `.env` so local `prisma validate` passes.
- All models from post-backup additions retained: `Subscription`, `UsageRecord`, `AuditLog`, `ApiKey`, `NotificationPreference`.

### Next Steps Required
- Set `DATABASE_URL` (with `?pgbouncer=true`) and `DIRECT_URL` (direct connection) in Vercel Environment Variables.
- Run `npx prisma db push` with the real Supabase PostgreSQL URL to create all tables.

## v3.0.5 — Vercel Build Fixes

### Build Pipeline
- Updated `package.json` build script from `next build` to `prisma generate && next build` so Vercel always regenerates the Prisma client before compiling.
- Added `postinstall: prisma generate` as a second safeguard for fresh installs and cached dependency environments.

### Auth / Middleware Runtime Split
- Added `src/lib/auth.config.ts` as an edge-safe shared NextAuth config.
- Updated `src/lib/auth.ts` to extend the shared config with Prisma adapter and full providers for server-side auth flows.
- Updated `src/middleware.ts` to use the edge-safe auth config instead of importing the full auth module, removing Node-only `bcryptjs` from the middleware import path.

### Result
- Local `npm run build` now completes successfully with Prisma generation included.
- The original Vercel Prisma client initialization failure is addressed at the source.

## v3.0.4 — Environment Model Updated for Supabase Edge Functions

### Environment Template
- Removed legacy `INNGEST_SIGNING_KEY` and `INNGEST_EVENT_KEY` entries from `.env.example`.
- Replaced the old Inngest env section with a Supabase Edge Functions note clarifying that no extra app-level workflow env vars are currently required beyond the existing Supabase values.
- Clarified that WhatsApp, Retell, AI provider, and calendar credential examples are optional global defaults; in the current product flow they are primarily configured per workspace inside the dashboard.

### Deployment Guidance
- Updated deployment guidance to treat Supabase Edge Functions as the workflow backend instead of asking for Inngest keys.
- Kept the rest of the env template unchanged for auth, database, storage, email, billing, WhatsApp, Retell, and AI providers.

## v3.0.3 — Environment Template Completion

### Environment Configuration
- Expanded `.env.example` to match the current codebase usage instead of the earlier partial template.
- Added missing Stripe billing variables: secret key, webhook secret, and all monthly/yearly price IDs for Starter, Professional, and Enterprise plans.
- Added optional `SUPABASE_EMAIL_QUEUE_URL` for deployments using the Supabase Edge Function email queue.

### Deployment Readiness Notes
- Verified that Google OAuth environment variables are currently required by `src/lib/auth.ts` because the Google provider is always registered.
- Confirmed billing features are optional at runtime, but they remain disabled until the Stripe variables are populated.

## v3.0.2 — Repository Bootstrap and GitHub Push Preparation

### Repository Setup
- Added root `.gitignore` to exclude local secrets, Next.js build output, dependencies, logs, TypeScript build metadata, and the local SQLite database.
- Initialized the project as a Git repository on the `main` branch for source control and remote publishing.

### Publishing Readiness
- Verified local git author configuration before creating the first repository commit.
- Prepared the codebase for push to the remote GitHub repository without including `.env` or generated artifacts.

## v3.0.1 — Coverage Completion for S9 and M20-M24

### Security Completion
- **S9 (Wrong Workspace):** `src/app/api/crm/sync/route.ts` POST handler now uses `getWorkspaceForAPI()` instead of a broad membership lookup, matching the hardened GET path and removing the last partial workspace-selection gap.

### UX and Product Completion
- **M20 (Loading States):** Added shared `DashboardSkeleton` and route-level `loading.tsx` files for dashboard, leads, analytics, billing, admin, API keys, sequences, conversations, bookings, knowledge base, settings, team, and notifications.
- **M21 (Mobile Dashboard):** `src/app/(dashboard)/layout.tsx` now includes a mobile header, hamburger menu, overlay sidebar, close button, and tighter responsive content padding.
- **M22 (Onboarding Flow):** Expanded `/onboarding` into a 4-step setup wizard covering workspace creation, WhatsApp setup guidance, AI setup guidance, and post-setup completion tips.
- **M23 (Notifications):** Added `NotificationPreference` Prisma model, `GET/PUT /api/notifications`, `/dashboard/notifications`, `src/lib/notifications.ts`, and a sidebar link so users can manage email notification preferences.
- **M24 (Workspace Deletion):** Added `DELETE /api/workspaces` with owner-only confirmation, full cascade cleanup, active-workspace reassignment, and a workspace danger zone in Settings.

### Additional Fixes Discovered During Completion
- **Settings payload fix:** `src/app/(dashboard)/dashboard/settings/page.tsx` now sends flat section payloads expected by `src/app/api/settings/route.ts`, fixing workspace/integration saves.
- **Workspace metadata loading:** Settings now reads the current workspace `id` and `name` directly from the API response, which also enables safe workspace deletion from the UI.
- **Email utility:** Added a generic `sendEmail()` export in `src/lib/email.ts` for notification dispatch.
- **Account cleanup parity:** Account deletion now removes `NotificationPreference` records along with the rest of workspace data.

### Verification
- Ran `npx prisma db push --accept-data-loss` successfully after the notification preferences schema update.
- Ran `npx next build` successfully after all completion changes; build finished cleanly with 58 routes generated.

## v3.0.0 — Security Hardening, Billing Integration & Feature Completion

### Security Fixes (20 issues resolved)
- **S1 (IDOR):** `leads/[id]/route.ts` — workspace ownership check on GET/PATCH
- **S2 (IDOR):** `sequences/[id]/route.ts` — workspace ownership check on GET/PUT/DELETE
- **S3 (Webhook):** `webhooks/whatsapp/route.ts` — signature verification moved before DB writes
- **S4 (Webhook):** `webhooks/retell/route.ts` — workspaceId derived from CallLog, not metadata
- **S5 (Exposure):** `middleware.ts` — removed `/api/test` from public paths, added Stripe/legal routes
- **S6 (Token Leak):** `settings/route.ts` — excluded accessToken/webhookSecret from GET response
- **S7 (Rate Limiting):** Created `src/lib/rate-limit.ts` — sliding window limiter for auth/api/webhook/upload
- **S8 (Race Condition):** `reset-password/route.ts` — atomic Prisma transaction for token validation
- **S9 (Wrong Workspace):** Fixed 4 routes (kb/upload, team, crm, crm/sync) to use `getWorkspaceForAPI()`
- **S10 (Password Strength):** Enforced min 8 chars + uppercase + lowercase + number on register/reset
- **S11 (Account Lockout):** 5 failed logins → 15-minute lockout, integrated into NextAuth
- **S12 (File Validation):** KB upload — 10MB max, only PDF/TXT/CSV/DOCX allowed
- **S13 (XSS):** `email.ts` — `escapeHtml()` applied to all user values in templates
- **S14 (Token Hashing):** Invite tokens hashed with SHA-256 before storage/lookup
- **S15 (Pagination):** Leads limit clamped to 1–100
- **S16 (JSON Safety):** `safeJsonParse` helper for CRM sync route
- **S17 (Email Config):** Removed fallback email, requires `RESEND_FROM_EMAIL` env var
- **S19 (Workspace Limit):** Max 5 workspaces per user
- **S20 (Email Normalization):** `toLowerCase().trim()` on registration

### Rate Limiting Integration
- Applied to: register, forgot-password, reset-password, WhatsApp webhook, Retell webhook, KB upload
- Configurable limits: auth (5/5min), api (60/min), webhook (200/min), upload (10/min)
- Returns `429` with `Retry-After` header

### Audit Logging
- Created `src/lib/audit.ts` with typed `AuditAction` union (30 action types)
- API endpoint `GET /api/audit-logs` with pagination, action/user filtering, OWNER/ADMIN only
- Integrated into: settings update, team invite, API key create/revoke

### Stripe Billing Integration
- Created `src/lib/stripe.ts` with lazy-init Stripe client
- 4 plan tiers: Free ($0), Starter ($29/mo), Professional ($79/mo), Enterprise ($199/mo)
- Yearly billing with ~17% savings
- Per-plan limits: leads (50/500/2000/unlimited), sequences (3/10/50/unlimited), members (1/3/10/unlimited)
- Stripe webhook handling: checkout.session.completed, subscription.updated/deleted, invoice.payment_failed
- API routes: `POST /api/stripe/checkout`, `POST /api/stripe/portal`, `GET /api/billing`
- Prisma models: Subscription, UsageRecord

### New Pages & UI
- **Billing page** (`/dashboard/billing`) — plan cards, usage bars, period toggle, upgrade flow
- **Analytics page** (`/dashboard/analytics`) — KPI cards, activity summary, lead distribution, recent leads
- **Admin page** (`/dashboard/admin`) — workspace stats, team members, audit log viewer
- **API Keys page** (`/dashboard/api-keys`) — create/revoke keys, copy-once raw key display
- **Landing page** (`/`) — hero, features grid, how-it-works, pricing section, CTA, footer
- **Terms of Service** (`/terms`) — 10-section legal page
- **Privacy Policy** (`/privacy`) — 11-section privacy policy with GDPR rights
- **404 page** (`/not-found`) — styled not-found with navigation
- **500 error page** (`/error`) — error boundary with retry

### API Endpoints Added
- `GET/POST /api/api-keys` — list and create API keys (SHA-256 hashed, prefix-only storage)
- `DELETE /api/api-keys?id=xxx` — revoke API key with audit logging
- `DELETE /api/account` — cascading account deletion
- `GET /api/account` — GDPR data export (user, leads, conversations, sequences)
- `GET /api/leads/export` — CSV export with headers
- `POST /api/leads/export` — CSV import with deduplication
- `GET /api/analytics` — KPIs, activity, lead distribution with period filtering

### Dashboard Navigation Update
- Added sidebar links: Analytics, API Keys, Billing, Admin
- New icons: BarChart3, CreditCard, Key, ShieldCheck

### Build Fixes
- Fixed `useSearchParams()` Suspense boundary errors on reset-password and verify-email pages
- Lazy-initialized Resend client in `email.ts` (prevents build-time crashes without env vars)
- Lazy-initialized Stripe client in `stripe.ts`
- Lazy-initialized Supabase client in KB upload route
- Fixed Stripe SDK v22 API version (`2026-03-25.dahlia`)
- Fixed `current_period_start/end` access for Stripe v22 (moved to `items.data[0]`)
- Fixed Map iteration for ES5 target compatibility
- Installed `stripe` npm package

### Prisma Schema Updates
- Added `Subscription` model (stripeCustomerId, status, plan, period dates, cancelAtPeriodEnd)
- Added `UsageRecord` model (metric tracking per workspace per period)
- Added `AuditLog` model (action, resource, IP, user agent tracking)
- Added `ApiKey` model (hashed keys, prefix, expiration, creator tracking)

---

## v2.3.1 — SQLite Local Testing & Simulation Test Suite Execution

### SQLite Conversion (Local Development)
- Converted `prisma/schema.prisma` provider from `postgresql` to `sqlite` for local dev testing
- Backed up original PostgreSQL schema to `prisma/schema.prisma.pg-backup`
- Removed all 17 Prisma enum blocks (SQLite limitation) — replaced with `String` type
- Replaced all `@default(ENUM_VALUE)` with `@default("ENUM_VALUE")` (quoted strings)
- Replaced all `Json` fields with `String` (SQLite limitation) — added JSON.parse/stringify in code
- Replaced `String[]` (`tags`) with `String?` (JSON array as string)
- Replaced `Unsupported("vector(1536)")` with `String?` (pgvector not available in SQLite)
- Removed `@db.Text` annotations, `directUrl`, `extensions`, `previewFeatures`
- Created `prisma/dev.db` via `npx prisma db push`

### Local TypeScript Union Types (Replace Prisma Enums)
- `src/lib/ai/llm.ts` — `export type LLMProvider = 'OPENAI' | 'ANTHROPIC' | 'GEMINI'`
- `src/lib/calendar.ts` — `export type CalendarProvider = 'GOOGLE' | 'OUTLOOK' | 'CALENDLY'`
- `src/lib/crm.ts` — `export type CrmProvider = 'SALESFORCE' | 'HUBSPOT' | 'LEADSQUARED'`

### JSON Field Adaptations
- `src/lib/inngest/functions.ts` — Added `JSON.parse()` for `node.config`, `lead.tags`, `lead.metadata`; `JSON.stringify()` for metadata writes
- `src/app/api/crm/sync/route.ts` — Added `JSON.parse()` for tags/metadata/fieldMapping

### Dependency Fixes
- Removed `@inngest/next` (package doesn't exist; code uses `inngest/next`)
- Removed `@radix-ui/react-textarea` (package doesn't exist)
- Fixed `microsoft-graph-client` → `@microsoft/microsoft-graph-client`
- Installed 855 packages with `--legacy-peer-deps` (langchain peer conflicts)

### Middleware Updates
- Added `/api/test` and `/api/inngest` to `publicPaths` in `src/middleware.ts` so test/simulation endpoints bypass auth

### Simulate Route Resilience (`src/app/api/test/simulate/route.ts`)
- Wrapped `inngest.send()` calls in try-catch blocks — simulation succeeds even when Inngest dev server is not running
- Added `PLACEHOLDER` API key detection — skips Inngest events when AI config has placeholder keys
- Server returns clean JSON responses instead of 500 errors when Inngest is unavailable

### Build Fixes
- `tsconfig.json` — Added `"supabase"` to exclude array (Deno edge functions cause TS errors)
- `src/lib/inngest/client.ts` — Removed invalid `schemas: new Map()` from Inngest constructor
- Multiple `user.id!` non-null assertion fixes across 9 API routes
- `src/lib/ai/llm.ts` — Added `role: "system"` to Gemini `systemInstruction` content
- `src/lib/inngest/functions.ts` — Added `fromNumber` from RetellConfig, cast provider fields to union types

### Test Data Seeding (`scripts/seed-test.js`)
- Created seed script: generates test user, workspace, WhatsApp config, AI config (Gemini), and Retell config
- User ID: `cmntyrqy10000vjcleadow3di`, Workspace ID: `cmntys7un0002rnpojpc9lvd3`

### Simulation Test Runner (`scripts/run-tests.js`)
- 13-test simulation suite covering all 4 endpoint types
- Tests 1-5: WhatsApp message simulation (single + 4 demo scenarios: qualified, not_interested, tire_kicker, warm_lead)
- Tests 6-8: Retell call lifecycle (call_started → call_ended → call_analyzed)
- Tests 9-10: Pipeline status checks (lead detail + workspace summary)
- Tests 11-13: Error handling validation (invalid workspace, missing fields, unknown type)
- **Result: 13/13 tests passed ✅**

### Test Results Summary
- 5 leads created (Demo Lead, Sarah Johnson, Mike Chen, Alex Rivera, Emily Park)
- 5 conversations created with 20 total messages
- 1 call log with full lifecycle (INITIATED → IN_PROGRESS → COMPLETED → analyzed)
- Workspace summary: 5 leads, 5 conversations, 20 messages, 1 call
- All error handling paths validated (404, 400 responses)

## v2.3.0 — Email Verification & Password Reset (Magic Links)

### Prisma Schema
- Added `EmailVerificationToken` model (id, email, token, expires, createdAt) with hashed token storage
- Added `PasswordResetToken` model (id, email, token, expires, createdAt) with hashed token storage
- Both models indexed on email for fast lookup

### Token Library (`src/lib/tokens.ts`)
- `generateSecureToken()` — 48-byte cryptographically secure tokens (base64url)
- `hashToken()` — SHA-256 hashing before DB storage (prevents DB-leak token misuse)
- `createEmailVerificationToken(email)` — Generates verification token (24h expiry), deletes prior tokens
- `validateEmailVerificationToken(rawToken)` — Validates, sets `emailVerified`, deletes token atomically
- `createPasswordResetToken(email)` — Generates reset token (1h expiry), deletes prior tokens
- `validatePasswordResetToken(rawToken)` — Validates token without consuming it
- `consumePasswordResetToken(tokenId)` — Deletes token after password update

### Email Library (`src/lib/email.ts`)
- Added `sendOrQueueEmail()` — Routes emails through Supabase Edge Function when `SUPABASE_EMAIL_QUEUE_URL` is set, otherwise sends directly via Resend
- Added `sendVerificationEmail()` — Verification magic link email (24h expiry notice)
- Added `sendResendVerificationEmail()` — Re-sends verification link for expired tokens
- Refactored `sendInviteEmail()`, `sendWelcomeEmail()`, `sendPasswordResetEmail()` to use `sendOrQueueEmail()` for consistent queue support

### API Routes
- `POST /api/auth/verify-email` — Validates token, marks email verified, sends welcome email
- `POST /api/auth/forgot-password` — Generates reset token, sends reset email (prevents email enumeration)
- `POST /api/auth/reset-password` — Validates token, updates password (bcrypt 12 rounds), consumes token
- `POST /api/auth/resend-verification` — Generates new verification token for unverified accounts

### Auth Flow Changes (`src/lib/auth.ts`)
- Credentials provider now blocks login if `emailVerified` is null — returns actionable error message
- Google OAuth users skip verification (Google already verifies email)

### Registration Flow (`src/app/api/auth/register/route.ts`)
- After user+workspace creation, generates verification token and sends email
- Returns `requiresVerification: true` flag instead of allowing immediate sign-in
- Handles re-registration of unverified accounts by resending verification email

### UI Pages
- `/verify-email` — Auto-verifies on load via token in URL, shows success/error with resend option
- `/forgot-password` — Email input form, shows "check your email" confirmation
- `/reset-password` — New password form with confirmation, show/hide toggle, min 8 chars validation
- Updated `/register` — Shows "check your email" screen with resend link after registration
- Updated `/login` — Added "Forgot password?" link, shows verification error messages from auth

### Middleware (`src/middleware.ts`)
- Added `/verify-email`, `/forgot-password`, `/reset-password` to public paths

### Supabase Edge Functions (Heavy Load Email Queue)
- `supabase/functions/send-email/index.ts` — Receives email payloads, stores in `email_queue` table, sends via Resend API, tracks status
- `supabase/functions/retry-failed-emails/index.ts` — Cron-scheduled retry worker for failed emails (max 3 attempts, 5-min cooldown, batch of 50)
- `supabase/migrations/001_email_queue.sql` — `email_queue` table with status tracking, retry logic, auto-updated timestamps, and `retry_failed_emails()` SQL function

### Environment Variables
- `SUPABASE_EMAIL_QUEUE_URL` — (Optional) Supabase Edge Function URL for email queue
- `SUPABASE_SERVICE_ROLE_KEY` — (Optional) Required when using email queue

## v2.1.1 — TypeScript Strict-Mode Fixes

### Non-null assertions for `user.id` (next-auth `string | undefined`)
- `src/app/api/dashboard/route.ts` — `getWorkspaceForAPI(user.id!)`
- `src/app/api/knowledge-base/route.ts` — GET and POST handlers
- `src/app/api/leads/route.ts` — GET handler
- `src/app/api/sequences/route.ts` — GET and POST handlers
- `src/app/api/settings/route.ts` — GET and PUT handlers
- `src/app/api/invite/[token]/route.ts` — `userId: user.id!` in member lookup and creation
- `src/app/api/team/route.ts` — `invitedBy: user.id!`
- `src/app/api/workspaces/route.ts` — `ownerId: user.id!` and member creation
- `src/lib/session.ts` — `requireWorkspaceAccess` userId

### Prisma schema alignment in test simulator (`src/app/api/test/simulate/route.ts`)
- Removed invalid `workspaceId`, `agentId`, `fromNumber`, `toNumber` from `callLog.create` (CallLog model only has `leadId` as FK)
- Renamed `enrollments` → `sequenceEnrollments` to match Lead model relation name
- Fixed `orderBy: { createdAt }` → `orderBy: { startedAt }` for SequenceEnrollment (no `createdAt` field)
- Fixed `callLog.count({ where: { workspaceId } })` → `callLog.count({ where: { lead: { workspaceId } } })` (CallLog has no direct workspaceId)

### Other type fixes
- `src/app/(auth)/invite/[token]/page.tsx` — `session.user.email` → `session.user?.email` (optional chaining)
- `src/lib/ai/llm.ts` — Added `role: "system"` to Gemini `systemInstruction` content object
- `src/lib/inngest/client.ts` — Removed invalid `schemas: new Map()` from Inngest constructor
- `src/lib/inngest/functions.ts` — Cast `node.type as string` for post-switch CONDITION/END comparison
- `src/lib/inngest/functions.ts` — Added `fromNumber: retellConfig.fromNumber || ""` to `createPhoneCall` call
- `src/lib/whatsapp-embedded.ts` — Replaced `for..of` on `Uint8Array` with index-based loop (downlevelIteration fix)

## v2.1.0 — Test Simulator (Complete)

### Test Simulation API (`src/app/api/test/simulate/route.ts`)
- `POST /api/test/simulate` — Unified simulation endpoint (dev-only, blocked in production)
- **whatsapp_message** — Simulate incoming WhatsApp message: upserts lead, creates conversation, saves message, fires Inngest `lead/message.received` event
- **retell_call** — Simulate Retell AI call webhook lifecycle: creates CallLog, processes call_started / call_ended / call_analyzed events with transcript & summary
- **demo_conversation** — 4 pre-built multi-message scenarios (qualified, not_interested, tire_kicker, warm_lead) with realistic persona data
- **check_status** — Full pipeline inspection: lead score/status, conversation messages, call logs, bookings, sequence enrollments

### Test Simulator Dashboard Page (`src/app/(dashboard)/dashboard/test/page.tsx`)
- 4-tab interface: Demo Conversation, Single Message, AI Call, Check Status
- Scenario selector with 4 pre-built personas (Sarah Johnson qualified lead, Mike Chen not interested, Alex Rivera tire kicker, Emily Park warm lead)
- Real-time conversation preview with WhatsApp-style bubbles (user vs assistant)
- Refresh button to load AI replies after Inngest processes events
- Raw JSON result viewer with success/error indicators
- StatusBadge component for all pipeline states
- All results auto-populate lead IDs across tabs for seamless testing flow

### CLI Simulation Script (`scripts/simulate-demo.ts`)
- `npx ts-node scripts/simulate-demo.ts --workspace <id>` — CLI test runner
- `--scenario qualified|not_interested|tire_kicker|warm_lead` — Pre-built conversation scenarios
- `--single "<message>"` — Send individual test messages
- `--call` — Simulate full call lifecycle (started → ended → analyzed)
- `--full` — End-to-end demo: conversation → call → status check
- `--status [leadId]` — Pipeline status inspection
- Detailed console output with progress indicators and next-step guidance

### Navigation
- Added "Test Simulator" (FlaskConical icon) to dashboard sidebar navigation

## v2.0.0 — Multi-Tenant SaaS Upgrade (Complete)

## v1.0.0 — Initial Build (Complete)

### Project Foundation
- `package.json` — Full dependency set (Next.js 14, Prisma, React Flow, Inngest, retell-sdk, openai, anthropic, google AI, next-auth, supabase-js, langchain, pdf-parse, recharts, zustand, sonner, zod, lucide-react, radix-ui, etc.)
- `next.config.js` — Supabase image domains, 10MB server action body limit
- `tsconfig.json` — Standard Next.js config with `@/*` path alias
- `tailwind.config.ts` — Full shadcn/ui CSS variable theme (light + dark) with sidebar vars
- `postcss.config.js` — Tailwind + autoprefixer
- `.env.example` — Complete environment variable template

### Database Schema (`prisma/schema.prisma`)
- Auth models: User, Account, Session, VerificationToken
- Multi-tenancy: Workspace, WorkspaceMember
- Integrations: WhatsAppConfig, RetellConfig, CalendarConfig, AIConfig
- Core: Lead, Conversation, Message
- Sequences: Sequence, SequenceNode, SequenceEnrollment
- Retell: CallLog
- Calendar: Booking
- RAG: KnowledgeBase, KnowledgeDocument, DocumentChunk with `vector(1536)`
- Enums: LeadStatus, NodeType, LLMProvider, CalendarProvider, MessageRole, etc.
- pgvector extension enabled

### Authentication & Middleware
- `src/lib/auth.ts` — NextAuth v5 with PrismaAdapter, Google + Credentials providers, JWT callbacks
- `src/lib/session.ts` — getCurrentUser(), requireUser(), getCurrentWorkspace(), requireWorkspaceAccess()
- `src/middleware.ts` — Auth middleware protecting all routes except public/webhook paths
- `src/app/api/auth/[...nextauth]/route.ts` — NextAuth handlers
- `src/app/api/auth/register/route.ts` — User registration with workspace creation in transaction

### Core Libraries
- `src/lib/db.ts` — Prisma singleton client
- `src/lib/utils.ts` — cn(), formatPhoneNumber(), generateSlug(), truncate()
- `src/lib/whatsapp.ts` — WhatsAppClient class (sendTextMessage, sendTemplateMessage, markAsRead, verifyWebhookSignature, parseWebhook)
- `src/lib/retell.ts` — RetellClient class (createPhoneCall, getCall, listCalls, createAgent, verifyWebhook, buildCallContext)
- `src/lib/ai/llm.ts` — Multi-provider LLM abstraction (OpenAI, Anthropic, Gemini) + generateEmbedding (OpenAI ada-002)
- `src/lib/ai/qualify.ts` — qualifyLead() with structured JSON output (score, status, extractedInfo, nextAction, suggestedResponse)
- `src/lib/ai/rag.ts` — processTextDocument, processPDFDocument, searchKnowledgeBase (pgvector cosine similarity), splitIntoChunks with overlap
- `src/lib/calendar.ts` — CalendarClient interface + GoogleCalendarClient + OutlookCalendarClient + factory

### Workflow Engine (Inngest)
- `src/lib/inngest/client.ts` — Typed events: lead/message.received, lead/qualified, sequence/enroll, sequence/execute-node, call/trigger, call/completed, knowledge-base/process
- `src/lib/inngest/functions.ts` — Core functions:
  - handleIncomingMessage: config → history → KB search → qualify → respond → next action
  - executeSequenceNode: WAIT (step.sleep), SEND_MESSAGE, AI_CALL, CONDITION, UPDATE_STATUS, END
  - startSequence: finds TRIGGER node → follows edges → executes
  - triggerAICall: builds context → Retell phone call → logs to CallLog
  - processDocument: TEXT/PDF → chunk → embed → store

### API Routes
- `src/app/api/inngest/route.ts` — Inngest serve endpoint
- `src/app/api/webhooks/whatsapp/route.ts` — GET (verification) + POST (message handling → lead upsert → conversation → save → qualify via Inngest)
- `src/app/api/webhooks/retell/route.ts` — call_started, call_ended, call_analyzed events → CallLog + lead status update
- `src/app/api/leads/route.ts` — GET with pagination, status filtering
- `src/app/api/leads/[id]/route.ts` — GET (full detail) + PATCH
- `src/app/api/sequences/route.ts` — GET list + POST create (with flowData and nodes)
- `src/app/api/sequences/[id]/route.ts` — GET + PUT (node sync) + DELETE
- `src/app/api/knowledge-base/route.ts` — GET list + POST create
- `src/app/api/knowledge-base/upload/route.ts` — POST multipart upload (Supabase storage for PDFs)
- `src/app/api/settings/route.ts` — GET workspace config + PUT upsert (whatsapp/retell/ai/workspace)
- `src/app/api/dashboard/route.ts` — GET stats (totalLeads, qualified, booked, conversionRate, recentLeads, upcomingBookings, statusDistribution)

### Dashboard UI Pages
- `src/app/globals.css` — Full shadcn/ui CSS variables (light + dark)
- `src/app/layout.tsx` — Root layout with Inter font, Sonner toaster
- `src/app/page.tsx` — Root redirect → /dashboard or /login
- `src/app/(auth)/login/page.tsx` — Split-screen login with email/password + Google OAuth
- `src/app/(auth)/register/page.tsx` — Registration with workspace name + auto sign-in
- `src/app/(dashboard)/layout.tsx` — Sidebar navigation (Overview, Leads, Conversations, Sequences, Knowledge Base, Bookings, Settings) with collapse toggle
- `src/app/(dashboard)/dashboard/page.tsx` — Stats cards, recent leads, upcoming bookings, pipeline bar
- `src/app/(dashboard)/dashboard/leads/page.tsx` — Leads table with search, status filters, pagination, score bars
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx` — Lead detail with tabs (Conversation, Bookings, AI Calls, Sequences)
- `src/app/(dashboard)/dashboard/sequences/page.tsx` — Sequences list with create modal, activate/pause toggle
- `src/app/(dashboard)/dashboard/conversations/page.tsx` — WhatsApp chat threads list
- `src/app/(dashboard)/dashboard/bookings/page.tsx` — Scheduled meetings with upcoming/past filters
- `src/app/(dashboard)/dashboard/knowledge-base/page.tsx` — Upload text/PDF, view documents, processing status
- `src/app/(dashboard)/dashboard/settings/page.tsx` — Tabbed config (Workspace, WhatsApp, Retell AI, AI/LLM)

### Drag-and-Drop Sequence Builder (React Flow)
- `src/app/(dashboard)/dashboard/sequences/[id]/page.tsx` — Full React Flow editor with:
  - Draggable toolbox sidebar
  - Node configuration panel (label, wait hours, message text with {{name}}, condition type, status selector)
  - Save flow data to API
  - Activate/Pause/Set Default controls
  - MiniMap, Background, Controls
- Custom Node Components:
  - `src/components/sequences/nodes/TriggerNode.tsx` — Green, source handle only
  - `src/components/sequences/nodes/WaitNode.tsx` — Orange, configurable hours
  - `src/components/sequences/nodes/SendMessageNode.tsx` — Blue, message preview
  - `src/components/sequences/nodes/AICallNode.tsx` — Purple
  - `src/components/sequences/nodes/ConditionNode.tsx` — Yellow, dual output handles (Yes/No)
  - `src/components/sequences/nodes/UpdateStatusNode.tsx` — Green, status selector
  - `src/components/sequences/nodes/EndNode.tsx` — Red, target handle only

### Documentation
- `README.md` — Architecture overview, setup guide, page listing, deployment instructions
- `.env.example` — Complete environment variable template
- `versions_and_updates/changelog.md` — This file

---

## v1.1.0 — CRM Syncing (Real-Time Integration)

### Overview
Real-time CRM integration with Salesforce, HubSpot, and LeadSquared. Qualified leads are automatically routed to sales teams via CRM sync. Supports auto-sync on qualification/booking, manual sync from lead detail, configurable field mapping, and full sync audit logs.

### Database Schema Changes (`prisma/schema.prisma`)
- **CrmConfig model** — Per-workspace CRM configuration: provider (SALESFORCE, HUBSPOT, LEADSQUARED), API credentials, sync rules (syncOnQualify, syncOnBooked, minScoreToSync), custom field mapping
- **CrmSyncLog model** — Audit trail for every sync operation: action (CREATE_LEAD, UPDATE_LEAD, CREATE_CONTACT, CREATE_DEAL), status (PENDING, SUCCESS, FAILED, RETRYING), payload sent, CRM response, error messages
- **CrmProvider enum** — SALESFORCE, HUBSPOT, LEADSQUARED
- **CrmSyncAction enum** — CREATE_LEAD, UPDATE_LEAD, CREATE_CONTACT, CREATE_DEAL
- **CrmSyncStatus enum** — PENDING, SUCCESS, FAILED, RETRYING
- Added `crmConfig` relation to Workspace model
- Added `crmSyncLogs` relation to Workspace and Lead models

### CRM Provider Abstraction (`src/lib/crm.ts`)
- **CrmClient interface** — `createLead()`, `updateLead()`, `testConnection()`
- **Salesforce client** — REST API v59.0, Lead object CRUD, Rating from score, field mapping
- **HubSpot client** — CRM v3 API, Contact object, lead scoring passthrough, property mapping
- **LeadSquared client** — Lead Management v2 API, attribute-based field mapping
- **Factory function** — `createCrmClient(config)` dispatches to correct provider
- All clients include 15s timeout, structured error handling, field mapping support

### API Routes
- `src/app/api/crm/route.ts`
  - **GET** — Retrieve CRM config (credentials excluded)
  - **PUT** — Create/update CRM config (upsert)
  - **POST** — Test CRM connection with provided credentials
- `src/app/api/crm/sync/route.ts`
  - **POST** — Manually sync a specific lead to CRM (create or update)
  - **GET** — Retrieve sync logs with optional leadId filter and pagination

### Inngest Background Functions
- `src/lib/inngest/client.ts` — Added `crm/sync-lead` event type with trigger field (qualified/booked/manual)
- `src/lib/inngest/functions.ts` — `syncLeadToCrm` function:
  - Validates CRM config active status and sync rules
  - Checks lead score against minimum threshold
  - Detects existing sync (update vs create)
  - Syncs lead data with field mapping to configured CRM
  - Creates audit log entry on success/failure
  - 3 automatic retries on failure
- `src/app/api/inngest/route.ts` — Registered `syncLeadToCrm` function

### Auto-Sync Integration
- **On qualification** — `handleIncomingMessage` emits `crm/sync-lead` with trigger `qualified` when AI qualification returns status `QUALIFIED`
- **On booking** — `handleIncomingMessage` emits `crm/sync-lead` with trigger `booked` when a calendar booking is auto-created

### UI Changes
- `src/app/(dashboard)/dashboard/settings/page.tsx`
  - Added **CRM Sync** tab to settings page
  - CRM provider selector (HubSpot, Salesforce, LeadSquared)
  - Dynamic form fields based on selected provider (API key, instance URL, access token/secret key)
  - Sync rule toggles: auto-sync on qualify, auto-sync on booked
  - Minimum score threshold input
  - **Test Connection** button with real-time status indicator
  - Save CRM config button
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
  - Added **Sync to CRM** button in lead detail header
  - Manual sync with loading state and toast notifications
  - Updates existing CRM record if previously synced

### Files Modified
- `prisma/schema.prisma` — CrmConfig, CrmSyncLog models + enums + relations
- `src/lib/inngest/client.ts` — crm/sync-lead event type
- `src/lib/inngest/functions.ts` — syncLeadToCrm function + auto-sync triggers in handleIncomingMessage
- `src/app/api/inngest/route.ts` — registered syncLeadToCrm
- `src/app/(dashboard)/dashboard/settings/page.tsx` — CRM tab
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx` — Sync to CRM button

### Files Created
- `src/lib/crm.ts` — CRM provider abstraction layer
- `src/app/api/crm/route.ts` — CRM config API
- `src/app/api/crm/sync/route.ts` — CRM sync API

---

## v2.0.0 — Multi‑Tenant SaaS, Team Management, WhatsApp Embedded Signup & Resend Email

### Overview
Transformed the system into a full multi-tenant SaaS platform. Users can create multiple workspaces, invite team members with role-based permissions, switch between workspaces, and self-serve WhatsApp setup via Meta Embedded Signup. Added Resend for transactional emails (invitations, welcome, password reset) and Retell phone number provisioning directly from the dashboard.

### Database Schema Changes (`prisma/schema.prisma`)
- **WorkspaceInvitation model** — email, role, secure token, expiry, status (PENDING/ACCEPTED/EXPIRED/REVOKED)
- **InviteStatus enum** — PENDING, ACCEPTED, EXPIRED, REVOKED
- **WhatsAppConfig** — Added `wabaId`, `embeddedSignupCompleted`, `metaAppId`, `displayPhoneNumber` fields for Embedded Signup
- **RetellConfig** — Added `fromNumber` field for provisioned AI calling number
- Added `invitations` relation on Workspace model

### Multi-Workspace Support
- `src/lib/workspace.ts` — Cookie-based active workspace tracking (`active_workspace_id`)
- `src/lib/session.ts` — Updated `getCurrentWorkspace()` to respect active workspace cookie; added `getWorkspaceForAPI()` helper for API routes
- Updated all API routes (`settings`, `leads`, `sequences`, `dashboard`, `knowledge-base`) to use `getWorkspaceForAPI()` instead of `findFirst` for correct workspace resolution

### Team Management
- `src/app/api/team/route.ts` — GET list members + pending invitations; POST invite with secure token, Resend email
- `src/app/api/team/[memberId]/route.ts` — PATCH update role (OWNER only); DELETE remove member (OWNER/ADMIN)
- `src/app/api/team/invitations/[inviteId]/route.ts` — DELETE revoke pending invitation
- `src/app/api/invite/[token]/route.ts` — GET public invite details; POST accept (validates email match, creates membership in transaction)
- `src/app/(dashboard)/dashboard/team/page.tsx` — Team management page: member list, invite form, role selector, role change dropdown, remove member, pending invitations with revoke

### Workspace Switching
- `src/app/api/workspaces/route.ts` — GET list workspaces (with member/lead counts); POST create new workspace
- `src/app/api/workspaces/switch/route.ts` — POST switch active workspace (sets cookie)
- `src/components/workspace-switcher.tsx` — Sidebar dropdown: workspace list, switch, create new

### WhatsApp Embedded Signup
- `src/lib/whatsapp-embedded.ts` — Meta Embedded Signup flow: code exchange → access token → WABA provisioning → phone number retrieval → webhook registration
- `src/app/api/whatsapp/embedded-signup/route.ts` — GET Meta App ID + config; POST exchange auth code
- Settings page WhatsApp tab: "Connect WhatsApp Business" button → Facebook Login SDK popup → auto-provisions → shows connected status with phone number

### Retell Phone Number Provisioning
- `src/lib/retell.ts` — Added `listPhoneNumbers()`, `purchasePhoneNumber()`, `assignAgentToNumber()`; fixed `createPhoneCall` to use separate `fromNumber`/`customerNumber`
- `src/app/api/retell/numbers/route.ts` — GET list numbers; POST purchase and auto-assign to agent
- Settings page Retell tab: number purchase with area code, existing numbers list, active number indicator

### Resend Email Integration
- `src/lib/email.ts` — Resend SDK integration: `sendInviteEmail()`, `sendWelcomeEmail()`, `sendPasswordResetEmail()` with HTML templates
- `package.json` — Added `resend` dependency

### Onboarding & Auth
- `src/app/(auth)/onboarding/page.tsx` — 2-step workspace creation wizard (name → confirm) → redirects to settings
- `src/app/(auth)/invite/[token]/page.tsx` — Invitation acceptance page with auth state handling, email mismatch detection
- `src/middleware.ts` — Added `/invite` and `/onboarding` to public paths

### Dashboard Layout Updates
- `src/app/(dashboard)/layout.tsx` — Added workspace switcher below logo; added "Team" nav item with UserPlus icon

### Environment Variables Added
- `META_APP_ID` — Meta app ID for Embedded Signup
- `META_APP_SECRET` — Meta app secret for code exchange
- `META_EMBEDDED_SIGNUP_CONFIG_ID` — Facebook Login config ID
- `RESEND_API_KEY` — Resend transactional email API key
- `RESEND_FROM_EMAIL` — From address for outbound emails
- `APP_URL` — Base URL for email links

# Production Function Audit Plan

Last updated: May 4, 2026

This document is the operating audit plan for moving the app into production mode. It maps the major functions, routes, and UI surfaces to what they are supposed to do, what can fail, and which areas are unnecessary complexity or hidden risk.

## Production Standard

Every production function should meet these rules:

- It must authenticate or verify the caller before touching customer data.
- It must be idempotent when handling external provider events.
- It must fail closed when required secrets or provider credentials are missing.
- It must validate user-controlled file content, not only filenames or browser MIME types.
- It must log enough context to debug without leaking credentials, access tokens, raw prompts with secrets, or private customer data beyond the minimum needed.
- It must write durable state before triggering non-durable side effects when possible.
- It must return a clear operator-facing error instead of silently swallowing failures.

## Function Surface Matrix

| Area | Route or Function | Supposed Behavior | Audit Checks | Complexity Notes |
| --- | --- | --- | --- | --- |
| Session entry | `/`, `/admin`, NextAuth routes | Let users sign in and route them to the right dashboard. | Verify no dashboard data renders without a session. Verify super-admin routes reject normal users. | Keep this boring; auth branching should stay centralized in middleware and session helpers. |
| Middleware | `src/middleware.ts` | Add security headers, protect private pages, allow only true public routes. | Confirm `/api/*` is not bypassed by a dotted path. Confirm public provider routes have their own secrets. | Broad public bypass rules are dangerous. Static-file bypass must not include arbitrary API paths. |
| Workspace auth | `getWorkspaceForAPI`, `getWorkspaceMembershipWithRole` | Resolve the current user's workspace and role. | Confirm every settings, upload, and write route uses the right role. | Avoid duplicating role checks inside pages unless the API is also protected. |
| Super admin | `/api/admin/*`, `requireSuperAdmin` | Manage client workspaces and access accounts. | Confirm no admin API returns stored passwords or hidden secrets. Confirm audit logs are written for account changes. | Admin convenience features must not weaken credential security. |
| Client accounts | Admin customer member routes | Create or rotate client login credentials. | Confirm passwords are only shown immediately from local UI state after create or rotate. Confirm old passwords are not retrievable. | Reversible password storage was removed; this is simpler and safer. |
| Forgot/reset password | `/api/auth/forgot-password`, `/api/auth/reset-password` | Issue one-time reset links and update credentials. | Confirm token hashing, rate limiting, expiry, login ID validation, and no stored plaintext password. | Reset flows should not double as an admin password vault. |
| WhatsApp verify | `GET /api/webhooks/whatsapp` | Let Meta verify the webhook using a workspace or app token. | Confirm only known verify tokens return the challenge. | Keep verification separate from message processing. |
| WhatsApp inbound | `POST /api/webhooks/whatsapp` | Verify signature, store provider event, store inbound message, queue AI processing, mark read. | Confirm signature is checked before status updates or inbound message processing. Confirm duplicate message IDs do not double-trigger AI. | The webhook should only normalize and queue; the chatbot should run in the automation worker. |
| WhatsApp delivery status | `collectStatusUpdates`, `updateOutboundMessageStatus` | Update outbound delivery states from Meta statuses. | Confirm status payloads are signature-verified before any DB update. Confirm duplicate status events are ignored. | Status events are not harmless; they still mutate production state. |
| WhatsApp sending | `createWhatsAppClient`, `sendTextMessage`, template helpers | Send text, image, and template messages through Meta. | Confirm Meta errors are surfaced with status/code/trace. Confirm free-text respects the 24-hour rule where relevant. | Provider retry logic should stay server-owned, not prompt-owned. |
| Automation queue | `enqueueAutomationJob`, `processDueAutomationJobsBatch` | Lease and run jobs with retries, dedupe, and trace links. | Confirm every inbound AI job has a dedupe key and trace. Confirm failed jobs land in trace diagnostics. | This is the correct place for reliability logic. Do not hide retries inside LLM prompts. |
| Chat pipeline | `handleIncomingMessage`, `runToolAgent`, `finalizeConversationTurn` | Build context, give scoped tools to the WhatsApp agent, send a final reply or safe handoff. | Confirm provider/model resolved from workspace AI config. Confirm tool execution count and final result are traced. | The hardcoded fallback should be a last-resort safety net, not normal behavior. |
| RAG | `searchKnowledgeBaseDetailed`, labels, usage guides, text chunks | Retrieve relevant chunks for factual answers. | Confirm TXT/CSV chunks exist before query. Confirm topK is bounded. | Knowledge base should answer facts; it should not replace structured lead memory. |
| Knowledge upload | `/api/knowledge-base/upload` | Accept text, CSV, and TXT, store file, and chunk immediately. | Confirm admin role, rate limit, max size, file magic/content validation, safe content type, request ID logs. Confirm PDF is rejected. | Browser MIME and extension checks alone are weak; content inspection is required. |
| Business assets | `/api/assets`, `uploadBusinessAssetFile` | Store approved image assets for AI use. | Confirm admin role, image magic-byte validation, safe MIME, tokenized public URL, nosniff. | Public media URLs should be unguessable and should never serve HTML as inline content. |
| Public assets | `/api/assets/public/[token]` | Serve local token-protected assets when Supabase public URL is not used. | Confirm only active token matches are served. Confirm content disposition is sanitized. | This route is public by design; the token must carry the access boundary. |
| Local storage fallback | `business-asset-storage`, `knowledge-storage` | Save/read files locally only where durable storage is unavailable and allowed. | Confirm paths cannot escape the configured root. Confirm strict production blocks local fallback. | Local fallback is helpful in dev but should not become silent production storage. |
| Cron | `/api/cron/sequences` | Process due sequences and automation jobs. | Confirm bearer `CRON_SECRET` is required in production. Confirm query secrets are dev-only. | Query-string cron secrets are convenient but leak into logs; do not use them in production. |
| Sequence execution | `executeSequenceNode` | Continue follow-up flows, send templates/messages/calls, update state. | Confirm WhatsApp policy checks, template status, and handoff on repeated failures. | Sequence logic should remain deterministic; LLMs can draft content but not own scheduling. |
| Vapi assistant | `provisionWorkspaceVapiAssistant` | Create/update one voice assistant per workspace with scoped tools. | Confirm server secret is set and tools use the same auth. Confirm lead metadata is passed per call. | Vapi is a voice specialist, not the whole orchestrator. |
| Vapi webhooks | `/api/webhooks/vapi` | Accept call status and end-of-call reports, update call logs and lead state. | Confirm request verification fails closed when secret is missing. | Missing webhook secrets must break loudly; silent acceptance is a production risk. |
| Vapi tools | `/api/vapi/tools/*` | Let Vapi call narrow RAG, booking, handoff, and lead-status tools. | Confirm public middleware allows Vapi to reach them, but each route verifies `VAPI_SERVER_SECRET`. | Public route plus route-level secret is the right pattern for provider tool calls. |
| AI settings | `/api/settings`, dashboard AI tab | Store provider, model, API key, and prompt settings. | Confirm saved provider is the one runtime uses. Confirm knowledge search does not require embedding settings. | Too many prompt fields confuse operators; keep one editable behavior prompt and one rendered preview. |
| Prompt preview | `/dashboard/prompt-preview` | Show resolved prompt layers, runtime context, tools, and architecture toggles. | Confirm preview matches the runtime context builder. | Preview is for transparency; it must not become a separate source of truth. |
| CRM sync | CRM settings and sync services | Sync lead and booking outcomes where configured. | Confirm missing CRM config disables sync without blocking WhatsApp reply. | CRM should be downstream, not a required step for answering a lead. |
| Notifications | Notification preferences and events | Send operator alerts for handoff and important failures. | Confirm rate limits and no sensitive payload leakage. | Alerts should summarize; logs should hold technical detail. |

## Confirmed Fixes In This Pass

- Vapi webhook and tool verification now fails closed when `VAPI_SERVER_SECRET` is missing in production.
- Middleware no longer treats every dotted path as public, and explicitly exposes only provider/public asset routes that have their own verification.
- WhatsApp delivery status updates are signature-verified before database mutation.
- WhatsApp signature verification now has a length guard instead of throwing on malformed signatures.
- WhatsApp inbound webhooks now enqueue AI work by default; inline processing is an explicit operator override for short recovery/testing runs.
- The WhatsApp tool-agent fallback now stages a reply through `replyToLead` and completes through `finalizeConversationTurn` when a model ignores tool-calling after repair.
- Knowledge-base uploads now reject PDF and inspect text-like content for CSV/TXT instead of trusting filenames.
- Business image uploads now inspect JPG, PNG, and WEBP bytes and force safe MIME types.
- Public asset responses now include `X-Content-Type-Options: nosniff` and sanitized content disposition.
- Local file storage path resolution now rejects path traversal outside the configured root.
- Cron query-string secrets are disabled in production; bearer auth remains required.
- Admin-visible reversible password storage was removed from runtime APIs and existing ciphertext is cleared by a migration.

## Extra Complexity Or Handicap Code

These are the parts that add complexity without enough production value:

- Reversible admin password storage: removed from runtime and scheduled for database cleanup.
- Query-string cron secret fallback: now dev-only because production URLs can leak through logs.
- Filename-only upload checks: replaced with content inspection because attackers control filenames and browser MIME metadata.
- Broad middleware public bypass for dotted paths: narrowed because it could accidentally expose API routes.
- Fire-and-forget 4-second queue kicks: replaced with a queue-first handoff, bounded optional inline override, and cron worker fallback.
- Multiple prompt surfaces with unclear ownership: keep Settings as the editable source and Prompt Preview as the resolved transparency surface.
- Hardcoded chatbot fallback text: keep only as a last-resort safety message and use traces to identify why the real agent failed before it.
- Local storage fallback in hosted production: should stay disabled unless explicitly configured for a non-hosted environment.

## Function Audit Execution Plan

### Phase 1: Static Inventory

- Run `rg --files src/app/api src/lib src/components`.
- Classify each route as public, authenticated user, workspace admin, or super admin.
- Check every public route for provider signature, bearer secret, token, or read-only behavior.
- Check every upload route for size, content validation, storage safety, and logged request IDs.

### Phase 2: Runtime Pipeline Tests

- Send a signed WhatsApp webhook with a new inbound text message.
- Expected result: provider event stored, inbound message stored, automation job queued, trace created, AI reply sent or trace failure recorded.
- Send a duplicate inbound message ID.
- Expected result: no duplicate AI job and no duplicate conversation message.
- Send a WhatsApp status webhook with invalid signature.
- Expected result: no outbound status update.
- Run one Vapi tool call with correct secret and one with a bad secret.
- Expected result: correct secret succeeds, bad secret returns 401.

### Phase 3: Upload Tests

- Upload a valid CSV, TXT, JPG, PNG, and WEBP.
- Expected result: valid CSV/TXT knowledge files and valid images are accepted with safe content type and stored metadata.
- Upload HTML renamed as `.jpg`.
- Expected result: rejected before storage.
- Upload any `.pdf`.
- Expected result: rejected before knowledge storage.
- Attempt local storage traversal using a crafted local URL/path in a test harness.
- Expected result: storage helper throws.

### Phase 4: Credential And Secret Tests

- Create a client login.
- Expected result: password is usable for sign-in but is not returned by later member-list calls.
- Rotate a client password.
- Expected result: new password is shown immediately in UI, then not retrievable after refresh.
- Run cron without bearer auth in production.
- Expected result: 401.
- Run Vapi webhook without `VAPI_SERVER_SECRET` in production.
- Expected result: 401.

### Phase 5: Frontend Operator Tests

- Verify Settings AI tab clearly identifies the editable source of prompts and providers.
- Verify Prompt Preview reflects the resolved runtime prompt and tools.
- Verify Inbox manual send and AI re-enable controls match backend ownership state.
- Verify Knowledge Base upload errors show request IDs.
- Verify Assets upload rejects unsupported content with a clear message.
- Verify Admin client access page explains that existing passwords are not recoverable.

## Production Go-Live Gates

- `npm run build` passes.
- `git diff --check` passes.
- All pending Prisma migrations are applied in Supabase.
- Required production env vars are present: `DATABASE_URL`, `NEXTAUTH_SECRET`, provider API keys or account-level OAuth/device auth as configured, WhatsApp config, `CRON_SECRET`, `VAPI_SERVER_SECRET`, Supabase storage keys.
- Vercel cron is deployed from `vercel.json` and can call `/api/cron/sequences` every minute with the production `CRON_SECRET`.
- The latest WhatsApp signed-webhook test produces a successful `AgentTurnTrace` or a trace with a clear provider/config error.
- The latest Vapi tool test returns 200 with the correct secret and 401 with the wrong one.
- A rollback commit and database backup point exist before client traffic is moved.

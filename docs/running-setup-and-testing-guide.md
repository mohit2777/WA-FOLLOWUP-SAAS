# Complete Running Setup And Testing Guide

This is the practical runbook for getting this system running and proving it works end to end. It is written for this repo, not for a generic Next.js app.

Companion system map: [gitnexus-system-map-2026-05-18.md](./gitnexus-system-map-2026-05-18.md)

## 1. What Must Be Running

The running system has four layers:

1. Next.js app: dashboard, admin, API routes, webhooks, settings, simulators.
2. PostgreSQL: Prisma schema, workspace data, leads, jobs, traces, provider events, RAG text chunks.
3. Provider integrations: Meta WhatsApp Cloud API, Vapi, at least one LLM provider, Google Calendar, CRM.
4. Automation execution: `/api/cron/sequences`, inline WhatsApp processing, or the standalone automation worker.

Do not treat the system as ready just because the dashboard opens. The runtime proof is: database schema healthy, settings saved, WhatsApp inbound creates a job, AI produces an outbound reply, Vapi webhook queues a result, cron/worker drains jobs, and traces show the actual decisions.

## 2. Repository Location

On this machine:

```powershell
cd "D:\Follow up system\WA-FOLLOWUP-SAAS"
```

Check the current branch and uncommitted files before changing anything:

```powershell
git status --short
git log -5 --oneline --decorate
```

## 3. Prerequisites

Install or prepare:

- Node.js 18 or newer.
- npm.
- Git.
- PostgreSQL 15/16, or a Supabase project.
- A public HTTPS URL for real WhatsApp/Vapi webhooks. Use Vercel for production, or a tunnel such as ngrok/cloudflared for local testing.
- Meta developer app with WhatsApp Cloud API access.
- Vapi account with a connected phone number.
- At least one workspace-level LLM provider key or a configured GitHub/Copilot connection from the dashboard.
- Supabase Storage or another durable storage path for production uploads.

## 4. Install Dependencies

Clean install:

```powershell
npm ci
```

If `npm ci` fails during `prisma generate` because Prisma binaries cannot be downloaded, fix the network/DNS problem and rerun:

```powershell
npm run db:generate
```

You can also force generation during a build:

```powershell
npm run build
```

## 5. Environment File

Copy the template:

```powershell
Copy-Item .env.example .env.local
```

Fill `.env.local`. Minimum required for a serious local or production run:

```env
NEXTAUTH_URL=http://localhost:3000
APP_URL=http://localhost:3000
NEXTAUTH_SECRET=replace-with-long-random-secret
ADMIN_LOGIN_ID=platform-admin
ADMIN_PASSWORD=replace-with-strong-password

DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54329/leadflow?schema=public
DIRECT_URL=postgresql://postgres:postgres@127.0.0.1:54329/leadflow?schema=public

CRON_SECRET=replace-with-random-cron-secret
AUTOMATION_DISPATCH_PROVIDER=inngest
INNGEST_APP_ID=leadflow-ai
INNGEST_EVENT_KEY=replace-with-inngest-event-key
INNGEST_SIGNING_KEY=replace-with-inngest-signing-key
INNGEST_WORKSPACE_AUTOMATION_CONCURRENCY=5
INNGEST_AUTOMATION_SWEEP_LIMIT=5
INNGEST_AUTOMATION_SWEEP_CONCURRENCY=2
INNGEST_AUTOMATION_SWEEP_CRON="* * * * *"
VAPI_SERVER_SECRET=replace-with-random-vapi-secret
WHATSAPP_VERIFY_TOKEN=replace-with-random-whatsapp-token
```

Generate strong secrets:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

For production, never leave `NEXTAUTH_URL` or `APP_URL` on localhost. They must be the deployed HTTPS URL, for example:

```env
NEXTAUTH_URL=https://your-domain.com
APP_URL=https://your-domain.com
```

## 6. Database Setup

### Option A: Local Docker Postgres

Start local Postgres:

```powershell
docker run -d --name leadflow-postgres `
  -e POSTGRES_USER=postgres `
  -e POSTGRES_PASSWORD=postgres `
  -e POSTGRES_DB=leadflow `
  -p 54329:5432 `
  postgres:16
```

Set local database URLs:

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54329/leadflow?schema=public
DIRECT_URL=postgresql://postgres:postgres@127.0.0.1:54329/leadflow?schema=public
```

Apply schema:

```powershell
npm run db:migrate
npm run db:generate
```

If migrations are not the desired path for a disposable local database, use:

```powershell
npm run db:push
```

### Option B: Fresh Supabase Production Database

Use the full SQL reset file for a new empty Supabase project:

```text
supabase/reset-schema.sql
```

Recommended Supabase setup:

1. Open Supabase SQL Editor.
2. Paste `supabase/reset-schema.sql`.
3. Run it once on the empty database.
4. Confirm Storage buckets exist or can be auto-created:
   - `knowledge-base`
   - `business-assets`

Production database URLs must be split:

```env
DATABASE_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@[POOLER_HOST]:6543/postgres?pgbouncer=true&connection_limit=1
DIRECT_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres?schema=public&sslmode=require
```

Use the transaction pooler for `DATABASE_URL` in serverless hosting. Use the direct host for `DIRECT_URL`, migrations, and admin tooling.

### Database Gate

Before testing WhatsApp or Vapi, prove the schema exists. In Supabase SQL Editor or psql:

```sql
select
  to_regclass('public."User"') as user_table,
  to_regclass('public."SecurityThrottle"') as security_throttle_table,
  to_regclass('public."Workspace"') as workspace_table,
  to_regclass('public."Lead"') as lead_table,
  to_regclass('public."AutomationJob"') as automation_job_table,
  to_regclass('public."AgentTurnTrace"') as agent_turn_trace_table,
  to_regclass('public."ProviderEvent"') as provider_event_table,
  to_regclass('public."WhatsAppConfig"') as whatsapp_config_table,
  to_regclass('public."VapiConfig"') as vapi_config_table;
```

Every value should return a table name, not null.

## 7. Production Storage

For hosted production, set durable storage:

```env
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_REF].supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
REQUIRE_DURABLE_STORAGE=true
```

Without durable storage, knowledge-base files and business assets can fail in production. Local disk fallback is only acceptable for local development.

## 8. Start The App Locally

Run:

```powershell
npm run dev
```

Verify the app responds:

```powershell
Invoke-WebRequest "http://localhost:3000" -UseBasicParsing
```

Open:

```text
http://localhost:3000
```

Admin login is at:

```text
http://localhost:3000/admin
```

Use:

```text
ADMIN_LOGIN_ID
ADMIN_PASSWORD
```

Client dashboard login is at:

```text
http://localhost:3000
```

## 9. Optional Standalone Worker

By default, WhatsApp webhook processing can run inline when no standalone worker is detected. For heavier testing, run the automation worker in a second terminal:

```powershell
cd "D:\Follow up system\WA-FOLLOWUP-SAAS"
npm run worker:automation
```

When the worker is running, webhook intake should queue work and the worker should drain it.

For non-Windows shells, the equivalent command is:

```bash
AUTOMATION_WORKER_MODE=true node scripts/automation-worker.mjs
```

## 10. Run On A Public Server

For real WhatsApp and Vapi testing, the server must be reachable on HTTPS.

Production checklist:

1. Set all required env vars in the hosting provider.
2. Set `NEXTAUTH_URL` and `APP_URL` to the real public URL.
3. Set `DATABASE_URL` to the Supabase transaction pooler.
4. Set `DIRECT_URL` to the direct database URL.
5. Set `REQUIRE_DURABLE_STORAGE=true`.
6. Deploy.
7. Confirm build logs do not contain fatal Prisma, database, or env errors.
8. Log in at `/admin`.
9. Open `/admin/overview`.
10. Call `/api/admin/system-health` from an authenticated super-admin session or use the admin health UI if exposed.

## 11. Cron And Automation Scheduling

The cron route is:

```text
GET /api/cron/sequences
```

Production auth requires:

```http
Authorization: Bearer CRON_SECRET
```

Manual smoke test from PowerShell:

```powershell
$env:APP_URL="http://localhost:3000"
$env:CRON_SECRET="your-cron-secret"
$headers = @{ Authorization = "Bearer $env:CRON_SECRET" }
Invoke-WebRequest "$env:APP_URL/api/cron/sequences?limit=10&source=manual-smoke" -Headers $headers -UseBasicParsing
```

Expected result:

- HTTP 200.
- JSON response with processed counts.
- No `Unauthorized`.
- Any queued `AutomationJob` rows move from queued/leased to completed or failed with an explicit error.

In production, schedule this every minute or every few minutes through Vercel Cron, GitHub Actions, Supabase cron, or an external cron service. Do not put the cron secret in the query string in production.

## 12. Bootstrap A Workspace

1. Log in at `/admin`.
2. Open `Client Workspaces`.
3. Create a workspace/customer.
4. Create a customer login account from the customer access panel.
5. Copy the generated login ID and password.
6. Log out or impersonate/open the customer dashboard.
7. Open `/dashboard/settings`.

Optional demo seed:

```powershell
npm run demo:seed:thinkbig
```

Use the demo seed only when the target database is safe for demo data.

## 13. Dashboard Configuration Order

Configure in this order:

1. Workspace profile: business name, description, tone, languages, booking guidance, escalation guidance.
2. AI settings: chat provider, model, provider key or GitHub/Copilot connection.
3. Knowledge Base: upload a real TXT or CSV document, wait for processing, confirm chunks are created.
4. Assets: upload photos/files needed for business replies.
5. WhatsApp: Meta business account ID, access token, verify token, webhook secret/app secret, phone number ID, templates.
6. Vapi: API key, public key, phone number, assistant model/voice/transcriber/language, first message, voicemail, end message.
7. Prompt Preview: verify the resolved WhatsApp and Vapi prompts use the current settings.
8. Sequences: configure follow-up flow, WhatsApp nodes, wait nodes, AI call nodes, template fallback where required.

Settings is the editable control plane. Prompt Preview and AI Traces are proof surfaces.

## 14. Meta WhatsApp Setup

In Meta:

1. Open the app that owns the WhatsApp Cloud API number.
2. Set the webhook callback URL:

```text
https://your-domain.com/api/webhooks/whatsapp
```

3. Use the same verify token saved in the app or set as `WHATSAPP_VERIFY_TOKEN`.
4. Subscribe to WhatsApp message events.
5. Copy the app secret/webhook secret.

In this app:

1. Open `Dashboard -> Settings -> WhatsApp`.
2. Enter:
   - Business Account ID.
   - Access Token.
   - Verify Token.
   - Webhook Secret/App Secret.
3. Click `Load Meta Numbers & Templates`.
4. Select the live phone number.
5. Save.

Webhook verification manual test:

```powershell
$url = "https://your-domain.com/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=YOUR_VERIFY_TOKEN&hub.challenge=hello"
Invoke-WebRequest $url -UseBasicParsing
```

Expected result:

```text
hello
```

If it returns `Forbidden`, the token in Meta does not match `WHATSAPP_VERIFY_TOKEN` or any saved workspace WhatsApp verify token.

## 15. Vapi Setup

In Vapi:

1. Connect or buy a phone number.
2. Set the server/webhook URL to:

```text
https://your-domain.com/api/webhooks/vapi
```

3. Configure the auth header to use the same secret as `VAPI_SERVER_SECRET`.

In this app:

1. Open `Dashboard -> Settings -> Vapi`.
2. Enter Vapi API key and public key.
3. Click `Load Vapi Numbers`.
4. Select the outbound phone number.
5. Configure prompt/model/voice/transcriber/language.
6. Save so the assistant syncs.

Webhook auth smoke test:

```powershell
$headers = @{ "x-vapi-secret" = "your-vapi-server-secret"; "Content-Type" = "application/json" }
$body = @{
  message = @{
    type = "status-update"
    call = @{
      id = "manual-smoke-call"
      metadata = @{
        workspaceId = "system"
      }
    }
    status = "started"
  }
} | ConvertTo-Json -Depth 10
Invoke-WebRequest "https://your-domain.com/api/webhooks/vapi" -Method POST -Headers $headers -Body $body -UseBasicParsing
```

Expected result:

- Authorized request returns queued or ignored JSON depending on payload.
- Wrong secret returns HTTP 401.

## 16. Core Validation Commands

Run these before serious provider testing:

```powershell
npm test
npx tsc --noEmit
npm run build
```

Optional lint:

```powershell
npm run lint
```

Expected baseline:

- Unit tests pass.
- TypeScript passes.
- Build completes.
- Warnings are acceptable only if understood, for example local `NEXTAUTH_URL` warnings during a local build. Fatal Prisma/database/env errors are not acceptable.

## 17. App Smoke Test

After starting the app:

1. Open `/admin`.
2. Log in with bootstrap admin credentials.
3. Open `/admin/overview`.
4. Create or open a client workspace.
5. Create a client login or impersonate.
6. Open `/dashboard`.
7. Open `/dashboard/settings`.
8. Save one harmless workspace profile change.
9. Open Knowledge Base and upload a small TXT or CSV file.
10. Open Prompt Preview and confirm it renders a resolved prompt.

Expected database evidence:

- `Workspace` row exists.
- `WorkspaceMember` row exists for the client login.
- `Settings`/config rows exist for AI, WhatsApp, Vapi as configured.
- Knowledge-base upload creates document/chunk records.

## 18. Simulator Test

The simulator route is:

```text
POST /api/test/simulate
```

It is available from the dashboard test page:

```text
/dashboard/test
```

Supported simulation types include:

- `whatsapp_message`
- `vapi_call`
- `demo_conversation`
- `full_customer_journey`
- `sequence_smoke_test`
- `check_status`

Production note:

- Basic protected simulator flows can run for authorized users.
- Advanced production flows require:

```env
ENABLE_PRODUCTION_ADVANCED_SIMULATOR=true
```

Use simulator tests to check internal logic, but do not count them as provider proof. Real WhatsApp and real Vapi webhooks still need separate tests.

## 19. Real WhatsApp End-To-End Test

Preconditions:

- Public HTTPS app URL.
- WhatsApp webhook verified in Meta.
- Active `WhatsAppConfig` for the workspace.
- AI provider configured in `Settings -> AI`.
- Automation inline processing enabled or worker/cron running.

Test:

1. Send a real WhatsApp message to the connected business number.
2. Watch server logs for `webhooks.whatsapp.payloadReceived`.
3. Confirm a `ProviderEvent` row is created.
4. Confirm an inbound `Message` or normalized provider message is stored.
5. Confirm an `AutomationJob` is queued for AI processing.
6. Confirm an `AgentTurnTrace` is created.
7. Confirm the AI provider call succeeds.
8. Confirm an outbound WhatsApp message is sent.
9. Confirm lead memory/timeline updates.
10. Confirm read receipt happens after or near processing, not as the only visible result.

Database evidence to inspect:

- `ProviderEvent`
- `Message`
- `Lead`
- `LeadMemory`
- `LeadTimelineEvent`
- `AutomationJob`
- `AgentTurnTrace`
- `OutboundMessage`

Failure interpretation:

- Provider event exists but no job: webhook normalization or queueing issue.
- Job exists but stuck leased: worker/cron lease or processing failure.
- Trace exists with fallback answer: AI runtime/config issue.
- Outbound record exists but user receives nothing: Meta token, phone number ID, template/window, or Graph API issue.
- Blue tick/read but no reply: webhook marked read, but AI/queue/send failed after intake.

## 20. Real Vapi End-To-End Test

Preconditions:

- `VAPI_SERVER_SECRET` set in app and Vapi.
- Vapi assistant webhook URL points to `/api/webhooks/vapi`.
- Workspace Vapi settings saved.
- A lead exists with a valid phone number.

Test:

1. Trigger an AI call from the dashboard or `POST /api/vapi/calls`.
2. Confirm a `CallLog` is created.
3. Answer the call and speak enough for an end-of-call report.
4. Confirm Vapi posts to `/api/webhooks/vapi`.
5. Confirm `ProviderEvent` is created.
6. Confirm `AutomationJob` is queued with type `PROCESS_VAPI_RESULT`.
7. Run cron/worker if needed.
8. Confirm lead status, memory, call summary, and next action are updated.
9. If Vapi tools are enabled, confirm tool routes return compact deterministic results.

Failure interpretation:

- 401 from webhook: `VAPI_SERVER_SECRET` mismatch or missing auth header.
- Webhook queued but no lead update: automation worker/cron not draining `PROCESS_VAPI_RESULT`.
- Call starts but no webhook: Vapi assistant/server URL not synced.
- Tool call fails: Vapi tool secret or workspace metadata missing.

## 21. Sequence And Follow-Up Test

Preconditions:

- A lead exists.
- A sequence exists and is active.
- WhatsApp or Vapi settings match the node types in the sequence.
- Cron route is scheduled or manually callable.

Test:

1. Enroll a test lead in a sequence.
2. Use a short wait node for testing.
3. Run:

```powershell
$headers = @{ Authorization = "Bearer $env:CRON_SECRET" }
Invoke-WebRequest "$env:APP_URL/api/cron/sequences?source=sequence-smoke" -Headers $headers -UseBasicParsing
```

4. Confirm `SequenceEnrollment` metadata advances.
5. Confirm `LeadAutomationState` is touched.
6. Confirm messages/calls are created according to the node type.
7. Reply from the lead and confirm pending follow-ups are cancelled or adjusted correctly.

WhatsApp rule to remember:

- Free-form WhatsApp replies require the 24-hour customer service window.
- Outside that window, use approved templates.

## 22. Knowledge Base And RAG Test

Preconditions:

- Embedding provider configured in `Settings -> AI`.
- Storage configured for the environment.

Test:

1. Upload a small document.
2. Confirm indexing finishes.
3. Ask a WhatsApp/simulator question that requires that document.
4. Check Prompt Preview or AI trace context.
5. Confirm retrieved chunks are used in the response.

Failure interpretation:

- Upload fails in production: Supabase Storage/env problem.
- Upload succeeds but processing fails: invalid content, storage read problem, or chunking failure.
- AI does not use document: retrieval/chunking/context problem, weak labels/usage guide, or the question does not match the indexed content.

## 23. Booking Test

Preconditions:

- Booking guidance exists in workspace profile.
- Calendar integration is configured if using real calendar slots.
- WhatsApp or Vapi flow can capture date/time/contact intent.

Test:

1. Ask for a consultation or meeting through WhatsApp or Vapi.
2. Provide date/time/contact details.
3. Confirm a `Booking` row is created or updated.
4. Confirm lead status moves toward `BOOKED` when appropriate.
5. Confirm sequence follow-ups stop or change after booking.

## 24. Evidence Checklist

Collect this before saying the system is working:

- `npm test` passed.
- `npx tsc --noEmit` passed.
- `npm run build` passed.
- Database schema gate passed.
- Admin login works.
- Client dashboard login works.
- Settings save works.
- Knowledge Base upload and indexing works.
- Prompt Preview renders current runtime prompt.
- WhatsApp webhook verification returns the challenge.
- Real WhatsApp inbound creates provider event, lead/message, job, trace, outbound reply.
- Vapi webhook rejects bad secret and accepts good secret.
- Real Vapi call creates call log, provider event, job, and lead update.
- `/api/cron/sequences` works with Bearer `CRON_SECRET`.
- Automation jobs do not remain stuck in leased/queued state.
- AI Traces show real provider output, not only fallback text.

## 25. Common Problems And Fixes

| Problem | Likely cause | What to check |
| --- | --- | --- |
| Build complains about `DATABASE_URL` | Env missing during build/page-data collection | Set `DATABASE_URL` and `DIRECT_URL`; rerun build. |
| Prisma generate fails downloading binaries | DNS/network issue to Prisma binary host | Fix network, rerun `npm run db:generate`. |
| Login fails with schema error | Database not provisioned or migrations missing | Run schema SQL/migrations; check `User`, `WorkspaceMember`, admin bootstrap. |
| Settings page fails to save | Missing schema column or invalid provider credentials | Check app logs, Prisma schema, `/api/settings` response. |
| WhatsApp verify returns 403 | Verify token mismatch | Compare Meta token, `WHATSAPP_VERIFY_TOKEN`, and saved workspace verify token. |
| WhatsApp inbound stores event but no reply | Queue/worker/AI runtime issue | Check `AutomationJob`, `AgentTurnTrace`, worker logs, AI settings. |
| WhatsApp read receipt appears but no message | Webhook intake succeeded; processing/sending failed later | Check trace, job status, outbound send logs, Meta token/phone ID. |
| Vapi webhook returns 401 | Secret mismatch | Check `VAPI_SERVER_SECRET` and Vapi auth header. |
| Vapi call has no lead update | Result job not processed | Run cron/worker; inspect `PROCESS_VAPI_RESULT` job. |
| Knowledge upload fails on Vercel | Durable storage missing | Set Supabase storage envs and `REQUIRE_DURABLE_STORAGE=true`. |
| RAG upload indexes nothing | Invalid TXT/CSV content or processing failure | Check `KnowledgeDocument.status`, chunks, upload logs, labels, and usage guide. |
| Sequence does not move | Cron not running or enrollment metadata invalid | Call `/api/cron/sequences`; inspect `SequenceEnrollment` and `LeadAutomationState`. |
| Follow-up message fails outside 24h | WhatsApp policy window closed | Use approved template message. |
| Simulator passes but live provider fails | Provider auth/webhook/config issue | Test real Meta/Vapi webhooks separately. |

## 26. Minimum Go-Live Gate

The system is not production-ready until all of these are true:

1. Production env vars are set with real HTTPS URLs.
2. Supabase/Postgres schema exists and includes current Prisma tables.
3. Durable storage works for knowledge base and business assets.
4. Admin can create/manage a workspace.
5. Client can log in and save settings.
6. AI provider and knowledge text search are configured and tested.
7. Meta webhook verifies and real inbound WhatsApp produces a real outbound reply.
8. Vapi webhook authenticates and a real call result updates the lead.
9. Cron/worker drains jobs repeatedly without stuck leases.
10. AI traces and provider events give enough evidence to debug failures.

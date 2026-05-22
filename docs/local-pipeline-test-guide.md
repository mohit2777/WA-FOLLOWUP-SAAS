# Local Pipeline Test Guide

This guide runs production-shaped simulations against a disposable local database.

It does not use production data. The runner refuses remote hosts such as Supabase, Vercel, Neon, Render, and Railway unless you explicitly override the safety guard.

## What It Tests

- Workspace status inspection.
- WhatsApp inbound message -> Priya reply -> conversation persistence -> outbound message record.
- Multi-turn WhatsApp qualification -> lead memory/status/score update.
- Sequence flows:
  - direct WhatsApp follow-up message
  - scheduled WhatsApp template via cron route
  - AI call sequence node
- Voice journey:
  - Vapi memory tool
  - Vapi knowledge lookup tool
  - Vapi booking tool
  - Vapi lead status tool
  - Vapi end-of-call webhook
- Basic fail-closed behavior for invalid workspace and unknown simulator type.

## Requirements

- Docker Desktop running.
- Node dependencies installed with `npm install`.
- No production `.env` file loaded in the shell.

## Run Everything

```powershell
npm run test:pipelines:local
```

The command will:

1. Start `pgvector/pgvector:pg16` on `127.0.0.1:55432`.
2. Use database `wa_followup_pipeline_test`.
3. Push the current Prisma schema with `--force-reset`.
4. Seed a fake user and workspace.
5. Start a local Next.js dev server on `http://127.0.0.1:3100`.
6. Run all pipeline simulations through `/api/test/simulate`.
7. Write a JSON report under `tmp/pipeline-results-*.json`.

## Reuse An Existing Local DB

```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55432/wa_followup_pipeline_test?schema=public"
$env:DIRECT_URL=$env:DATABASE_URL
npm run test:pipelines
```

## Keep The Server Open

```powershell
node scripts/test-pipelines.mjs --start-db --keep-server
```

Then open:

```text
http://127.0.0.1:3100
```

## Stop And Delete The Local DB

```powershell
npm run test:pipelines:db:down
```

## Safety Guard

By default the runner only accepts a localhost database whose database name contains `test` or `pipeline`.

To use a different disposable database, set:

```powershell
$env:PIPELINE_TEST_ALLOW_NONSTANDARD_DB="true"
```

Do not point this at production.
